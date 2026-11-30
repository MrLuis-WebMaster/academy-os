import {feedbackState} from '../domain/email-feedback.js';
import {prisma} from '../../../lib/prisma.js';
import type {EmailOperationsRepository} from '../application/email-operations.js';
import {EmailOperationsDenied,EmailOperationsInvalid,EMAIL_HISTORY_DAYS,EMAIL_SUMMARY_DAYS,summarizeEmailStates,type EmailOperationsFilter} from '../domain/email-operations.js';
const DAY=86400000;
const LIMIT=50;
export class PrismaEmailOperations implements EmailOperationsRepository{
 async list(w:string,u:string,filter:EmailOperationsFilter,now:Date){
  return prisma.$transaction(async tx=>{
   if(!await tx.workspaceMember.findFirst({where:{workspaceId:w,userId:u,role:{in:['OWNER','ADMIN']}},select:{id:true}}))throw new EmailOperationsDenied('Academy manager required');
   const summarySince=new Date(now.getTime()-EMAIL_SUMMARY_DAYS*DAY),historySince=new Date(now.getTime()-EMAIL_HISTORY_DAYS*DAY);
   const scope={notification:{workspaceId:w},createdAt:{gte:historySince,lte:now},...(filter.state?{state:filter.state}:{})};
   const cursor=filter.after?await tx.emailNoticeDelivery.findFirst({where:{...scope,notificationId:filter.after},select:{notificationId:true,createdAt:true}}):null;
   if(filter.after&&!cursor)throw new EmailOperationsInvalid('Cursor expired or unavailable; refresh history');
   const [grouped,rows]=await Promise.all([
    tx.emailNoticeDelivery.groupBy({by:['state'],where:{notification:{workspaceId:w},createdAt:{gte:summarySince,lte:now}},_count:{_all:true}}),
    tx.emailNoticeDelivery.findMany({where:{...scope,...(cursor?{OR:[{createdAt:{lt:cursor.createdAt}},{createdAt:cursor.createdAt,notificationId:{lt:cursor.notificationId}}]}:{})},orderBy:[{createdAt:'desc'},{notificationId:'desc'}],take:LIMIT+1,select:{notificationId:true,state:true,providerId:true,attempts:true,errorCode:true,createdAt:true,finishedAt:true,nextAttemptAt:true,notification:{select:{kind:true}}}}),
   ]);
   const page=rows.slice(0,LIMIT);
   const providerIds=page.flatMap(row=>row.state==='SENT'&&row.providerId?[row.providerId]:[]);
   const events=providerIds.length?await tx.emailProviderFeedback.findMany({where:{providerId:{in:providerIds}},select:{providerId:true,kind:true}}):[];
   const kinds=new Map<string,string[]>();
   for(const event of events){const prior=kinds.get(event.providerId)??[];prior.push(event.kind);kinds.set(event.providerId,prior);}
   return {summary:summarizeEmailStates(grouped.map(row=>({state:row.state,count:row._count._all}))),rows:page.map(({notificationId,notification,providerId,...row})=>({id:notificationId,kind:notification.kind,feedback:row.state==='SENT'&&providerId?feedbackState(kinds.get(providerId)??[]):null,...row})),nextCursor:rows.length>LIMIT?page.at(-1)?.notificationId??null:null,summarySince,historySince};
  },{isolationLevel:'RepeatableRead'});
 }
}
