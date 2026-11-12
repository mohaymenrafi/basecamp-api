import Mailgen, { type Content } from "mailgen";
import nodemailer from "nodemailer";
import { env } from "../env.ts";
import { getLogger } from "./request-context.ts";

type SendEmailOptions = {
  email: string;
  subject: string;
  mailgenContent: Mailgen.Content;
};

const sendEmail = async (options: SendEmailOptions) => {
  const mailGenerator = new Mailgen({
    theme: "default",
    product: {
      name: "Basecamp",
      link: "https://basecamp-tut.com",
    },
  });
  const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent);
  const emailHTML = mailGenerator.generate(options.mailgenContent);

  const transporter = nodemailer.createTransport({
    host: env.MAILTRAP_SMTP_HOST,
    port: env.MAILTRAP_SMTP_PORT,
    auth: {
      user: env.MAILTRAP_SMTP_USER,
      pass: env.MAILTRAP_SMTP_PASS,
    },
  });

  const mail = {
    from: "mail.support@basecamp.com",
    to: options.email,
    subject: options.subject,
    text: emailTextual,
    html: emailHTML,
  };

  try {
    await transporter.sendMail(mail);
  } catch (error) {
    getLogger().error(
      { err: error, subject: options.subject },
      "Email send failed. Check the MAILTRAP_* settings in .env",
    );
  }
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

export { emailVerificationMailgenContent, forgotPassMailgenContent, sendEmail };
