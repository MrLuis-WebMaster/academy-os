import test from 'node:test';
import assert from 'node:assert/strict';
import {EmailOperations} from '../modules/notifications/application/email-operations.js';
import {parseEmailOperationsFilter,summarizeEmailStates,EmailOperationsDenied,EmailOperationsInvalid} from '../modules/notifications/domain/email-operations.js';
test('filter validates delivery states and opaque cursor',()=>{
 assert.deepEqual(parseEmailOperationsFilter('SENT','abc-123'),{state:'SENT',after:'abc-123'});
 assert.deepEqual(parseEmailOperationsFilter(undefined,undefined),{state:null,after:null});
 assert.throws(()=>parseEmailOperationsFilter('DELIVERED',null),EmailOperationsInvalid);
 assert.throws(()=>parseEmailOperationsFilter(['SENT'],null),EmailOperationsInvalid);
 assert.throws(()=>parseEmailOperationsFilter(null,'../secret'),EmailOperationsInvalid);
});
test('summary retains provider acceptance rather than inferred delivery',()=>{
 assert.deepEqual(summarizeEmailStates([{state:'SENT',count:2},{state:'FAILED',count:1}]),{QUEUED:0,SENT:2,SKIPPED:0,FAILED:1,total:3});
});
test('unauthorized actor cannot read repository',async()=>{
 const operations=new EmailOperations({list:async()=>{throw Error('unexpected query');}},{hasAnyRole:async()=>false});
 await assert.rejects(()=>operations.list('w','student',undefined,undefined),EmailOperationsDenied);
});
