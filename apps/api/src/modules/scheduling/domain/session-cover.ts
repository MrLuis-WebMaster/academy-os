import {z} from 'zod';

export const coverInput=z.object({
  substituteTeacherProfileId:z.string().trim().min(1).max(128),
  reason:z.string().trim().min(5).max(300),
}).strict();
export type CoverRequest=z.infer<typeof coverInput>;

export class InvalidSessionCover extends Error {
  constructor(readonly details:unknown){
    super('Choose a substitute teacher and a reason of 5 to 300 characters');
    this.name='InvalidSessionCover';
  }
}
export class InvalidCoverSessionId extends Error {
  constructor(){super('A valid lesson identifier is required');this.name='InvalidCoverSessionId';}
}

export function parseCoverRequest(raw:unknown):CoverRequest {
  const parsed=coverInput.safeParse(raw);
  if(!parsed.success)throw new InvalidSessionCover(parsed.error.flatten());
  return parsed.data;
}
export function parseCoverSessionId(raw:unknown):string {
  if(typeof raw!=='string'||!raw.trim()||raw.length>128)throw new InvalidCoverSessionId();
  return raw.trim();
}
