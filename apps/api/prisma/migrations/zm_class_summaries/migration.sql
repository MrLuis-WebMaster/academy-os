CREATE TABLE "ClassSummary" (
 "id" TEXT NOT NULL,
 "sessionId" TEXT NOT NULL,
 "reflectionId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "body" TEXT NOT NULL,
 "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
 "source" TEXT NOT NULL DEFAULT 'MANUAL',
 "approvedAt" TIMESTAMP(3),
 "createdByUserId" TEXT NOT NULL,
 CONSTRAINT "ClassSummary_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ClassSummary_title_len" CHECK (char_length("title") BETWEEN 3 AND 120),
 CONSTRAINT "ClassSummary_body_len" CHECK (char_length("body") BETWEEN 40 AND 1500),
 CONSTRAINT "ClassSummary_source_chk" CHECK ("source" IN ('MANUAL','AI_DRAFT'))
);
CREATE UNIQUE INDEX "ClassSummary_sessionId_key" ON "ClassSummary"("sessionId");
CREATE UNIQUE INDEX "ClassSummary_reflectionId_key" ON "ClassSummary"("reflectionId");
CREATE INDEX "ClassSummary_createdByUserId_idx" ON "ClassSummary"("createdByUserId");
ALTER TABLE "ClassSummary" ADD CONSTRAINT "ClassSummary_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassSummary" ADD CONSTRAINT "ClassSummary_reflectionId_fkey" FOREIGN KEY ("reflectionId") REFERENCES "ClassReflection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassSummary" ADD CONSTRAINT "ClassSummary_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
