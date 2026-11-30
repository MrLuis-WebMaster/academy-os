CREATE TABLE "EmailProviderFeedback" (
 "providerId" TEXT NOT NULL,
 "kind" TEXT NOT NULL CHECK ("kind" IN ('DELIVERY_DELAYED','DELIVERED','FAILED','SUPPRESSED','BOUNCED','COMPLAINED')),
 "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("providerId","kind")
);
CREATE INDEX "EmailProviderFeedback_receivedAt_idx" ON "EmailProviderFeedback"("receivedAt");
CREATE INDEX "EmailNoticeDelivery_providerId_idx" ON "EmailNoticeDelivery"("providerId");
