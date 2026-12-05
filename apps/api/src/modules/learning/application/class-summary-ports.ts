import type {ClassSummaryDraft} from '../domain/class-summary.js';
import type {TeacherNoteSnapshot} from './ports.js';

export type SummaryStatus='DRAFT'|'REVIEW'|'PUBLISHED';
export interface StaffClassSummary {
  id:string;sessionId:string;status:SummaryStatus;source:'MANUAL'|'AI_DRAFT';
  title:string;body:string;approvedAt:Date|null;
  session:{title:string;courseId:string|null};
}
export interface StudentClassSummary {
  id:string;title:string;body:string;approvedAt:Date|null;
  session:{id:string;courseId:string|null;title:string};
}

export interface ClassSummaryRepository {
  listStaff(workspaceId:string,userId:string):Promise<StaffClassSummary[]>;
  listStudent(workspaceId:string,userId:string):Promise<StudentClassSummary[]>;
  save(workspaceId:string,userId:string,sessionId:string,draft:ClassSummaryDraft):Promise<{
    id:string;sessionId:string;status:'DRAFT';source:'MANUAL';title:string;body:string;
  }>;
  publish(workspaceId:string,userId:string,sessionId:string):Promise<{
    id:string;status:'PUBLISHED';approvedAt:Date;
  }>;
}

export interface ClassSummaryAiRepository {
  isAssignedTeacher(workspaceId:string,userId:string,sessionId:string):Promise<boolean>;
  teacherNotes(workspaceId:string,sessionId:string):Promise<TeacherNoteSnapshot|null>;
  summaryStatus(workspaceId:string,sessionId:string):Promise<SummaryStatus|null>;
  reserveDailyAttempt(workspaceId:string,userId:string,sessionId:string,model:string):Promise<string>;
  completeDraft(
    workspaceId:string,userId:string,sessionId:string,generationId:string,draft:ClassSummaryDraft,
  ):Promise<{id:string;sessionId:string;status:'DRAFT';source:'AI_DRAFT';title:string;body:string}>;
  failAttempt(id:string):Promise<void>;
}

export interface ClassSummaryAiProvider {
  readonly model:string;
  available():boolean;
  propose(input:{
    notes:string;sessionTitle:string;subjectName:string;
    methodology?:TeacherNoteSnapshot['methodology'];
  }):Promise<unknown>;
}
