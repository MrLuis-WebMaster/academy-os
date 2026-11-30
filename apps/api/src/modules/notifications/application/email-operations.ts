import type {EmailFeedbackType} from '../domain/email-feedback.js';
import type {MembershipPort} from '../../academics/application/ports.js';
import {EmailOperationsDenied,parseEmailOperationsFilter,type EmailOperationsFilter} from '../domain/email-operations.js';
export type EmailDeliveryView={id:string;kind:string;state:string;feedback:EmailFeedbackType|null;attempts:number;errorCode:string|null;createdAt:Date;finishedAt:Date|null;nextAttemptAt:Date};
export type EmailOperationsView={summary:{QUEUED:number;SENT:number;SKIPPED:number;FAILED:number;total:number};rows:EmailDeliveryView[];nextCursor:string|null;summarySince:Date;historySince:Date};
export interface EmailOperationsRepository{
 list(w:string,u:string,filter:EmailOperationsFilter,now:Date):Promise<EmailOperationsView>;
}
export class EmailOperations{
 constructor(private readonly repository:EmailOperationsRepository,private readonly members:MembershipPort){}
 async list(w:string,u:string,state:unknown,after:unknown){
  if(!await this.members.hasAnyRole(w,u,['OWNER','ADMIN']))throw new EmailOperationsDenied('Academy manager required');
  return this.repository.list(w,u,parseEmailOperationsFilter(state,after),new Date());
 }
}
