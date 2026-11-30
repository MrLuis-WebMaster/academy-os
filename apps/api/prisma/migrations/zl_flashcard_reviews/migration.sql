CREATE TABLE "FlashcardReview" (
 "assetId" TEXT NOT NULL REFERENCES "LearningAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "cardIndex" INTEGER NOT NULL CHECK ("cardIndex" BETWEEN 0 AND 29),
 "stage" INTEGER NOT NULL CHECK ("stage" BETWEEN 0 AND 6),
 "dueAt" TIMESTAMP(3) NOT NULL,
 "reviewedAt" TIMESTAMP(3) NOT NULL,
 "revision" INTEGER NOT NULL CHECK ("revision">0),
 "lastRequestId" TEXT NOT NULL,
 "lastRating" TEXT NOT NULL CHECK ("lastRating" IN ('known','review')),
 PRIMARY KEY ("assetId","userId","cardIndex")
);
CREATE INDEX "FlashcardReview_userId_dueAt_idx" ON "FlashcardReview"("userId","dueAt");
