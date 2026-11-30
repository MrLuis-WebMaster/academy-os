import {createHmac,timingSafeEqual} from 'node:crypto';
import type {EmailFeedbackVerifier} from '../application/email-feedback.js';
import {InvalidEmailFeedback} from '../domain/email-feedback.js';
function invalid():never{throw new InvalidEmailFeedback('Invalid webhook signature');}
export function validWebhookSecret(secret:string){
 if(!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(secret))return false;
 const encoded=secret.slice(6),decoded=Buffer.from(encoded,'base64');
 return decoded.length>=24&&decoded.toString('base64').replace(/=+$/,'')===encoded.replace(/=+$/,'');
}
export class ResendFeedbackVerifier implements EmailFeedbackVerifier{
 private readonly key:Buffer;
 constructor(secret:string){
  if(!validWebhookSecret(secret))throw new Error('Valid Resend webhook secret required');
  this.key=Buffer.from(secret.slice(6),'base64');
 }
 verify(body:Uint8Array,headers:Record<string,unknown>,now:Date):unknown{
  const id=headers['svix-id'],ts=headers['svix-timestamp'],signatures=headers['svix-signature'];
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(id)||typeof ts!=='string'||!/^\d{1,12}$/.test(ts)||typeof signatures!=='string'||signatures.length>2048||body.byteLength<1||body.byteLength>102400)return invalid();
  const seconds=Number(ts);
  if(!Number.isSafeInteger(seconds)||!Number.isFinite(now.getTime())||Math.abs(Math.floor(now.getTime()/1000)-seconds)>300)return invalid();
  const expected=createHmac('sha256',this.key).update(id+'.'+ts+'.').update(body).digest();
  const verified=signatures.split(/\s+/).some(signature=>{
   const [version,value,...rest]=signature.split(',');
   if(version!=='v1'||rest.length||!value||!/^[A-Za-z0-9+/]{43}=$/.test(value))return false;
   const actual=Buffer.from(value,'base64');
   return actual.length===expected.length&&timingSafeEqual(actual,expected);
  });
  if(!verified)return invalid();
  try{return JSON.parse(Buffer.from(body).toString('utf8'));}catch{return invalid();}
 }
}
