import {Controller,Get,Post,Req,Param,Body,ForbiddenException,BadRequestException,ConflictException,InternalServerErrorException} from '@nestjs/common';
import type {AuthenticatedRequest} from '../../../auth/session.guard.js';
import {FlashcardReviews} from '../application/flashcard-reviews.js';
import {ReviewDenied,ReviewInvalid,ReviewConflict} from '../domain/flashcard-review.js';
@Controller('workspaces/:workspaceId/flashcard-reviews')
export class FlashcardReviewsController{
 constructor(private readonly reviews:FlashcardReviews){}
 private fail(e:unknown):never{
  if(e instanceof ReviewDenied)throw new ForbiddenException(e.message);
  if(e instanceof ReviewInvalid)throw new BadRequestException(e.message);
  if(e instanceof ReviewConflict)throw new ConflictException(e.message);
  throw new InternalServerErrorException('Study review unavailable');
 }
 @Get() async list(@Req() req:AuthenticatedRequest,@Param('workspaceId') w:string){try{return await this.reviews.list(w,req.academyUser!.id);}catch(e){return this.fail(e);}}
 @Post(':assetId') async record(@Req() req:AuthenticatedRequest,@Param('workspaceId') w:string,@Param('assetId') id:string,@Body() raw:unknown){
  if(req.headers.origin!==new URL(process.env.WEB_ORIGIN||'http://localhost:5173').origin)throw new ForbiddenException('Invalid origin');
  try{return await this.reviews.record(w,req.academyUser!.id,id,raw);}catch(e){return this.fail(e);}
 }
}
