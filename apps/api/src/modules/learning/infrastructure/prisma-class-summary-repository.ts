import {prisma} from '../../../lib/prisma.js';
import type {Prisma} from '../../../generated/prisma/client.js';
import type {ClassSummaryDraft} from '../domain/class-summary.js';
import type {ClassSummaryAiRepository,ClassSummaryRepository} from '../application/class-summary-ports.js';
import {
  SummaryAccessDenied,SummaryConflict,SummaryNoNotes,SummaryNotesUnpublished,
  SummaryNotFound,SummaryTeacherMismatch,
} from '../application/class-summary-use-cases.js';
import {AiQuotaReached} from '../application/suggest-practice-use-case.js';
import {defaultTeachingMethodology,parseTeachingMethodology} from '../domain/teaching-methodology.js';
import {lockPlan,limitsFor,quotasEnabled} from '../../saas/infrastructure/plan-policy.js';
import {utcDayStart,DEFAULT_AI_DAILY_LIMIT} from '../../saas/domain/plan.js';
import {coversSession,taughtBy} from '../../../shared/taught-by.js';

export class PrismaClassSummaryRepository implements ClassSummaryRepository,ClassSummaryAiRepository {
  private async teachingAccess(
    tx:Prisma.TransactionClient,workspaceId:string,userId:string,sessionId:string,
  ){
    const [memberships,session]=await Promise.all([
      tx.workspaceMember.findMany({
        where:{workspaceId,userId,role:{in:['OWNER','ADMIN','TEACHER']}},
        select:{role:true},
      }),
      tx.classSession.findFirst({
        where:{workspaceId,id:sessionId},
        select:{id:true,courseId:true,teacher:{select:{userId:true}}},
      }),
    ]);
    if(!memberships.length)throw new SummaryAccessDenied();
    if(!session)throw new SummaryNotFound();
    if(!session.courseId)throw new SummaryNoNotes('Class summaries require a class associated with a course');
    const isManager=memberships.some(m=>m.role==='OWNER'||m.role==='ADMIN');
    if(!isManager&&session.teacher?.userId!==userId&&!await coversSession(tx,workspaceId,userId,sessionId)){
      throw new SummaryTeacherMismatch();
    }
    return session;
  }

  async listStaff(workspaceId:string,userId:string){
    const memberships=await prisma.workspaceMember.findMany({
      where:{workspaceId,userId,role:{in:['OWNER','ADMIN','TEACHER']}},select:{role:true},
    });
    if(!memberships.length)throw new SummaryAccessDenied();
    const isManager=memberships.some(m=>m.role==='OWNER'||m.role==='ADMIN');
    const rows=await prisma.classSummary.findMany({
      where:{session:{workspaceId,...(!isManager?taughtBy(workspaceId,userId):{})}},
      select:{
        id:true,sessionId:true,status:true,source:true,title:true,body:true,approvedAt:true,
        session:{select:{title:true,courseId:true}},
      },
      orderBy:{session:{startsAt:'desc'}},
      take:100,
    });
    return rows.map(row=>({
      ...row,
      source:row.source==='AI_DRAFT'?'AI_DRAFT' as const:'MANUAL' as const,
    }));
  }

  async listStudent(workspaceId:string,userId:string){
    const student=await prisma.workspaceMember.findFirst({
      where:{workspaceId,userId,role:'STUDENT'},select:{id:true},
    });
    if(!student)throw new SummaryAccessDenied();
    return prisma.classSummary.findMany({
      where:{
        status:'PUBLISHED',
        reflection:{status:'PUBLISHED'},
        session:{workspaceId,course:{workspaceId,enrollments:{some:{userId}}}},
      },
      select:{
        id:true,title:true,body:true,approvedAt:true,
        session:{select:{id:true,courseId:true,title:true}},
      },
      orderBy:{approvedAt:'desc'},
      take:100,
    });
  }

  async save(workspaceId:string,userId:string,sessionId:string,draft:ClassSummaryDraft){
    return prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:summary:'+sessionId}))::text AS lock_acquired`;
      await this.teachingAccess(tx,workspaceId,userId,sessionId);
      const reflection=await tx.classReflection.findUnique({
        where:{sessionId},select:{id:true},
      });
      if(!reflection)throw new SummaryNoNotes();
      const existing=await tx.classSummary.findUnique({where:{sessionId},select:{status:true}});
      if(existing?.status==='PUBLISHED'){
        throw new SummaryConflict('This class summary was already published');
      }
      const saved=await tx.classSummary.upsert({
        where:{sessionId},
        create:{
          sessionId,reflectionId:reflection.id,title:draft.title,body:draft.body,
          status:'DRAFT',source:'MANUAL',createdByUserId:userId,
        },
        update:{title:draft.title,body:draft.body,status:'DRAFT',source:'MANUAL'},
        select:{id:true,sessionId:true,status:true,source:true,title:true,body:true},
      });
      return {...saved,status:'DRAFT' as const,source:'MANUAL' as const};
    });
  }

  async publish(workspaceId:string,userId:string,sessionId:string){
    return prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:summary:'+sessionId}))::text AS lock_acquired`;
      await this.teachingAccess(tx,workspaceId,userId,sessionId);
      const reflection=await tx.classReflection.findUnique({
        where:{sessionId},select:{status:true},
      });
      if(!reflection)throw new SummaryNoNotes();
      if(reflection.status!=='PUBLISHED')throw new SummaryNotesUnpublished();
      const updated=await tx.classSummary.updateMany({
        where:{sessionId,status:{in:['DRAFT','REVIEW']}},
        data:{status:'PUBLISHED',approvedAt:new Date()},
      });
      if(updated.count!==1)throw new SummaryConflict();
      const published=await tx.classSummary.findUnique({
        where:{sessionId},select:{id:true,status:true,approvedAt:true},
      });
      if(!published?.approvedAt||published.status!=='PUBLISHED')throw new SummaryNotFound();
      return {id:published.id,status:'PUBLISHED' as const,approvedAt:published.approvedAt};
    });
  }

  async isAssignedTeacher(workspaceId:string,userId:string,sessionId:string){
    return Boolean(await prisma.classSession.findFirst({
      where:{id:sessionId,workspaceId,...taughtBy(workspaceId,userId)},select:{id:true},
    }));
  }

  async teacherNotes(workspaceId:string,sessionId:string){
    const reflection=await prisma.classReflection.findFirst({
      where:{sessionId,session:{workspaceId,courseId:{not:null}}},
      select:{
        id:true,notes:true,
        session:{select:{
          title:true,
          teacher:{select:{methodology:{select:{specialty:true,style:true,language:true,guidance:true,sosEnabled:true}}}},
          course:{select:{subject:{select:{name:true}}}},
        }},
      },
    });
    if(!reflection)return null;
    return {
      reflectionId:reflection.id,notes:reflection.notes,sessionTitle:reflection.session.title,
      subjectName:reflection.session.course?.subject?.name??'General',
      methodology:reflection.session.teacher?.methodology
        ?parseTeachingMethodology(reflection.session.teacher.methodology)
        :{...defaultTeachingMethodology},
    };
  }

  async summaryStatus(workspaceId:string,sessionId:string){
    const row=await prisma.classSummary.findFirst({
      where:{sessionId,session:{workspaceId}},select:{status:true},
    });
    return row?.status??null;
  }

  async reserveDailyAttempt(workspaceId:string,userId:string,sessionId:string,model:string){
    return prisma.$transaction(async tx=>{
      await lockPlan(tx,workspaceId);
      const dayStart=utcDayStart();
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:ai:'+workspaceId+':'+dayStart.toISOString()}))::text AS lock_acquired`;
      const used=await tx.aiGeneration.count({where:{workspaceId,createdAt:{gte:dayStart}}});
      const dailyLimit=quotasEnabled()?(await limitsFor(tx,workspaceId)).aiDailyAttempts:DEFAULT_AI_DAILY_LIMIT;
      if(used>=dailyLimit)throw new AiQuotaReached();
      const generation=await tx.aiGeneration.create({
        data:{workspaceId,actorUserId:userId,sessionId,model,status:'PENDING'},
        select:{id:true},
      });
      return generation.id;
    });
  }

  async completeDraft(
    workspaceId:string,userId:string,sessionId:string,generationId:string,draft:ClassSummaryDraft,
  ){
    return prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:summary:'+sessionId}))::text AS lock_acquired`;
      const reflection=await tx.classReflection.findFirst({
        where:{sessionId,session:{workspaceId,courseId:{not:null}}},select:{id:true},
      });
      if(!reflection)throw new SummaryNoNotes();
      const existing=await tx.classSummary.findUnique({where:{sessionId},select:{status:true}});
      if(existing?.status==='PUBLISHED')throw new SummaryConflict('This class summary was already published');
      const saved=await tx.classSummary.upsert({
        where:{sessionId},
        create:{
          sessionId,reflectionId:reflection.id,title:draft.title,body:draft.body,
          status:'DRAFT',source:'AI_DRAFT',createdByUserId:userId,
        },
        update:{title:draft.title,body:draft.body,status:'DRAFT',source:'AI_DRAFT'},
        select:{id:true,sessionId:true,status:true,source:true,title:true,body:true},
      });
      await tx.aiGeneration.update({where:{id:generationId},data:{status:'COMPLETED'}});
      if(saved.status!=='DRAFT'||saved.source!=='AI_DRAFT')throw new SummaryConflict();
      return {...saved,status:'DRAFT' as const,source:'AI_DRAFT' as const};
    });
  }

  async failAttempt(id:string){
    await prisma.aiGeneration.updateMany({where:{id,status:'PENDING'},data:{status:'FAILED'}});
  }
}
