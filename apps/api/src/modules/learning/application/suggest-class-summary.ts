import type {MembershipPort} from '../../academics/application/ports.js';
import {parseClassSummary,InvalidClassSummary} from '../domain/class-summary.js';
import {minimizeTeachingNotes} from '../domain/suggestion.js';
import type {ClassSummaryAiProvider,ClassSummaryAiRepository} from './class-summary-ports.js';
import {SummaryConflict} from './class-summary-use-cases.js';
import {
  AiConsentRequired,AiNotesNotFound,AiPermissionDenied,AiProviderNotConfigured,AiQuotaReached,
} from './suggest-practice-use-case.js';

export class SummaryAiOutputInvalid extends Error {
  constructor(){super('The AI provider returned an invalid class-summary draft');this.name='SummaryAiOutputInvalid';}
}

/** Proposes a draft only. Publication stays a separate, human action. */
export class SuggestClassSummaryUseCase {
  constructor(
    private readonly repository:ClassSummaryAiRepository,
    private readonly members:MembershipPort,
    private readonly provider:ClassSummaryAiProvider,
  ){}
  async execute(workspaceId:string,actorId:string,sessionId:string,raw:unknown){
    const manager=await this.members.hasAnyRole(workspaceId,actorId,['OWNER','ADMIN']);
    const teacher=!manager&&await this.members.hasAnyRole(workspaceId,actorId,['TEACHER'])
      &&await this.repository.isAssignedTeacher(workspaceId,actorId,sessionId);
    if(!manager&&!teacher)throw new AiPermissionDenied();
    if(!raw||typeof raw!=='object'||(raw as Record<string,unknown>).approveExternalProcessing!==true){
      throw new AiConsentRequired();
    }
    if(!this.provider.available())throw new AiProviderNotConfigured();
    const snapshot=await this.repository.teacherNotes(workspaceId,sessionId);
    if(!snapshot||snapshot.notes.trim().length<10)throw new AiNotesNotFound();
    if(await this.repository.summaryStatus(workspaceId,sessionId)==='PUBLISHED'){
      throw new SummaryConflict('This class summary was already published');
    }
    const generationId=await this.repository.reserveDailyAttempt(
      workspaceId,actorId,sessionId,this.provider.model,
    );
    try{
      const suggestion=await this.provider.propose({
        notes:minimizeTeachingNotes(snapshot.notes),
        sessionTitle:snapshot.sessionTitle,
        subjectName:snapshot.subjectName,
        methodology:snapshot.methodology,
      });
      let draft;
      try{draft=parseClassSummary(suggestion);}
      catch(error){
        if(error instanceof InvalidClassSummary)throw new SummaryAiOutputInvalid();
        throw error;
      }
      const saved=await this.repository.completeDraft(
        workspaceId,actorId,sessionId,generationId,draft,
      );
      return {...saved,model:this.provider.model,reviewRequired:true as const};
    }catch(error){
      await this.repository.failAttempt(generationId).catch(()=>{});
      throw error;
    }
  }
}
