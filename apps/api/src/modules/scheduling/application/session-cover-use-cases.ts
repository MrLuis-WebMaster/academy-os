import type {MembershipPort} from '../../academics/application/ports.js';
import {parseCoverRequest,parseCoverSessionId} from '../domain/session-cover.js';
import type {SessionCoverRepository} from './session-cover-ports.js';

export class CoverAccessDenied extends Error {
  constructor(){super('Only an owner or administrator can assign a substitute');this.name='CoverAccessDenied';}
}
export class CoverNotFound extends Error {
  constructor(){super('Class not found');this.name='CoverNotFound';}
}
export class CoverConflict extends Error {
  constructor(message='This class cannot take that substitute'){
    super(message);this.name='CoverConflict';
  }
}

export class SessionCoverUseCases {
  constructor(private readonly covers:SessionCoverRepository,private readonly membership:MembershipPort){}
  private async authorize(workspaceId:string,userId:string){
    if(!workspaceId||!userId||!await this.membership.hasAnyRole(workspaceId,userId,['OWNER','ADMIN'])){
      throw new CoverAccessDenied();
    }
  }
  async assign(workspaceId:string,userId:string,sessionId:unknown,raw:unknown){
    const id=parseCoverSessionId(sessionId);
    const request=parseCoverRequest(raw);
    await this.authorize(workspaceId,userId);
    return this.covers.assign(workspaceId,userId,id,request);
  }
  async release(workspaceId:string,userId:string,sessionId:unknown){
    const id=parseCoverSessionId(sessionId);
    await this.authorize(workspaceId,userId);
    return this.covers.release(workspaceId,userId,id);
  }
}
