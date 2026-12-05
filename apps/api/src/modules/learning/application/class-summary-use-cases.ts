import type {MembershipPort} from '../../academics/application/ports.js';
import {parseClassSummary,parseSummarySessionId} from '../domain/class-summary.js';
import type {ClassSummaryRepository} from './class-summary-ports.js';

export class SummaryAccessDenied extends Error {
  constructor(){super('You cannot access class summaries in this academy');this.name='SummaryAccessDenied';}
}
export class SummaryNotFound extends Error {
  constructor(){super('Class not found');this.name='SummaryNotFound';}
}
export class SummaryNoNotes extends Error {
  constructor(message='Save Class Alive notes before writing a summary'){
    super(message);this.name='SummaryNoNotes';
  }
}
export class SummaryNotesUnpublished extends Error {
  constructor(){super('Publish the class notes before publishing the summary');this.name='SummaryNotesUnpublished';}
}
export class SummaryTeacherMismatch extends Error {
  constructor(){super('Only the assigned teacher can edit this class summary');this.name='SummaryTeacherMismatch';}
}
export class SummaryConflict extends Error {
  constructor(message='Save a summary draft before publishing or refresh this class'){
    super(message);this.name='SummaryConflict';
  }
}

export class ClassSummaryUseCases {
  constructor(private readonly summaries:ClassSummaryRepository,private readonly membership:MembershipPort){}
  private async authorize(workspaceId:string,userId:string,roles:readonly ('OWNER'|'ADMIN'|'TEACHER'|'STUDENT')[]){
    if(!workspaceId||!userId||!await this.membership.hasAnyRole(workspaceId,userId,roles)){
      throw new SummaryAccessDenied();
    }
  }
  async listStaff(workspaceId:string,userId:string){
    await this.authorize(workspaceId,userId,['OWNER','ADMIN','TEACHER']);
    return this.summaries.listStaff(workspaceId,userId);
  }
  async listStudent(workspaceId:string,userId:string){
    await this.authorize(workspaceId,userId,['STUDENT']);
    return this.summaries.listStudent(workspaceId,userId);
  }
  async save(workspaceId:string,userId:string,sessionId:unknown,raw:unknown){
    const id=parseSummarySessionId(sessionId);
    const draft=parseClassSummary(raw);
    await this.authorize(workspaceId,userId,['OWNER','ADMIN','TEACHER']);
    return this.summaries.save(workspaceId,userId,id,draft);
  }
  async publish(workspaceId:string,userId:string,sessionId:unknown){
    const id=parseSummarySessionId(sessionId);
    await this.authorize(workspaceId,userId,['OWNER','ADMIN','TEACHER']);
    return this.summaries.publish(workspaceId,userId,id);
  }
}
