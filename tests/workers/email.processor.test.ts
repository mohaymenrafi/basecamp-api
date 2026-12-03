import { describe, expect, it, vi } from "vitest";
import type { Job } from "bullmq";
import type { EmailJobData } from "../../src/queues/email.shared.ts";
import { processEmailJob } from "../../src/workers/email.processor.ts";

function fakeJob(data: EmailJobData): Job<EmailJobData> {
  return { id: "1", data, attemptsMade: 0 } as Job<EmailJobData>;
}

const verifyJob = fakeJob({
  template: "verifyEmail",
  to: "sam@test.com",
  vars: { username: "sam", url: "http://localhost/verify/abc" },
});

describe("processEmailJob", () => {
  it("renders the template and sends it through the transport", async () => {
    const transport = { sendMail: vi.fn(async (_mail: unknown) => ({})) };

    await processEmailJob(verifyJob, transport as any);

    expect(transport.sendMail).toHaveBeenCalledOnce();
    const mail = transport.sendMail.mock.calls[0]![0] as any;
    expect(mail.to).toBe("sam@test.com");
    expect(mail.subject).toBe("Verify your account");
    expect(mail.html).toContain("http://localhost/verify/abc");
  });

  it("uses the subject of the forgot-password template", async () => {
    const transport = { sendMail: vi.fn(async (_mail: unknown) => ({})) };

    await processEmailJob(
      fakeJob({
        template: "forgotPassword",
        to: "sam@test.com",
        vars: { username: "sam", url: "http://localhost/reset/xyz" },
      }),
      transport as any,
    );

    const mail = transport.sendMail.mock.calls[0]![0] as any;
    expect(mail.subject).toBe("Update your password");
  });

  // This throw is the whole retry system: BullMQ retries only failed jobs.
  it("throws when sending fails, so BullMQ retries the job", async () => {
    const transport = {
      sendMail: vi.fn(async () => {
        throw new Error("SMTP down");
      }),
    };

    await expect(processEmailJob(verifyJob, transport as any)).rejects.toThrow(
      "SMTP down",
    );
  });
});
