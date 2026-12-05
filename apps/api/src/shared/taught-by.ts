import type {Prisma} from '../generated/prisma/client.js';

/** Assigned teacher or an active substitute for that class. */
export function taughtBy(workspaceId:string,userId:string){
  return {
    OR:[
      {teacher:{workspaceId,userId}},
      {covers:{some:{releasedAt:null,workspaceId,substitute:{workspaceId,userId}}}},
    ],
  };
}

export async function coversSession(
  db:Prisma.TransactionClient,workspaceId:string,userId:string,sessionId:string,
){
  const cover=await db.sessionCover.findFirst({
    where:{sessionId,workspaceId,releasedAt:null,substitute:{workspaceId,userId}},
    select:{id:true},
  });
  return Boolean(cover);
}
