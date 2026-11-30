import type {MembershipPort} from '../../academics/application/ports.js';
import {parseReview,ReviewDenied,type ReviewInput} from '../domain/flashcard-review.js';
export type ReviewView={assetId:string;cardIndex:number;stage:number;dueAt:Date;reviewedAt:Date;revision:number;lastRating:string};
export interface FlashcardReviewsRepository{
 list(w:string,u:string):Promise<ReviewView[]>;
 record(w:string,u:string,assetId:string,input:ReviewInput):Promise<ReviewView>;
}
export class FlashcardReviews{
 constructor(private readonly repo:FlashcardReviewsRepository,private readonly members:MembershipPort){}
 private async allow(w:string,u:string){if(!await this.members.hasAnyRole(w,u,['STUDENT']))throw new ReviewDenied('Student access required');}
 async list(w:string,u:string){await this.allow(w,u);return this.repo.list(w,u);}
 async record(w:string,u:string,assetId:string,raw:unknown){await this.allow(w,u);return this.repo.record(w,u,assetId,parseReview(raw));}
}
