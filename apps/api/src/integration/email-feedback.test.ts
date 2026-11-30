import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {feedbackState,parseEmailFeedback,InvalidEmailFeedback} from '../modules/notifications/domain/email-feedback.js';
import {ReceiveEmailFeedback} from '../modules/notifications/application/email-feedback.js';
import {ResendFeedbackVerifier} from '../modules/notifications/infrastructure/resend-feedback-verifier.js';
const key=Buffer.alloc(32,7),secret='whsec_'+key.toString('base64');
const now=new Date('2026-11-30T12:00:00Z');
function signed(raw:string,at=now){
 const id='msg_fixture',ts=String(Math.floor(at.getTime()/1000)),body=Buffer.from(raw);
 const signature=createHmac('sha256',key).update(id+'.'+ts+'.').update(body).digest('base64');
 return {body,headers:{'svix-id':id,'svix-timestamp':ts,'svix-signature':'v1,'+signature}};
}
test('signed raw body is verified, changed whitespace and expired timestamp rejected',()=>{
 const verifier=new ResendFeedbackVerifier(secret);
 const raw=JSON.stringify({type:'email.delivered',data:{email_id:'provider-123',to:['private@example.invalid'],subject:'Private'}});
 const {body,headers}=signed(raw);
 assert.deepEqual(parseEmailFeedback(verifier.verify(body,headers,now)),{providerId:'provider-123',kind:'DELIVERED'});
 assert.throws(()=>verifier.verify(Buffer.from(raw+' '),headers,now),InvalidEmailFeedback);
 assert.throws(()=>verifier.verify(body,headers,new Date(now.getTime()+301000)),InvalidEmailFeedback);
 assert.throws(()=>verifier.verify(body,{...headers,'svix-id':['msg_fixture']},now),InvalidEmailFeedback);
 assert.deepEqual(verifier.verify(body,{...headers,'svix-signature':'v2,ignored '+headers['svix-signature']},now),JSON.parse(raw));
});
test('feedback projection is order independent and does not treat delivery as read',()=>{
 assert.equal(feedbackState([]),null);
 assert.equal(feedbackState(['DELIVERED','DELIVERY_DELAYED']),'DELIVERED');
 assert.equal(feedbackState(['DELIVERED','BOUNCED']),'BOUNCED');
 assert.equal(feedbackState(['COMPLAINED','DELIVERED','BOUNCED']),'COMPLAINED');
 assert.equal(parseEmailFeedback({type:'email.opened',data:{email_id:'provider-123'}}),null);
 assert.throws(()=>parseEmailFeedback({type:'email.bounced',data:{email_id:'../secret'}}),InvalidEmailFeedback);
});
test('receiver stores only minimal feedback and propagates database failures',async()=>{
 const events:unknown[]=[];
 const verifier=new ResendFeedbackVerifier(secret);
 const receiver=new ReceiveEmailFeedback({record:async event=>{events.push(event);}},verifier);
 const {body,headers}=signed(JSON.stringify({type:'email.complained',data:{email_id:'provider-1',to:['private@example.invalid'],subject:'Private'}}));
 assert.deepEqual(await receiver.receive(body,headers,now),{accepted:true});
 assert.deepEqual(events,[{providerId:'provider-1',kind:'COMPLAINED'}]);
 const failure=new ReceiveEmailFeedback({record:async()=>{throw Error('unavailable');}},verifier);
 await assert.rejects(()=>failure.receive(body,headers,now),/unavailable/);
});
