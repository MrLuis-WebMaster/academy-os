import {
  BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,
  HttpException,HttpStatus,InternalServerErrorException,NotFoundException,Param,Post,Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {AuthenticatedRequest} from '../../../auth/session.guard.js';
import {InvalidClassSummary,InvalidSummarySessionId} from '../domain/class-summary.js';
import {
  SummaryAccessDenied,SummaryConflict,SummaryNoNotes,SummaryNotesUnpublished,
  SummaryNotFound,SummaryTeacherMismatch,ClassSummaryUseCases,
} from '../application/class-summary-use-cases.js';
import {SuggestClassSummaryUseCase,SummaryAiOutputInvalid} from '../application/suggest-class-summary.js';
import {
  AiConsentRequired,AiNotesNotFound,AiPermissionDenied,AiProviderNotConfigured,AiQuotaReached,
} from '../application/suggest-practice-use-case.js';

@Controller('workspaces/:workspaceId/class-alive')
export class ClassSummaryController {
  constructor(
    private readonly summaries:ClassSummaryUseCases,
    private readonly suggestions:SuggestClassSummaryUseCase,
  ){}
  private fail(error:unknown):never {
    if(error instanceof InvalidClassSummary||error instanceof InvalidSummarySessionId
      ||error instanceof SummaryNoNotes||error instanceof SummaryNotesUnpublished)
      throw new BadRequestException(error.message);
    if(error instanceof SummaryAccessDenied||error instanceof SummaryTeacherMismatch)
      throw new ForbiddenException(error.message);
    if(error instanceof SummaryNotFound)throw new NotFoundException(error.message);
    if(error instanceof SummaryConflict)throw new ConflictException(error.message);
    if(error instanceof HttpException)throw error;
    throw new InternalServerErrorException('Unable to manage class summaries');
  }

  @Get('summaries')
  async list(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string){
    try{return await this.summaries.listStaff(workspaceId,req.academyUser!.id);}
    catch(error){return this.fail(error);}
  }
  @Get('summaries/published')
  async published(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string){
    try{return await this.summaries.listStudent(workspaceId,req.academyUser!.id);}
    catch(error){return this.fail(error);}
  }
  @Post('sessions/:sessionId/summary')
  async save(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string,
    @Param('sessionId') sessionId:string,@Body() body:unknown){
    try{return await this.summaries.save(workspaceId,req.academyUser!.id,sessionId,body);}
    catch(error){return this.fail(error);}
  }
  @Post('sessions/:sessionId/summary/publish')
  async publish(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string,
    @Param('sessionId') sessionId:string){
    try{return await this.summaries.publish(workspaceId,req.academyUser!.id,sessionId);}
    catch(error){return this.fail(error);}
  }
  @Post('sessions/:sessionId/suggest-summary')
  async suggest(@Req() req:AuthenticatedRequest,@Param('workspaceId') workspaceId:string,
    @Param('sessionId') sessionId:string,@Body() body:unknown){
    try{return await this.suggestions.execute(workspaceId,req.academyUser!.id,sessionId,body);}
    catch(error){
      if(error instanceof AiPermissionDenied||error instanceof SummaryTeacherMismatch)
        throw new ForbiddenException(error.message);
      if(error instanceof AiConsentRequired||error instanceof SummaryNoNotes)
        throw new BadRequestException(error.message);
      if(error instanceof AiNotesNotFound||error instanceof SummaryNotFound)
        throw new NotFoundException(error.message);
      if(error instanceof SummaryConflict)throw new ConflictException(error.message);
      if(error instanceof AiQuotaReached)throw new HttpException(error.message,HttpStatus.TOO_MANY_REQUESTS);
      if(error instanceof AiProviderNotConfigured||error instanceof SummaryAiOutputInvalid)
        throw new ServiceUnavailableException(error.message);
      if(error instanceof HttpException)throw error;
      throw new InternalServerErrorException('Unable to propose a summary draft; nothing was published');
    }
  }
}
