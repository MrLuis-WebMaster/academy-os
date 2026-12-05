import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {prisma} from '../lib/prisma.js';
import {PrismaMembershipAdapter} from '../modules/academics/infrastructure/prisma-subject-repository.js';
import {PrismaSessionCoverRepository} from '../modules/scheduling/infrastructure/prisma-session-cover-repository.js';
import {SessionCoverUseCases} from '../modules/scheduling/application/session-cover-use-cases.js';
import {SessionCoverController} from '../modules/scheduling/presentation/session-cover.controller.js';
import {PrismaLessonRepository} from '../modules/scheduling/infrastructure/prisma-lesson-repository.js';
import {LessonUseCases} from '../modules/scheduling/application/lesson-use-cases.js';
import {LessonsController} from '../modules/scheduling/presentation/lessons.controller.js';
import {PrismaReflectionRepository} from '../modules/learning/infrastructure/prisma-reflection-repository.js';
import {ReflectionUseCases} from '../modules/learning/application/reflection-use-cases.js';
import {ClassAliveController} from '../modules/learning/presentation/class-alive.controller.js';
import type {AuthenticatedRequest} from '../auth/session.guard.js';

function req(id:string):AuthenticatedRequest {
  return {academyUser:{id,email:'test@example.invalid',name:'Test'}} as unknown as AuthenticatedRequest;
}
const reason='Cobertura por ausencia del docente titular';
const notes={notes:'El suplente registró el avance de ecuaciones y el siguiente ejercicio.'};

test('PostgreSQL substitutes teach one class without taking the series or revealing the reason',async()=>{
  const nonce=randomUUID().replaceAll('-','').slice(0,14);
  const users=await Promise.all([
    prisma.user.create({data:{email:'cover-owner-'+nonce+'@example.invalid',name:'Owner'}}),
    prisma.user.create({data:{email:'cover-owner-b-'+nonce+'@example.invalid',name:'Owner B'}}),
    prisma.user.create({data:{email:'cover-main-'+nonce+'@example.invalid',name:'Titular'}}),
    prisma.user.create({data:{email:'cover-sub-'+nonce+'@example.invalid',name:'Suplente'}}),
    prisma.user.create({data:{email:'cover-busy-'+nonce+'@example.invalid',name:'Ocupado'}}),
    prisma.user.create({data:{email:'cover-student-'+nonce+'@example.invalid',name:'Alumno'}}),
  ]);
  const [owner,ownerB,main,sub,busy,student]=users;
  const workspaceIds:string[]=[];
  try{
    const a=await prisma.workspace.create({
      data:{slug:'cover-a-'+nonce,name:'Covers A',type:'ACADEMY',members:{create:[
        {userId:owner!.id,role:'OWNER'},
        {userId:main!.id,role:'TEACHER'},
        {userId:sub!.id,role:'TEACHER'},
        {userId:busy!.id,role:'TEACHER'},
        {userId:student!.id,role:'STUDENT'},
      ]}},
    });
    workspaceIds.push(a.id);
    const b=await prisma.workspace.create({
      data:{slug:'cover-b-'+nonce,name:'Covers B',type:'ACADEMY',members:{create:{userId:ownerB!.id,role:'OWNER'}}},
    });
    workspaceIds.push(b.id);
    const [mainProfile,subProfile,busyProfile,course]=await Promise.all([
      prisma.teacherProfile.create({data:{workspaceId:a.id,userId:main!.id}}),
      prisma.teacherProfile.create({data:{workspaceId:a.id,userId:sub!.id}}),
      prisma.teacherProfile.create({data:{workspaceId:a.id,userId:busy!.id}}),
      prisma.course.create({data:{workspaceId:a.id,title:'Álgebra'}}),
    ]);
    const start=new Date(Date.now()+3*86400000);
    const end=new Date(start.getTime()+3600000);
    const session=await prisma.classSession.create({
      data:{
        workspaceId:a.id,courseId:course.id,teacherProfileId:mainProfile.id,title:'Clase con suplente',
        mode:'ONLINE',startsAt:start,endsAt:end,status:'CONFIRMED',timezone:'America/Bogota',
        meetingUrl:'https://meet.example.invalid/cover',
      },
    });
    await prisma.classSession.create({
      data:{
        workspaceId:a.id,teacherProfileId:busyProfile.id,title:'Clase ocupada',
        mode:'ONLINE',startsAt:start,endsAt:end,status:'CONFIRMED',timezone:'America/Bogota',
        meetingUrl:'https://meet.example.invalid/busy',
      },
    });
    await prisma.classBooking.create({data:{workspaceId:a.id,sessionId:session.id,userId:student!.id,status:'BOOKED'}});
    const covers=new SessionCoverController(new SessionCoverUseCases(
      new PrismaSessionCoverRepository(),new PrismaMembershipAdapter(),
    ));
    const lessons=new LessonsController(new LessonUseCases(new PrismaLessonRepository(),new PrismaMembershipAdapter()));
    const notesApi=new ClassAliveController(new ReflectionUseCases(
      new PrismaReflectionRepository(),new PrismaMembershipAdapter(),
    ));
    const payload={substituteTeacherProfileId:subProfile.id,reason};
    await assert.rejects(()=>covers.assign(req(main!.id),a.id,session.id,payload),ForbiddenException);
    await assert.rejects(()=>covers.assign(req(ownerB!.id),a.id,session.id,payload),ForbiddenException);
    await assert.rejects(()=>covers.assign(req(ownerB!.id),b.id,session.id,payload),NotFoundException);
    await assert.rejects(()=>covers.assign(req(owner!.id),a.id,session.id,{
      substituteTeacherProfileId:mainProfile.id,reason,
    }),ConflictException);
    await assert.rejects(()=>covers.assign(req(owner!.id),a.id,session.id,{
      substituteTeacherProfileId:busyProfile.id,reason,
    }),ConflictException);
    const assigned=await covers.assign(req(owner!.id),a.id,session.id,payload);
    assert.equal(assigned.substituteName,'Suplente');
    await assert.rejects(()=>covers.assign(req(owner!.id),a.id,session.id,payload),ConflictException);
    const visible=await lessons.list(req(sub!.id),a.id);
    assert.equal(visible.some(row=>row.id===session.id),true);
    assert.equal(visible.find(row=>row.id===session.id)?.covers[0]?.substitute.user.name,'Suplente');
    await notesApi.save(req(sub!.id),a.id,session.id,notes);
    await assert.rejects(()=>notesApi.save(req(busy!.id),a.id,session.id,notes),ForbiddenException);
    await assert.rejects(()=>lessons.cancel(req(sub!.id),a.id,session.id),ForbiddenException);
    const notice=await prisma.notification.findFirstOrThrow({
      where:{workspaceId:a.id,userId:student!.id,kind:'SESSION_COVERED'},
    });
    assert.equal(notice.body.includes(reason),false);
    assert.equal(notice.body.includes('Clase con suplente'),true);
    await covers.release(req(owner!.id),a.id,session.id);
    await assert.rejects(()=>notesApi.save(req(sub!.id),a.id,session.id,{
      notes:'Después de retirar la suplencia ya no puede editar estas notas.',
    }),ForbiddenException);
    assert.equal((await lessons.list(req(sub!.id),a.id)).some(row=>row.id===session.id),false);
  }finally{
    await prisma.workspace.deleteMany({where:{id:{in:workspaceIds}}});
    await prisma.user.deleteMany({where:{id:{in:users.map(user=>user.id)}}});
    await prisma.$disconnect();
  }
});
