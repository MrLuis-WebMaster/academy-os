export const EMAIL_STATES=['QUEUED','SENT','SKIPPED','FAILED'] as const;
export type EmailState=typeof EMAIL_STATES[number];
export type EmailOperationsFilter={state:EmailState|null;after:string|null};
export const EMAIL_HISTORY_DAYS=30;
export const EMAIL_SUMMARY_DAYS=7;
export class EmailOperationsInvalid extends Error{}
export class EmailOperationsDenied extends Error{}
export function parseEmailOperationsFilter(state:unknown,after:unknown):EmailOperationsFilter{
 if(state!==undefined&&state!==null&&state!==''&&(typeof state!=='string'||!EMAIL_STATES.some(s=>s===state)))throw new EmailOperationsInvalid('Invalid delivery state');
 if(after!==undefined&&after!==null&&after!==''&&(typeof after!=='string'||after.length>128||!/^[A-Za-z0-9_-]+$/.test(after)))throw new EmailOperationsInvalid('Invalid cursor');
 return {state:typeof state==='string'&&state?state as EmailState:null,after:typeof after==='string'&&after?after:null};
}
export function summarizeEmailStates(rows:readonly {state:string;count:number}[]){
 const totals={QUEUED:0,SENT:0,SKIPPED:0,FAILED:0};
 for(const row of rows){if(EMAIL_STATES.some(s=>s===row.state))totals[row.state as EmailState]+=row.count;}
 return {...totals,total:Object.values(totals).reduce((sum,count)=>sum+count,0)};
}
