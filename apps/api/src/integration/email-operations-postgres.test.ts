import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {prisma} from '../lib/prisma.js';
import {PrismaEmailFeedback} from '../modules/notifications/infrastructure/prisma-email-feedback.js';
import {PrismaEmailOperations} from '../modules/notifications/infrastructure/prisma-email-operations.js';
import {EmailOperationsDenied,EmailOperationsInvalid} from '../modules/notifications/domain/email-operations.js';
test('PostgreSQL: delivery reports isolate academies, filter and redact recipients',async()=>{
 const suffix=randomUUID().slice(0,12),now=new Date();
 const users=await Promise.all(['owner','student','other'].map(name=>prisma.user.create({data:{name,email:'mail-ops-'+name+'-'+suffix+'@example.invalid',emailVerified:true}})));
 const [owner,student,other]=users;assert.ok(owner&&student&&other);
 const ids:string[]=[];
 const provider='provider-'+suffix,otherProvider='foreign-'+suffix;
 try{
  const a=await prisma.workspace.create({data:{name:'A',slug:'mail-ops-a-'+suffix,type:'ACADEMY',members:{create:[{userId:owner.id,role:'OWNER'},{userId:student.id,role:'STUDENT'}]}}});ids.push(a.id);
  const b=await prisma.workspace.create({data:{name:'B',slug:'mail-ops-b-'+suffix,type:'ACADEMY',members:{create:{userId:other.id,role:'OWNER'}}}});ids.push(b.id);
  async function delivery(w:string,u:string,state:string,key:string){
   const n=await prisma.notification.create({data:{workspaceId:w,userId:u,eventKey:key,kind:'BOOKING_CONFIRMED',title:'PRIVATE TITLE',body:'PRIVATE BODY'}});
   await prisma.emailNoticeDelivery.create({data:{notificationId:n.id,state,createdAt:now}});return n.id;
  }
  const sent=await delivery(a.id,student.id,'SENT','one');await delivery(a.id,student.id,'FAILED','two');const foreign=await delivery(b.id,other.id,'SENT','three');
  const feedback=new PrismaEmailFeedback();
  // Event can arrive before the worker records the accepted message.
  await Promise.all([feedback.record({providerId:provider,kind:'DELIVERED'}),feedback.record({providerId:provider,kind:'DELIVERED'})]);
  await feedback.record({providerId:provider,kind:'BOUNCED'});
  await feedback.record({providerId:otherProvider,kind:'COMPLAINED'});
  await prisma.emailNoticeDelivery.update({where:{notificationId:sent},data:{providerId:provider}});
  await prisma.emailNoticeDelivery.update({where:{notificationId:foreign},data:{providerId:otherProvider}});
  assert.equal(await prisma.emailProviderFeedback.count({where:{providerId:provider}}),2);
  const repo=new PrismaEmailOperations();
  const view=await repo.list(a.id,owner.id,{state:null,after:null},now);
  assert.equal(view.summary.total,2);assert.equal(view.summary.SENT,1);assert.equal(view.rows.length,2);
  assert.ok(!JSON.stringify(view).includes(student.email));assert.ok(!JSON.stringify(view).includes('PRIVATE BODY'));assert.ok(!JSON.stringify(view).includes(foreign));
  const filtered=await repo.list(a.id,owner.id,{state:'SENT',after:null},now);assert.equal(filtered.rows[0]?.id,sent);assert.equal(filtered.summary.total,2);assert.equal(filtered.rows[0]?.feedback,'BOUNCED');assert.ok(!JSON.stringify(filtered).includes(provider));assert.ok(!JSON.stringify(view).includes('COMPLAINED'));
  await assert.rejects(()=>repo.list(a.id,student.id,{state:null,after:null},now),EmailOperationsDenied);
  await assert.rejects(()=>repo.list(a.id,owner.id,{state:null,after:foreign},now),EmailOperationsInvalid);
 }finally{
  await prisma.emailProviderFeedback.deleteMany({where:{providerId:{in:[provider,otherProvider]}}});
  await prisma.workspace.deleteMany({where:{id:{in:ids}}});await prisma.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});await prisma.$disconnect();
 }
});
