import {lockEmailProviderId,suppressFromFeedback} from './email-suppression.js';
import {prisma} from '../../../lib/prisma.js';
import type {EmailFeedbackRepository} from '../application/email-feedback.js';
import type {EmailFeedback} from '../domain/email-feedback.js';
export class PrismaEmailFeedback implements EmailFeedbackRepository{
 async record(event:EmailFeedback){
  // Record a bounded projection, including events arriving before send completion.
  // The composite key makes retries idempotent without retaining payload/recipient.
  await prisma.$transaction(async tx=>{
   await lockEmailProviderId(tx,event.providerId);
   await tx.emailProviderFeedback.createMany({data:[event],skipDuplicates:true});
   await suppressFromFeedback(tx,event.providerId);
  });
 }
}
