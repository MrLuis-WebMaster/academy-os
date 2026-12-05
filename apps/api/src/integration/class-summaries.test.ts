import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException,ServiceUnavailableException} from '@nestjs/common';
import {prisma} from '../lib/prisma.js';
import {PrismaMembershipAdapter} from '../modules/academics/infrastructure/prisma-subject-repository.js';
import {PrismaClassSummaryRepository} from '../modules/learning/infrastructure/prisma-class-summary-repository.js';
import {ClassSummaryUseCases} from '../modules/learning/application/class-summary-use-cases.js';
import {ClassSummaryController} from '../modules/learning/presentation/class-summary.controller.js';
import {SuggestClassSummaryUseCase} from '../modules/learning/application/suggest-class-summary.js';
import type {AuthenticatedRequest} from '../auth/session.guard.js';

function req(id:string):AuthenticatedRequest {
  return {academyUser:{id,email:'test@example.invalid',name:'Test'}} as unknown as AuthenticatedRequest;
}
const notes='Hoy practicamos álgebra en grupos y revisamos ejercicios de la semana anterior.';
const summary={
  title:'Álgebra en grupos',
  body:'Practicamos ecuaciones en grupos pequeños. El siguiente paso es resolver dos ejercicios antes de la próxima clase.',
};

test('PostgreSQL class summaries stay private until notes and the summary are published',async()=>{
  const nonce=randomUUID().replaceAll('-','').slice(0,14);
  const users=await Promise.all([
    prisma.user.create({data:{email:'summary-owner-a-'+nonce+'@example.invalid',name:'Owner A'}}),
    prisma.user.create({data:{email:'summary-owner-b-'+nonce+'@example.invalid',name:'Owner B'}}),
    prisma.user.create({data:{email:'summary-teacher-a-'+nonce+'@example.invalid',name:'Teacher A'}}),
    prisma.user.create({data:{email:'summary-teacher-b-'+nonce+'@example.invalid',name:'Teacher B'}}),
    prisma.user.create({data:{email:'summary-student-'+nonce+'@example.invalid',name:'Student'}}),
    prisma.user.create({data:{email:'summary-other-'+nonce+'@example.invalid',name:'Student Outside'}}),
  ]);
  const [ownerA,ownerB,teacherA,teacherB,student,otherStudent]=users;
  const workspaceIds:string[]=[];
  try{
    const a=await prisma.workspace.create({
      data:{slug:'summary-a-'+nonce,name:'Summaries A',type:'ACADEMY',members:{create:[
        {userId:ownerA!.id,role:'OWNER'},
        {userId:teacherA!.id,role:'TEACHER'},
        {userId:teacherB!.id,role:'TEACHER'},
        {userId:student!.id,role:'STUDENT'},
        {userId:otherStudent!.id,role:'STUDENT'},
      ]}},
    });
    workspaceIds.push(a.id);
    const b=await prisma.workspace.create({
      data:{slug:'summary-b-'+nonce,name:'Summaries B',type:'ACADEMY',
        members:{create:{userId:ownerB!.id,role:'OWNER'}}},
    });
    workspaceIds.push(b.id);
    const [profileA,course,foreignCourse]=await Promise.all([
      prisma.teacherProfile.create({data:{workspaceId:a.id,userId:teacherA!.id}}),
      prisma.course.create({data:{workspaceId:a.id,title:'Álgebra'}}),
      prisma.course.create({data:{workspaceId:b.id,title:'Curso privado B'}}),
    ]);
    const start=new Date(Date.now()+2*86400000);
    const session=await prisma.classSession.create({
      data:{
        workspaceId:a.id,courseId:course.id,teacherProfileId:profileA.id,title:'Aula del profesor',
        mode:'ONLINE',startsAt:start,endsAt:new Date(start.getTime()+3600000),
        status:'CONFIRMED',timezone:'America/Bogota',meetingUrl:'https://meet.example.invalid/abc',
      },
    });
    const sessionB=await prisma.classSession.create({
      data:{
        workspaceId:b.id,courseId:foreignCourse.id,title:'Aula ajena',
        mode:'ONLINE',startsAt:start,endsAt:new Date(start.getTime()+3600000),
        status:'CONFIRMED',timezone:'America/Bogota',meetingUrl:'https://meet.example.invalid/other',
      },
    });
    await prisma.enrollment.create({data:{courseId:course.id,userId:student!.id}});
    await prisma.classReflection.create({data:{sessionId:session.id,notes,status:'DRAFT'}});
    const controller=new ClassSummaryController(
      new ClassSummaryUseCases(new PrismaClassSummaryRepository(),new PrismaMembershipAdapter()),
      new SuggestClassSummaryUseCase(new PrismaClassSummaryRepository(),new PrismaMembershipAdapter(),{
        model:'test',available:()=>false,propose:async()=>{throw new Error('provider must stay off');},
      }),
    );
    assert.equal((await controller.published(req(student!.id),a.id)).length,0);
    await assert.rejects(()=>controller.save(req(student!.id),a.id,session.id,summary),ForbiddenException);
    await assert.rejects(()=>controller.save(req(teacherB!.id),a.id,session.id,summary),ForbiddenException);
    await assert.rejects(()=>controller.save(req(ownerB!.id),b.id,session.id,summary),NotFoundException);
    await assert.rejects(()=>controller.save(req(ownerA!.id),a.id,sessionB.id,summary),NotFoundException);
    const saved=await controller.save(req(teacherA!.id),a.id,session.id,summary);
    assert.equal(saved.status,'DRAFT');
    assert.equal(saved.source,'MANUAL');
    await assert.rejects(()=>controller.publish(req(teacherA!.id),a.id,session.id),BadRequestException);
    assert.equal((await controller.published(req(student!.id),a.id)).length,0);
    await prisma.classReflection.update({where:{sessionId:session.id},data:{status:'PUBLISHED',approvedAt:new Date()}});
    await assert.rejects(()=>controller.publish(req(teacherB!.id),a.id,session.id),ForbiddenException);
    await assert.rejects(
      ()=>controller.suggest(req(teacherA!.id),a.id,session.id,{approveExternalProcessing:true}),
      ServiceUnavailableException,
    );
    const published=await controller.publish(req(ownerA!.id),a.id,session.id);
    assert.equal(published.status,'PUBLISHED');
    const mine=await controller.published(req(student!.id),a.id);
    assert.equal(mine.length,1);
    assert.equal(mine[0]?.title,summary.title);
    assert.equal((await controller.published(req(otherStudent!.id),a.id)).length,0);
    assert.equal((await controller.list(req(ownerB!.id),b.id)).length,0);
    await assert.rejects(()=>controller.save(req(ownerA!.id),a.id,session.id,{
      title:'No debe cambiar',
      body:'Un resumen ya publicado no puede sobrescribirse desde esta academia.',
    }),ConflictException);
    assert.equal((await prisma.classSummary.findUniqueOrThrow({
      where:{sessionId:session.id},select:{body:true},
    })).body,summary.body);
  }finally{
    await prisma.workspace.deleteMany({where:{id:{in:workspaceIds}}});
    await prisma.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});
    await prisma.$disconnect();
  }
});
