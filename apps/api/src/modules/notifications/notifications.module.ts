import {Module} from '@nestjs/common';
import {ResendFeedbackController} from './presentation/resend-feedback.controller.js';
import {ReceiveEmailFeedback} from './application/email-feedback.js';
import {PrismaEmailFeedback} from './infrastructure/prisma-email-feedback.js';
import {ResendFeedbackVerifier} from './infrastructure/resend-feedback-verifier.js';
import {EmailOperationsController} from './presentation/email-operations.controller.js';
import {EmailOperations} from './application/email-operations.js';
import {PrismaEmailOperations} from './infrastructure/prisma-email-operations.js';
import {EmailNoticeController} from './presentation/email-notice.controller.js';
import {EmailNoticePreferences} from './application/email-notice-use-cases.js';
import {PrismaEmailPreferences} from './infrastructure/prisma-email-notices.js';
import {ReminderPreferencesController} from './presentation/reminder-preferences.controller.js';
import {ReminderPreferencesUseCases} from './application/reminder-use-cases.js';
import {PrismaReminderPreferences} from './infrastructure/prisma-reminder-preferences.js';
import {PrismaMembershipAdapter} from '../academics/infrastructure/prisma-subject-repository.js';
import {NotificationUseCases} from './application/notification-use-cases.js';
import {PrismaNotificationMailbox} from './infrastructure/prisma-notification-mailbox.js';
import {NotificationsController} from './presentation/notifications.controller.js';

@Module({
 controllers:[NotificationsController,ReminderPreferencesController,EmailNoticeController,EmailOperationsController,ResendFeedbackController],
 providers:[{
  provide:ReceiveEmailFeedback,
  useFactory:()=>new ReceiveEmailFeedback(new PrismaEmailFeedback(),process.env.ACADEMY_EMAIL_FEEDBACK_ENABLED==='true'?new ResendFeedbackVerifier(process.env.RESEND_WEBHOOK_SECRET||''):{verify:()=>{throw new Error('Feedback disabled');}}),
 },{
  provide:EmailOperations,
  useFactory:()=>new EmailOperations(new PrismaEmailOperations(),new PrismaMembershipAdapter()),
 },{
  provide:EmailNoticePreferences,
  useFactory:()=>new EmailNoticePreferences(new PrismaEmailPreferences(),new PrismaMembershipAdapter(),process.env.ACADEMY_EMAIL_NOTICES_ENABLED==='true'),
 },{
  provide:ReminderPreferencesUseCases,
  useFactory:()=>new ReminderPreferencesUseCases(new PrismaReminderPreferences(),new PrismaMembershipAdapter()),
 },{
  provide:NotificationUseCases,
  useFactory:()=>new NotificationUseCases(new PrismaNotificationMailbox(),new PrismaMembershipAdapter()),
 }],
})
export class NotificationsModule {}
