import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {prisma} from '../lib/prisma.js';
import {recipientFingerprint} from '../modules/notifications/infrastructure/email-suppression.js';
import {PrismaEmailFeedback} from '../modules/notifications/infrastructure/prisma-email-feedback.js';
import {PrismaEmailNoticeQueue,PrismaEmailPreferences} from '../modules/notifications/infrastructure/prisma-email-notices.js';
test('fingerprint is keyed and case normalized',()=>{
 const key='42'.repeat(32);
 assert.equal(recipientFingerprint(key,' Student@example.invalid '),recipientFingerprint(key,'student@example.invalid'));
 assert.notEqual(recipientFingerprint(key,'student@example.invalid'),recipientFingerprint('43'.repeat(32),'student@example.invalid'));
 assert.throws(()=>recipientFingerprint('0'.repeat(64),'student@example.invalid'));
});
test('PostgreSQL: signed feedback suppresses the actual bound address even if it arrives early',async()=>{
 const suffix=randomUUID().slice(0,12),key='42'.repeat(32),provider='suppression-'+suffix;
 const user=await prisma.user.create({data:{name:'Student',email:'suppress-'+suffix+'@example.invalid',emailVerified:true}});
 const hash=recipientFingerprint(key,user.email),ids:string[]=[];
 try{
  const w=await prisma.workspace.create({data:{name:'Email',slug:'suppression-'+suffix,type:'ACADEMY',members:{create:{userId:user.id,role:'STUDENT'}}}});ids.push(w.id);
  await new PrismaEmailPreferences().save(w.id,user.id,true);
  const queue=new PrismaEmailNoticeQueue(key),feedback=new PrismaEmailFeedback();
  const make=async(eventKey:string)=>prisma.notification.create({data:{workspaceId:w.id,userId:user.id,eventKey,kind:'BOOKING_CONFIRMED',title:'Notice',body:'Notice'}});
  const first=await make('one'),now=new Date(Date.now()+1000);
  await queue.enqueue(now);const job=await queue.claim(now);assert.equal(job?.notificationId,first.id);assert.ok(job);
  assert.equal(await queue.recipient(job,now),user.email);
  await feedback.record({providerId:provider,kind:'BOUNCED'});
  assert.equal(await prisma.emailSuppression.count({where:{recipientFingerprint:hash}}),0);
  await queue.finish(job,{state:'SENT',providerId:provider,errorCode:null},now);
  assert.equal(await prisma.emailSuppression.count({where:{recipientFingerprint:hash}}),1);
  const second=await make('two');await queue.enqueue(new Date(Date.now()+2000));
  const next=await queue.claim(new Date(Date.now()+2000));assert.equal(next?.notificationId,second.id);assert.ok(next);
  assert.equal(await queue.recipient(next,new Date()),null);
  await feedback.record({providerId:provider,kind:'DELIVERED'});
  assert.equal(await prisma.emailSuppression.count({where:{recipientFingerprint:hash}}),1);
 }finally{
  await prisma.emailSuppression.deleteMany({where:{recipientFingerprint:hash}});
  await prisma.emailProviderFeedback.deleteMany({where:{providerId:provider}});
  await prisma.workspace.deleteMany({where:{id:{in:ids}}});await prisma.user.delete({where:{id:user.id}});await prisma.$disconnect();
 }
});
