import type {EmailFeedback} from '../domain/email-feedback.js';
import {parseEmailFeedback} from '../domain/email-feedback.js';
export interface EmailFeedbackRepository{
 record(event:EmailFeedback):Promise<void>;
}
export interface EmailFeedbackVerifier{
 verify(body:Uint8Array,headers:Record<string,unknown>,now:Date):unknown;
}
export class ReceiveEmailFeedback{
 constructor(private readonly repository:EmailFeedbackRepository,private readonly verifier:EmailFeedbackVerifier){}
 async receive(body:Uint8Array,headers:Record<string,unknown>,now=new Date()){
  const event=parseEmailFeedback(this.verifier.verify(body,headers,now));
  if(!event)return {accepted:true};
  await this.repository.record(event);
  return {accepted:true};
 }
}
