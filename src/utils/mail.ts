import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../env.ts";
import Mailgen from "mailgen";
import type { EmailJob } from "../queues/email.shared.ts";

export type MailTransport = Pick<Transporter, "sendMail">;

let defaultTransport: MailTransport | undefined;

function getTransport(): MailTransport {
  defaultTransport ??= nodemailer.createTransport({
    host: env.MAILTRAP_SMTP_HOST,
    port: env.MAILTRAP_SMTP_PORT,
    auth: {
      user: env.MAILTRAP_SMTP_USER,
      pass: env.MAILTRAP_SMTP_PASS,
    },
  });

  return defaultTransport;
}

export function renderEmail(job: EmailJob) {
  switch (job.template) {
    case "verifyEmail":
      return {
        subject: "Verify your account",
        content: emailVerificationMailgenContent(
          job.vars.username,
          job.vars.url,
        ),
      };
    case "forgotPassword":
      return {
        subject: "Update your password",
        content: forgotPassMailgenContent(job.vars.username, job.vars.url),
      };
  }
}

const mailgenGenerator = new Mailgen({
  theme: "default",
  product: {
    name: "Project Basecamp",
    link: "https://www.projectbasecamp.com",
  },
});

const sendEmail = async (
  options: {
    email: string;
    subject: string;
    mailgenContent: Mailgen.Content;
  },
  transporter: MailTransport = getTransport(),
) => {
  // we await so that if the server is down, it rejects

  const { email, subject, mailgenContent } = options;
  await transporter.sendMail({
    from: "support@basecamp-proj.com",
    to: email,
    subject,
    text: mailgenGenerator.generatePlaintext(mailgenContent),
    html: mailgenGenerator.generate(mailgenContent),
  });
};

const emailVerificationMailgenContent = (
  username: string,
  verificationUrl: string,
) => {
  return {
    body: {
      name: username,
      intro: "Welcome to our App! we're excited to have you onboard.",
      action: {
        instructions:
          "To verify your email please click on the following button",
        button: {
          color: "#22bc66",
          text: "Verify your email",
          link: verificationUrl,
        },
      },
      outro: "Need help, or have questions? Just reply to this email.",
    },
  };
};

const forgotPassMailgenContent = (
  username: string,
  passwordResetURL: string,
) => {
  return {
    body: {
      name: username,
      intro: "We got a request to reset the password of your account",
      action: {
        instructions:
          "To reset your password click on the following button or link",
        button: {
          color: "#22bc66",
          text: "Reset your password",
          link: passwordResetURL,
        },
      },
      outro: "Need help, or have questions? Just reply to this email.",
    },
  };
};

export { sendEmail, emailVerificationMailgenContent, forgotPassMailgenContent };

// first i Have choosen a mail provider , mailtrap.
// then nodemailer to send the email as SMTP
// now the problem is, it is blocking the response to get back, db result is awaiting for the email to send.
// we use a background job, bullmq where we run the jobs(retry for failed jobs) with the queue saved in redis.
