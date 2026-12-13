ALTER TABLE "Automation" ADD COLUMN "lastPublicReplyText" TEXT;
ALTER TABLE "DmLog" ADD COLUMN "publicReplyText" TEXT;

CREATE TABLE "PublicReplyClaim" (
    "commentId" TEXT NOT NULL,
    "automationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PublicReplyClaim_pkey" PRIMARY KEY ("commentId")
);
