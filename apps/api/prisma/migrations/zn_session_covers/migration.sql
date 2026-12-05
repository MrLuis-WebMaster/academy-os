CREATE TABLE "SessionCover" (
 "id" TEXT NOT NULL,
 "sessionId" TEXT NOT NULL,
 "workspaceId" TEXT NOT NULL,
 "substituteTeacherProfileId" TEXT NOT NULL,
 "assignedByUserId" TEXT NOT NULL,
 "reason" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "releasedAt" TIMESTAMP(3),
 "releasedByUserId" TEXT,
 CONSTRAINT "SessionCover_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SessionCover_reason_len" CHECK (char_length("reason") BETWEEN 5 AND 300)
);
CREATE INDEX "SessionCover_workspaceId_substituteTeacherProfileId_idx" ON "SessionCover"("workspaceId","substituteTeacherProfileId");
CREATE INDEX "SessionCover_sessionId_releasedAt_idx" ON "SessionCover"("sessionId","releasedAt");
CREATE UNIQUE INDEX "SessionCover_one_active_session" ON "SessionCover"("sessionId") WHERE "releasedAt" IS NULL;
ALTER TABLE "SessionCover" ADD CONSTRAINT "SessionCover_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionCover" ADD CONSTRAINT "SessionCover_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionCover" ADD CONSTRAINT "SessionCover_substituteTeacherProfileId_fkey" FOREIGN KEY ("substituteTeacherProfileId") REFERENCES "TeacherProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionCover" ADD CONSTRAINT "SessionCover_assignedByUserId_fkey" FOREIGN KEY ("assignedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionCover" ADD CONSTRAINT "SessionCover_releasedByUserId_fkey" FOREIGN KEY ("releasedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
