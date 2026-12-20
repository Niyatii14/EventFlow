-- AlterTable
ALTER TABLE "outbox_events" ADD COLUMN     "claim_expires_at" TIMESTAMP(3),
ADD COLUMN     "claimed_at" TIMESTAMP(3),
ADD COLUMN     "claimed_by" TEXT;

-- CreateIndex
CREATE INDEX "outbox_events_claim_expires_at_idx" ON "outbox_events"("claim_expires_at");
