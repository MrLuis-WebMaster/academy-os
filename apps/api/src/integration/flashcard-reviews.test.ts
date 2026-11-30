import test from 'node:test';
import assert from 'node:assert/strict';
import {parseReview,scheduleReview,ReviewInvalid,ReviewDenied} from '../modules/learning/domain/flashcard-review.js';
import {FlashcardReviews} from '../modules/learning/application/flashcard-reviews.js';
const now=new Date('2026-11-30T00:00:00Z'),id='00000000-0000-4000-8000-000000000001';
test('known cards progress through bounded intervals; missed cards reset',()=>{
 let stage=0;
 for(const days of [1,3,7,14,30,60,60]){
  const next=scheduleReview(stage,'known',now);stage=next.stage;
  assert.equal(next.dueAt.getTime()-now.getTime(),days*86400000);
 }
 assert.equal(stage,6);
 const missed=scheduleReview(stage,'review',now);
 assert.equal(missed.stage,0);assert.equal(missed.dueAt.getTime()-now.getTime(),600000);
});
test('only bounded indices, ratings and revisions are accepted',()=>{
 const raw={cardIndex:0,rating:'known',expectedRevision:0,requestId:id};
 assert.deepEqual(parseReview(raw),raw);
 for(const value of [{...raw,cardIndex:30},{...raw,cardIndex:0.5},{...raw,expectedRevision:-1},{...raw,rating:'pass'},{...raw,requestId:'bad'}])assert.throws(()=>parseReview(value),ReviewInvalid);
});
test('student access required before repository call',async()=>{
 const app=new FlashcardReviews({list:async()=>{throw Error('unexpected');},record:async()=>{throw Error('unexpected');}},{hasAnyRole:async()=>false});
 await assert.rejects(()=>app.list('w','u'),ReviewDenied);
 await assert.rejects(()=>app.record('w','u','a',{}),ReviewDenied);
});
