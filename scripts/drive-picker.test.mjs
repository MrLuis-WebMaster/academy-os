import test from 'node:test';
import assert from 'node:assert/strict';
import {drivePickerConfig} from '../apps/api/src/modules/classroom/infrastructure/drive-picker-config.ts';
import {downloadDriveFile,DRIVE_MAX_BYTES} from '../apps/web/src/shared/google-drive-picker.ts';

const env={ACADEMY_DRIVE_PICKER_ENABLED:'true',GOOGLE_DRIVE_PICKER_CLIENT_ID:'fixture.apps.googleusercontent.com',GOOGLE_DRIVE_PICKER_API_KEY:'AIza'+'a'.repeat(35),GOOGLE_DRIVE_PICKER_APP_ID:'123456789'};
test('picker is disabled by default, requires private uploads and exposes only public configuration',()=>{
 assert.equal(drivePickerConfig(true,{}),null);
 assert.equal(drivePickerConfig(false,env),null);
 assert.equal(drivePickerConfig(true,{...env,GOOGLE_DRIVE_PICKER_APP_ID:'bad'}),null);
 assert.deepEqual(drivePickerConfig(true,{...env,GOOGLE_CLIENT_SECRET:'never-return'}),{clientId:env.GOOGLE_DRIVE_PICKER_CLIENT_ID,developerKey:env.GOOGLE_DRIVE_PICKER_API_KEY,appId:env.GOOGLE_DRIVE_PICKER_APP_ID});
});
const bytes=new Uint8Array([37,80,68,70,45,49,10]);
const metadata={id:'drive_id',name:'lesson.pdf',mimeType:'application/pdf',size:String(bytes.length),trashed:false,capabilities:{canDownload:true}};
test('download uses fixed Google URLs, validates selection, never sends token to AcademyOS',async()=>{
 const calls=[];
 const file=await downloadDriveFile('token-fixture','drive_id','resource-key',new AbortController().signal,async(url,options)=>{
  calls.push(url);
  assert.equal(new Headers(options.headers).get('Authorization'),'Bearer token-fixture');
  assert.equal(new Headers(options.headers).get('X-Goog-Drive-Resource-Keys'),'drive_id/resource-key');
  assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  return calls.length===1?Response.json(metadata):new Response(bytes);
 });
 assert.equal(file.name,'lesson.pdf');assert.equal(file.type,'application/pdf');assert.deepEqual(new Uint8Array(await file.arrayBuffer()),bytes);
 assert.equal(calls.length,2);assert.ok(calls.every(url=>url.startsWith('https://www.googleapis.com/drive/v3/files/drive_id?')));
});
test('rejects unapproved formats, oversized files and denied downloads before downloading',async()=>{
 for(const invalid of [{...metadata,mimeType:'application/vnd.google-apps.document'},{...metadata,size:String(DRIVE_MAX_BYTES+1)},{...metadata,capabilities:{canDownload:false}},{...metadata,trashed:true}]){
  let calls=0;
  await assert.rejects(()=>downloadDriveFile('token-fixture','drive_id',undefined,new AbortController().signal,async()=>{calls++;return Response.json(invalid);}));
  assert.equal(calls,1);
 }
});
test('rejects altered size or invalid file ID without accepting the payload',async()=>{
 let calls=0;
 await assert.rejects(()=>downloadDriveFile('token-fixture','drive_id',undefined,new AbortController().signal,async()=>++calls===1?Response.json({...metadata,size:'2'}):new Response(bytes)));
 await assert.rejects(()=>downloadDriveFile('token-fixture','../secret',undefined,new AbortController().signal,async()=>{throw new Error('unexpected request');}),/no válido/);
});
