import type {CoverRequest} from '../domain/session-cover.js';

export interface AssignedCover {
  id:string;
  sessionId:string;
  substituteTeacherProfileId:string;
  substituteName:string;
}
export interface SessionCoverRepository {
  assign(workspaceId:string,actorId:string,sessionId:string,request:CoverRequest):Promise<AssignedCover>;
  release(workspaceId:string,actorId:string,sessionId:string):Promise<{sessionId:string;released:true}>;
}
