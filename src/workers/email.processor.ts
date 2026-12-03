import { Job } from "bullmq";

import type { EmailJobData } from "../queues/email.shared.ts";
import { renderEmail, sendEmail, type MailTransport } from "../utils/mail.ts";
import { logger } from "../utils/logger.ts";

export async function processEmailJob(
  job: Job<EmailJobData>,
  transport?: MailTransport,
) {
  const log = logger.child({
    jobId: job.id,
    requestId: job.data.requestId,
    template: job.data.template,
    attempt: job.attemptsMade + 1,
  });
  const { subject, content } = renderEmail(job.data);
  await sendEmail(
    {
      email: job.data.to,
      subject,
      mailgenContent: content,
    },
    transport,
  );
  log.info("Email sent");
}
