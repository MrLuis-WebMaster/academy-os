import {prisma} from '../../../lib/prisma.js';
import {coverNotice} from '../../notifications/domain/notification.js';
import type {CoverRequest} from '../domain/session-cover.js';
import type {SessionCoverRepository} from '../application/session-cover-ports.js';
import {CoverAccessDenied,CoverConflict,CoverNotFound} from '../application/session-cover-use-cases.js';

export class PrismaSessionCoverRepository implements SessionCoverRepository {
  async assign(workspaceId:string,actorId:string,sessionId:string,request:CoverRequest){
    return prisma.$transaction(async tx=>{
      const session=await tx.classSession.findFirst({
        where:{id:sessionId,workspaceId},
        select:{
          id:true,title:true,status:true,startsAt:true,endsAt:true,teacherProfileId:true,
          teacher:{select:{userId:true}},
        },
      });
      if(!session)throw new CoverNotFound();
      const substitute=await tx.teacherProfile.findFirst({
        where:{id:request.substituteTeacherProfileId,workspaceId},
        select:{id:true,userId:true,user:{select:{name:true}}},
      });
      if(!substitute)throw new CoverConflict('Substitute does not belong to this academy');
      const lockIds=[session.teacherProfileId,substitute.id].filter((id):id is string=>Boolean(id)).sort();
      for(const teacherId of lockIds){
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:teacher:'+teacherId}))::text AS lock_acquired`;
      }
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:cover:'+sessionId}))::text AS lock_acquired`;
      const membership=await tx.workspaceMember.findFirst({
        where:{workspaceId,userId:actorId,role:{in:['OWNER','ADMIN']}},select:{id:true},
      });
      if(!membership)throw new CoverAccessDenied();
      const current=await tx.classSession.findFirst({
        where:{id:sessionId,workspaceId},
        select:{id:true,title:true,status:true,startsAt:true,endsAt:true,teacherProfileId:true,teacher:{select:{userId:true}}},
      });
      if(!current?.teacherProfileId||!current.teacher)throw new CoverConflict('Assign a teacher before adding a substitute');
      if(current.status!=='CONFIRMED')throw new CoverConflict('Only a confirmed class can have a substitute');
      if(current.startsAt<=new Date())throw new CoverConflict('Only an upcoming class can have a substitute');
      if(current.teacherProfileId===substitute.id)throw new CoverConflict('The assigned teacher is already responsible for this class');
      const active=await tx.sessionCover.findFirst({
        where:{sessionId,releasedAt:null},select:{id:true},
      });
      if(active)throw new CoverConflict('This class already has a substitute');
      const overlap=await tx.classSession.findFirst({
        where:{
          workspaceId,status:'CONFIRMED',id:{not:sessionId},
          startsAt:{lt:current.endsAt},endsAt:{gt:current.startsAt},
          OR:[
            {teacherProfileId:substitute.id},
            {covers:{some:{releasedAt:null,substituteTeacherProfileId:substitute.id}}},
          ],
        },
        select:{id:true},
      });
      if(overlap)throw new CoverConflict('The substitute already has a class at that time');
      const away=await tx.teacherTimeOff.findFirst({
        where:{
          workspaceId,teacherProfileId:substitute.id,
          startsAt:{lt:current.endsAt},endsAt:{gt:current.startsAt},
        },
        select:{id:true},
      });
      if(away)throw new CoverConflict('The substitute is unavailable in that interval');
      const cover=await tx.sessionCover.create({
        data:{
          sessionId,workspaceId,substituteTeacherProfileId:substitute.id,
          assignedByUserId:actorId,reason:request.reason,
        },
        select:{id:true},
      });
      const bookings=await tx.classBooking.findMany({
        where:{workspaceId,sessionId,status:'BOOKED'},select:{userId:true},
      });
      const recipients=[...new Set([
        ...bookings.map(row=>row.userId),current.teacher.userId,substitute.userId,
      ])];
      const {title,body}=coverNotice(current.title,true);
      await tx.notification.createMany({
        data:recipients.map(userId=>({
          workspaceId,userId,sessionId,eventKey:'cover:'+cover.id,
          kind:'SESSION_COVERED',title,body,
        })),
        skipDuplicates:true,
      });
      return {
        id:cover.id,sessionId,substituteTeacherProfileId:substitute.id,
        substituteName:substitute.user.name,
      };
    });
  }

  async release(workspaceId:string,actorId:string,sessionId:string){
    return prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:cover:'+sessionId}))::text AS lock_acquired`;
      const membership=await tx.workspaceMember.findFirst({
        where:{workspaceId,userId:actorId,role:{in:['OWNER','ADMIN']}},select:{id:true},
      });
      if(!membership)throw new CoverAccessDenied();
      const session=await tx.classSession.findFirst({
        where:{id:sessionId,workspaceId},
        select:{id:true,title:true,teacher:{select:{userId:true}}},
      });
      if(!session)throw new CoverNotFound();
      const cover=await tx.sessionCover.findFirst({
        where:{sessionId,workspaceId,releasedAt:null},
        select:{id:true,substitute:{select:{userId:true}}},
      });
      if(!cover)throw new CoverConflict('This class has no active substitute');
      const released=await tx.sessionCover.updateMany({
        where:{id:cover.id,releasedAt:null},
        data:{releasedAt:new Date(),releasedByUserId:actorId},
      });
      if(released.count!==1)throw new CoverConflict('This class has no active substitute');
      const bookings=await tx.classBooking.findMany({
        where:{workspaceId,sessionId,status:'BOOKED'},select:{userId:true},
      });
      const recipients=[...new Set([
        ...bookings.map(row=>row.userId),
        ...(session.teacher? [session.teacher.userId]:[]),
        cover.substitute.userId,
      ])];
      const {title,body}=coverNotice(session.title,false);
      await tx.notification.createMany({
        data:recipients.map(userId=>({
          workspaceId,userId,sessionId,eventKey:'cover-release:'+cover.id,
          kind:'SESSION_COVERED',title,body,
        })),
        skipDuplicates:true,
      });
      return {sessionId,released:true as const};
    });
  }
}
