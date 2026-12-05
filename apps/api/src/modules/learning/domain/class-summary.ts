import {z} from 'zod';

/** A short student-facing recap. It is never a grade and never auto-published. */
export const classSummaryInput=z.object({
  title:z.string().trim().min(3).max(120),
  body:z.string().trim().min(40).max(1500),
}).strict();
export type ClassSummaryDraft=z.infer<typeof classSummaryInput>;

export class InvalidClassSummary extends Error {
  constructor(readonly details:unknown){
    super('A class summary needs a title and between 40 and 1500 characters');
    this.name='InvalidClassSummary';
  }
}
export class InvalidSummarySessionId extends Error {
  constructor(){super('A valid lesson identifier is required');this.name='InvalidSummarySessionId';}
}

export function parseClassSummary(raw:unknown):ClassSummaryDraft {
  const parsed=classSummaryInput.safeParse(raw);
  if(!parsed.success)throw new InvalidClassSummary(parsed.error.flatten());
  return parsed.data;
}
export function parseSummarySessionId(raw:unknown):string {
  if(typeof raw!=='string'||!raw.trim()||raw.length>128)throw new InvalidSummarySessionId();
  return raw.trim();
}
