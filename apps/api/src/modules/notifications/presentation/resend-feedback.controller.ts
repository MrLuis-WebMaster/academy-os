import {Controller,Post,Req,HttpCode,BadRequestException,ServiceUnavailableException,InternalServerErrorException} from '@nestjs/common';
import type {RawBodyRequest} from '@nestjs/common';
import type {Request} from 'express';
import {Public} from '../../../auth/public.js';
import {ReceiveEmailFeedback} from '../application/email-feedback.js';
import {InvalidEmailFeedback} from '../domain/email-feedback.js';
@Controller('notifications/resend')
export class ResendFeedbackController{
 constructor(private readonly receiver:ReceiveEmailFeedback){}
 @Public()
 @Post('events')
 @HttpCode(200)
 async receive(@Req() req:RawBodyRequest<Request>){
  if(process.env.ACADEMY_EMAIL_FEEDBACK_ENABLED!=='true')throw new ServiceUnavailableException('Email feedback disabled');
  if(!req.rawBody)throw new BadRequestException('Raw webhook body required');
  try{return await this.receiver.receive(req.rawBody,req.headers);}
  catch(e){
   if(e instanceof InvalidEmailFeedback)throw new BadRequestException('Invalid email webhook');
   throw new InternalServerErrorException('Email feedback unavailable');
  }
 }
}
