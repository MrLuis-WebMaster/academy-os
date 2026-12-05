import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCoverRequest,InvalidSessionCover} from '../modules/scheduling/domain/session-cover.js';
import {SessionCoverUseCases,CoverAccessDenied} from '../modules/scheduling/application/session-cover-use-cases.js';

const request={substituteTeacherProfileId:'teacher-2',reason:'Cobertura por ausencia del docente titular'};
test('a cover needs a teacher and a private reason',()=>{
  assert.deepEqual(parseCoverRequest(request),request);
  assert.throws(()=>parseCoverRequest({...request,reason:'no'}),InvalidSessionCover);
  assert.throws(()=>parseCoverRequest({...request,note:'secreto'}),InvalidSessionCover);
});
test('only academy managers can assign a substitute',async()=>{
  const cases=new SessionCoverUseCases({
    assign:async()=>{throw new Error('unexpected');},
    release:async()=>{throw new Error('unexpected');},
  },{hasAnyRole:async()=>false});
  await assert.rejects(()=>cases.assign('w','teacher','session',request),CoverAccessDenied);
  await assert.rejects(()=>cases.release('w','teacher','session'),CoverAccessDenied);
});
