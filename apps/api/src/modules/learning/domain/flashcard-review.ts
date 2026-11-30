export class ReviewInvalid extends Error{}
export class ReviewDenied extends Error{}
export class ReviewConflict extends Error{}
export type Rating='known'|'review';
export type ReviewInput={cardIndex:number;rating:Rating;requestId:string;expectedRevision:number};
const DAYS=[1,3,7,14,30,60] as const;
export function parseReview(raw:unknown):ReviewInput{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new ReviewInvalid('Invalid review');
 const v=raw as Record<string,unknown>;
 if(typeof v.cardIndex!=='number'||!Number.isInteger(v.cardIndex)||v.cardIndex<0||v.cardIndex>29||(v.rating!=='known'&&v.rating!=='review')||typeof v.expectedRevision!=='number'||!Number.isInteger(v.expectedRevision)||v.expectedRevision<0||v.expectedRevision>=2147483647||typeof v.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.requestId))throw new ReviewInvalid('Invalid review fields');
 return {cardIndex:v.cardIndex,rating:v.rating,expectedRevision:v.expectedRevision,requestId:v.requestId.toLowerCase()};
}
export function scheduleReview(stage:number,rating:Rating,now:Date){
 if(!Number.isInteger(stage)||stage<0||stage>6||!Number.isFinite(now.getTime()))throw new ReviewInvalid('Invalid review schedule');
 const next=rating==='known'?Math.min(6,stage+1):0;
 const interval=rating==='known'?DAYS[next-1]!*86400000:600000;
 return {stage:next,dueAt:new Date(now.getTime()+interval),reviewedAt:now};
}
