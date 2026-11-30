import test from 'node:test';
import assert from 'node:assert/strict';
import {studyOverview} from '../apps/web/src/shared/flashcard-study.ts';
const now=Date.parse('2026-11-30T12:00:00Z');
const row=(assetId,cardIndex,offset)=>({assetId,cardIndex,stage:1,dueAt:new Date(now+offset).toISOString()});
test('new cards and overdue cards are due, oldest overdue first',()=>{
 const result=studyOverview([{id:'a',cardCount:3},{id:'b',cardCount:2}],{'a:1':row('a',1,-100),'a:2':row('a',2,1000),'b:0':row('b',0,-1000),'b:1':row('b',1,2000),'hidden:0':row('hidden',0,-9999)},now);
 assert.deepEqual(result,{total:5,newCards:1,due:3,scheduled:2,reviewed:4,nextAt:now+1000,firstDue:{assetId:'b',cardIndex:0}});
});
test('empty and fully scheduled decks are handled',()=>{
 assert.equal(studyOverview([],{},now).firstDue,null);
 const r=studyOverview([{id:'a',cardCount:1}],{'a:0':row('a',0,1)},now);
 assert.equal(r.due,0);assert.equal(r.firstDue,null);assert.equal(r.nextAt,now+1);
});
test('due boundary is inclusive and first new card is deterministic',()=>{
 assert.deepEqual(studyOverview([{id:'a',cardCount:2}],{},now).firstDue,{assetId:'a',cardIndex:0});
 assert.deepEqual(studyOverview([{id:'a',cardCount:2}],{'a:1':row('a',1,0)},now).firstDue,{assetId:'a',cardIndex:1});
});
