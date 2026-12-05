import test from 'node:test';
import assert from 'node:assert/strict';
import {parseClassSummary,InvalidClassSummary} from '../modules/learning/domain/class-summary.js';
import {ClassSummaryUseCases,SummaryAccessDenied,SummaryConflict,SummaryNotesUnpublished} from '../modules/learning/application/class-summary-use-cases.js';
import {SuggestClassSummaryUseCase} from '../modules/learning/application/suggest-class-summary.js';
import {AiConsentRequired,AiPermissionDenied,AiProviderNotConfigured} from '../modules/learning/application/suggest-practice-use-case.js';
import type {ClassSummaryAiRepository,ClassSummaryRepository} from '../modules/learning/application/class-summary-ports.js';
import type {ClassSummaryDraft} from '../modules/learning/domain/class-summary.js';

const body='Hoy practicamos ecuaciones de primer grado y el siguiente paso es resolver dos ejercicios en casa.';
const draft:ClassSummaryDraft={title:'Ecuaciones de primer grado',body};

test('class summaries reject short text, oversized titles and extra fields',()=>{
  assert.deepEqual(parseClassSummary(draft),draft);
  assert.throws(()=>parseClassSummary({...draft,body:'corto'}),InvalidClassSummary);
  assert.throws(()=>parseClassSummary({...draft,title:'x'.repeat(121)}),InvalidClassSummary);
  assert.throws(()=>parseClassSummary({...draft,grade:100}),InvalidClassSummary);
});

test('students cannot write summaries and publication waits for published notes',async()=>{
  const repo:ClassSummaryRepository={
    listStaff:async()=>[],
    listStudent:async()=>[],
    save:async()=>{throw new Error('unexpected save');},
    publish:async()=>{throw new SummaryNotesUnpublished();},
  };
  const denied=new ClassSummaryUseCases(repo,{hasAnyRole:async()=>false});
  await assert.rejects(()=>denied.save('w','student','session',draft),SummaryAccessDenied);
  const teacher=new ClassSummaryUseCases(repo,{hasAnyRole:async(_w,_u,roles)=>roles.includes('TEACHER')});
  await assert.rejects(()=>teacher.publish('w','teacher','session'),SummaryNotesUnpublished);
});

test('AI summary stays a draft, requires consent, and does not call the provider when off or already published',async()=>{
  let reserved=0;
  let proposed=0;
  const ai:ClassSummaryAiRepository={
    isAssignedTeacher:async()=>true,
    teacherNotes:async()=>({
      reflectionId:'r',notes:'Notas de la clase con contenido suficiente para un borrador.',
      sessionTitle:'Álgebra',subjectName:'Matemáticas',
    }),
    summaryStatus:async()=>null,
    reserveDailyAttempt:async()=>{reserved+=1;return 'gen';},
    completeDraft:async(_w,_u,sessionId,_g,input)=>({
      id:'s',sessionId,status:'DRAFT',source:'AI_DRAFT',title:input.title,body:input.body,
    }),
    failAttempt:async()=>{},
  };
  const members={hasAnyRole:async(_w:string,_u:string,roles:readonly string[])=>roles.includes('TEACHER')};
  const off=new SuggestClassSummaryUseCase(ai,members,{model:'test',available:()=>false,propose:async()=>{proposed+=1;return draft;}});
  await assert.rejects(()=>off.execute('w','t','session',{approveExternalProcessing:true}),AiProviderNotConfigured);
  assert.equal(reserved,0);
  assert.equal(proposed,0);
  const on=new SuggestClassSummaryUseCase(ai,members,{model:'test',available:()=>true,propose:async()=>{proposed+=1;return draft;}});
  await assert.rejects(()=>on.execute('w','t','session',{}),AiConsentRequired);
  assert.equal(proposed,0);
  const saved=await on.execute('w','t','session',{approveExternalProcessing:true});
  assert.equal(saved.status,'DRAFT');
  assert.equal(saved.reviewRequired,true);
  assert.equal(saved.source,'AI_DRAFT');
  assert.equal(reserved,1);
  ai.summaryStatus=async()=>'PUBLISHED';
  await assert.rejects(
    ()=>on.execute('w','t','session',{approveExternalProcessing:true}),
    SummaryConflict,
  );
  assert.equal(reserved,1);
  const stranger=new SuggestClassSummaryUseCase(ai,{hasAnyRole:async()=>false},{
    model:'test',available:()=>true,propose:async()=>draft,
  });
  await assert.rejects(()=>stranger.execute('w','s','session',{approveExternalProcessing:true}),AiPermissionDenied);
});
