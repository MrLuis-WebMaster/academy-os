import {Controller,Get,Param,Query,Req,ForbiddenException,BadRequestException,InternalServerErrorException} from '@nestjs/common';
import type {AuthenticatedRequest} from '../../../auth/session.guard.js';
import {EmailOperations} from '../application/email-operations.js';
import {EmailOperationsDenied,EmailOperationsInvalid} from '../domain/email-operations.js';
@Controller('workspaces/:workspaceId/notifications/email-operations')
export class EmailOperationsController{
 constructor(private readonly operations:EmailOperations){}
 @Get() async list(@Req() req:AuthenticatedRequest,@Param('workspaceId') w:string,@Query('state') state:unknown,@Query('after') after:unknown){
  try{return await this.operations.list(w,req.academyUser!.id,state,after);}
  catch(e){
   if(e instanceof EmailOperationsDenied)throw new ForbiddenException('Academy manager required');
   if(e instanceof EmailOperationsInvalid)throw new BadRequestException(e.message);
   throw new InternalServerErrorException('Email delivery history unavailable');
  }
 }
}
