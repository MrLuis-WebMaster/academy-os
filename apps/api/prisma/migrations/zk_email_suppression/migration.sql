ALTER TABLE "EmailNoticeDelivery" ADD COLUMN "recipientFingerprint" TEXT;
CREATE TABLE "EmailSuppression" (
 "recipientFingerprint" TEXT PRIMARY KEY,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
