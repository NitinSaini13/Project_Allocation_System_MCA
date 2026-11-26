
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host:process.env.EMAIL_HOST,
  port:Number(process.env.EMAIL_PORT),
  secure: false, // Gmail uses STARTTLS on port 587
  auth:{
    user:process.env.EMAIL_USER,
    pass:process.env.EMAIL_PASSWORD,
  },
});

// Verify Gmail SMTP connection
export const verifyEmailConnection = async () => {
  try {
    await transporter.verify();
    console.log("Email Service Connected Successfully!");
  } catch (error) {
    console.error("Email Service Connection Failed:", error.message);
    throw error;
  }
};

// Reusable email sending function
export const sendEmail=async({to,subject,html }) => {
  try {
    const info = await transporter.sendMail({
      from: `"ProjectHub" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });

    console.log("Email sent successfully:", info.messageId);

    return info;
  } catch (error) {
    console.error("Email sending failed:", error.message);
    throw error;
  }
};
