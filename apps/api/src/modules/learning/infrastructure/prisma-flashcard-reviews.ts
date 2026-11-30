import {prisma} from '../../../lib/prisma.js';
import type {Prisma} from '../../../generated/prisma/client.js';
import type {FlashcardReviewsRepository} from '../application/flashcard-reviews.js';
import {ReviewDenied,ReviewInvalid,ReviewConflict,scheduleReview,type ReviewInput} from '../domain/flashcard-review.js';
import {parseLearningContent} from '../domain/learning-asset.js';
const select={assetId:true,cardIndex:true,stage:true,dueAt:true,reviewedAt:true,revision:true,lastRating:true} as const;
const scope=(w:string,u:string)=>({kind:'FLASHCARDS' as const,publishedAt:{not:null},reflection:{status:'PUBLISHED' as const,session:{workspaceId:w,course:{workspaceId:w,enrollments:{some:{userId:u}}}}}});
async function allow(tx:Prisma.TransactionClient,w:string,u:string){
 if(!await tx.workspaceMember.findFirst({where:{workspaceId:w,userId:u,role:'STUDENT'},select:{id:true}}))throw new ReviewDenied('Student access required');
}
export class PrismaFlashcardReviews implements FlashcardReviewsRepository{
 async list(w:string,u:string){
  return prisma.$transaction(async tx=>{
   await allow(tx,w,u);
   // Match the bounded catalog exposed to students, including micro-lessons in its limit.
   const assets=await tx.learningAsset.findMany({where:{publishedAt:{not:null},reflection:{status:'PUBLISHED',session:{workspaceId:w,course:{workspaceId:w,enrollments:{some:{userId:u}}}}}},orderBy:[{publishedAt:'desc'},{id:'desc'}],take:100,select:{id:true,kind:true}});
   const ids=assets.filter(a=>a.kind==='FLASHCARDS').map(a=>a.id);
   return tx.flashcardReview.findMany({where:{userId:u,assetId:{in:ids},asset:scope(w,u)},select,orderBy:[{assetId:'asc'},{cardIndex:'asc'}]});
  },{isolationLevel:'RepeatableRead'});
 }
 async record(w:string,u:string,assetId:string,input:ReviewInput){
  return prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:flashcard:'+assetId+':'+u+':'+input.cardIndex}))::text`;
   await allow(tx,w,u);
   const asset=await tx.learningAsset.findFirst({where:{id:assetId,...scope(w,u)},select:{id:true,content:true}});
   if(!asset)throw new ReviewDenied('Published study card unavailable');
   const content=parseLearningContent('FLASHCARDS',asset.content);
   if(!('cards' in content)||input.cardIndex>=content.cards.length)throw new ReviewInvalid('Unknown card');
   const key={assetId,userId:u,cardIndex:input.cardIndex};
   const current=await tx.flashcardReview.findUnique({where:{assetId_userId_cardIndex:key}});
   if(current?.lastRequestId===input.requestId){
    if(current.lastRating!==input.rating||current.revision!==input.expectedRevision+1)throw new ReviewConflict('Request already used');
    return tx.flashcardReview.findUniqueOrThrow({where:{assetId_userId_cardIndex:key},select});
   }
   const now=new Date();
   if((current?.revision??0)!==input.expectedRevision)throw new ReviewConflict('Refresh your study progress');
   if(current&&current.dueAt>now)throw new ReviewConflict('Card is not due yet');
   const data={...scheduleReview(current?.stage??0,input.rating,now),revision:input.expectedRevision+1,lastRequestId:input.requestId,lastRating:input.rating};
   return tx.flashcardReview.upsert({where:{assetId_userId_cardIndex:key},create:{...key,...data},update:data,select});
  });
 }
}
