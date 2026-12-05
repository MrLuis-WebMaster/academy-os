import {
  BadRequestException,Body,ConflictException,Controller,ForbiddenException,
  HttpException,InternalServerErrorException,NotFoundException,Param,Post,Req,
} from '@nestjs/common';
import type {AuthenticatedRequest} from '../../../auth/session.guard.js';
import {InvalidCoverSessionId,InvalidSessionCover} from '../domain/session-cover.js';
import {
  CoverAccessDenied,CoverConflict,CoverNotFound,SessionCoverUseCases,
} from '../application/session-cover-use-cases.js';

@Controller('workspaces/:workspaceId/sessions')
export class SessionCoverController {
  constructor(private readonly covers:SessionCoverUseCases){}
  private fail(error:unknown):never {
    if(error instanceof InvalidSessionCover||error instanceof InvalidCoverSessionId)
      throw new BadRequestException(error instanceof InvalidSessionCover?error.message:error.message);
    if(error instanceof CoverAccessDenied)throw new ForbiddenException(error.message);
    if(error instanceof CoverNotFound)throw new NotFoundException(error.message);
    if(error instanceof CoverConflict)throw new ConflictException(error.message);
    if(error instanceof HttpException)throw error;
    throw new InternalServerErrorException('Unable to manage substitutes');
  }
  @Post(':sessionId/cover')
  async assign(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string,
    @Param('sessionId') sessionId:string,@Body() body:unknown){
    try{return await this.covers.assign(workspaceId,req.academyUser!.id,sessionId,body);}
    catch(error){return this.fail(error);}
  }
  @Post(':sessionId/cover/release')
  async release(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string,
    @Param('sessionId') sessionId:string){
    try{return await this.covers.release(workspaceId,req.academyUser!.id,sessionId);}
    catch(error){return this.fail(error);}
  }
}
