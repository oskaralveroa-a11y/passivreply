import { Queue, type Job } from "bullmq";
import { getRedisConnection, type DmQueueJob } from "@/lib/queue/client";

let deadLetter: Queue | null = null;

export function getDeadLetterQueue(): Queue {
  if (!deadLetter) {
    deadLetter = new Queue("dm-dead-letter", {
      connection: getRedisConnection(),
      defaultJobOptions: {
        removeOnComplete: false,
        removeOnFail: false,
      },
    });
  }
  return deadLetter;
}

/**
 * Final failures land here for a person to inspect. The payload is the job
 * data (ids only, no tokens). Automatic retry stops once BullMQ has used
 * its attempts.
 */
export async function enqueueDeadLetter(job: Job<DmQueueJob>, error: Error): Promise<void> {
  await getDeadLetterQueue().add(
    "dead-letter",
    {
      sourceQueue: "dm-processing",
      jobId: job.id ?? null,
      jobName: job.name,
      attemptsMade: job.attemptsMade,
      failedReason: error.message,
      data: job.data,
    },
    {
      jobId: job.id ? `dlq_${job.id}` : undefined,
    }
  );
}
