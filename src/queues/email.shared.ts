export const EMAIL_QUEUE = "email";

export type EmailJob =
  | {
      template: "verifyEmail";
      to: string;
      vars: { username: string; url: string };
    }
  | {
      template: "forgotPassword";
      to: string;
      vars: { username: string; url: string };
    };

export type EmailJobData = EmailJob & { requestId?: string };
