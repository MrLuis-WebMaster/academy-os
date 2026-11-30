import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {prisma} from '../lib/prisma.js';
import {PrismaFlashcardReviews} from '../modules/learning/infrastructure/prisma-flashcard-reviews.js';
import {ReviewDenied,ReviewConflict,ReviewInvalid} from '../modules/learning/domain/flashcard-review.js';
test('PostgreSQL: review schedule is private, due-bound and retry safe',async()=>{
 const suffix=randomUUID().slice(0,12);
 const users=await Promise.all(['owner','student','other'].map(name=>prisma.user.create({data:{name,email:'review-'+name+'-'+suffix+'@example.invalid',emailVerified:true}})));
 const [owner,student,other]=users;assert.ok(owner&&student&&other);
 const ids:string[]=[];
 try{
  const w=await prisma.workspace.create({data:{name:'Review',slug:'review-'+suffix,type:'ACADEMY',members:{create:[{userId:owner.id,role:'OWNER'},{userId:student.id,role:'STUDENT'},{userId:other.id,role:'STUDENT'}]}}});ids.push(w.id);
  const b=await prisma.workspace.create({data:{name:'Foreign review',slug:'review-b-'+suffix,type:'ACADEMY',members:{create:{userId:student.id,role:'STUDENT'}}}});ids.push(b.id);
  const course=await prisma.course.create({data:{workspaceId:w.id,title:'Course'}});
  await prisma.enrollment.create({data:{courseId:course.id,userId:student.id}});
  const session=await prisma.classSession.create({data:{workspaceId:w.id,courseId:course.id,title:'Lesson',mode:'ONLINE',status:'COMPLETED',startsAt:new Date(Date.now()-7200000),endsAt:new Date(Date.now()-3600000),timezone:'America/Bogota'}});
  const reflection=await prisma.classReflection.create({data:{sessionId:session.id,notes:'Approved teaching notes',status:'PUBLISHED'}});
  const asset=await prisma.learningAsset.create({data:{reflectionId:reflection.id,createdByUserId:owner.id,kind:'FLASHCARDS',title:'Cards',content:{cards:[{front:'Question one',back:'Answer one'},{front:'Question two',back:'Answer two'}]},publishedAt:new Date()}});
  const repo=new PrismaFlashcardReviews(),input={cardIndex:0,rating:'known' as const,expectedRevision:0,requestId:randomUUID()};
  await assert.rejects(()=>repo.record(w.id,other.id,asset.id,input),ReviewDenied);
  await assert.rejects(()=>repo.record(w.id,student.id,asset.id,{...input,cardIndex:2}),ReviewInvalid);
  await assert.rejects(()=>repo.record(b.id,student.id,asset.id,input),ReviewDenied);
  await assert.rejects(()=>repo.record(w.id,owner.id,asset.id,input),ReviewDenied);
  const results=await Promise.all([repo.record(w.id,student.id,asset.id,input),repo.record(w.id,student.id,asset.id,input)]);
  assert.equal(results[0]?.revision,1);assert.equal(results[1]?.revision,1);
  assert.equal(results[0]?.dueAt.toISOString(),results[1]?.dueAt.toISOString());
  await assert.rejects(()=>repo.record(w.id,student.id,asset.id,{...input,requestId:randomUUID(),expectedRevision:1}),ReviewConflict);
  assert.equal((await repo.list(w.id,student.id)).length,1);assert.equal((await repo.list(w.id,other.id)).length,0);
  assert.equal((await repo.list(b.id,student.id)).length,0);
  await assert.rejects(()=>repo.record(w.id,student.id,asset.id,{...input,requestId:randomUUID()}),ReviewConflict);
  await prisma.flashcardReview.update({where:{assetId_userId_cardIndex:{assetId:asset.id,userId:student.id,cardIndex:0}},data:{dueAt:new Date(Date.now()-1000)}});
  const next=await repo.record(w.id,student.id,asset.id,{...input,rating:'review',requestId:randomUUID(),expectedRevision:1});
  assert.equal(next.stage,0);assert.equal(next.revision,2);
  await prisma.enrollment.deleteMany({where:{courseId:course.id,userId:student.id}});
  assert.equal((await repo.list(w.id,student.id)).length,0);
  await assert.rejects(()=>repo.record(w.id,student.id,asset.id,input),ReviewDenied);
 }finally{
  await prisma.workspace.deleteMany({where:{id:{in:ids}}});
  await prisma.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});await prisma.$disconnect();
 }
});
