import {createHmac} from 'node:crypto';
import type {Prisma} from '../../../generated/prisma/client.js';
export function recipientFingerprint(secret:string,email:string){
 if(!/^[a-fA-F0-9]{64}$/.test(secret)||/^0{64}$/.test(secret))throw new Error('Email suppression key required');
 return createHmac('sha256',Buffer.from(secret,'hex')).update('academy-os:email:v1:'+email.trim().toLowerCase()).digest('hex');
}
export async function lockEmailProviderId(tx:Prisma.TransactionClient,providerId:string){
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy-os:email-provider:'+providerId}))::text`;
}
export async function suppressFromFeedback(tx:Prisma.TransactionClient,providerId:string){
 await tx.$executeRaw`
  INSERT INTO "EmailSuppression" ("recipientFingerprint")
  SELECT DISTINCT d."recipientFingerprint" FROM "EmailNoticeDelivery" d
  JOIN "EmailProviderFeedback" f ON f."providerId"=d."providerId"
  WHERE d."providerId"=${providerId} AND d.state='SENT' AND d."recipientFingerprint" IS NOT NULL
  AND f.kind IN ('BOUNCED','COMPLAINED','SUPPRESSED')
  ON CONFLICT ("recipientFingerprint") DO NOTHING
 `;
}
