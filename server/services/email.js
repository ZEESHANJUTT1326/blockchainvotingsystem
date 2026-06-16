import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

// Create transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // Gmail App Password
  },
});

/**
 * Send voter credentials email
 */
export async function sendVoterCredentials(email, fullName, password) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn("Email credentials not configured. Skipping email send.");
    return null;
  }

  const loginUrl = process.env.FRONTEND_URL
    ? `${process.env.FRONTEND_URL}/voter/login`
    : "http://localhost:5173/voter/login";

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Voter Credentials</title>
    </head>
    <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #1a1a2e; margin: 0; padding: 20px;">
      <div style="max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #16213e 0%, #1a1a2e 100%); border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);">

        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0f3460 0%, #16213e 100%); padding: 30px; text-align: center; border-bottom: 2px solid #e94560;">
          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">Blockchain Voting System</h1>
          <p style="color: #94a3b8; margin: 10px 0 0 0; font-size: 14px;">Secure • Transparent • Decentralized</p>
        </div>

        <!-- Content -->
        <div style="padding: 40px 30px;">
          <h2 style="color: #ffffff; margin: 0 0 20px 0; font-size: 22px;">Welcome, ${fullName || "Voter"}!</h2>

          <p style="color: #cbd5e1; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0;">
            You have been registered as a voter for an upcoming election on our Polygon-based blockchain voting system. Your vote will be securely recorded on the Polygon Amoy testnet, ensuring transparency and immutability.
          </p>

          <!-- Credentials Box -->
          <div style="background: linear-gradient(135deg, #0f3460 0%, #16213e 100%); border: 1px solid #e94560; border-radius: 8px; padding: 25px; margin: 25px 0;">
            <h3 style="color: #e94560; margin: 0 0 15px 0; font-size: 18px;">Your Login Credentials</h3>

            <table style="width: 100%; color: #ffffff; font-size: 15px;">
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Email:</td>
                <td style="padding: 8px 0; font-family: monospace; color: #22d3ee;">${email}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #94a3b8;">Password:</td>
                <td style="padding: 8px 0; font-family: monospace; color: #22d3ee; font-weight: bold;">${password}</td>
              </tr>
            </table>
          </div>

          <!-- Important Notice -->
          <div style="background: #7c3aed20; border-left: 4px solid #7c3aed; padding: 15px; margin: 25px 0; border-radius: 0 8px 8px 0;">
            <p style="color: #c4b5fd; margin: 0; font-size: 14px;">
              <strong>Important:</strong> You will be required to change your password upon first login. Please keep your credentials secure and do not share them with anyone.
            </p>
          </div>

          <!-- Setup MetaMask -->
          <div style="background: #1e3a5f20; border-radius: 8px; padding: 20px; margin: 25px 0;">
            <h4 style="color: #22d3ee; margin: 0 0 10px 0; font-size: 16px;">Before Voting</h4>
            <p style="color: #94a3b8; margin: 0; font-size: 14px; line-height: 1.6;">
              To cast your vote, you'll need:
            </p>
            <ul style="color: #cbd5e1; margin: 10px 0 0 0; padding-left: 20px; font-size: 14px;">
              <li style="margin-bottom: 5px;">MetaMask browser extension installed</li>
              <li style="margin-bottom: 5px;">Wallet connected to Polygon Amoy testnet</li>
              <li>Some test MATIC (free from faucet)</li>
            </ul>
          </div>

          <!-- CTA Button -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="${loginUrl}" style="display: inline-block; background: linear-gradient(135deg, #e94560 0%, #c73e54 100%); color: #ffffff; text-decoration: none; padding: 15px 40px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 15px rgba(233, 69, 96, 0.3);">
              Login to Vote
            </a>
          </div>

          <!-- Network Info -->
          <div style="text-align: center; padding-top: 20px; border-top: 1px solid #2d3748;">
            <p style="color: #64748b; font-size: 12px; margin: 10px 0;">
              This voting system runs on <strong style="color: #22d3ee;">Polygon Amoy Testnet</strong>
            </p>
            <p style="color: #64748b; font-size: 11px; margin: 5px 0;">
              Get free test MATIC: <a href="https://faucet.polygon.technology/" style="color: #22d3ee; text-decoration: none;">Polygon Faucet</a>
            </p>
          </div>
        </div>

        <!-- Footer -->
        <div style="background: #0f172a; padding: 20px; text-align: center; border-top: 1px solid #2d3748;">
          <p style="color: #64748b; font-size: 12px; margin: 0;">
            This is an automated message. Please do not reply to this email.
          </p>
          <p style="color: #475569; font-size: 11px; margin: 10px 0 0 0;">
            © 2024 Blockchain Voting System - Final Year Project
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `
Welcome to Blockchain Voting System
====================================

Hello ${fullName || "Voter"},

You have been registered as a voter for an upcoming election on our Polygon-based blockchain voting system.

Your Login Credentials:
- Email: ${email}
- Password: ${password}

Important: You will be required to change your password upon first login.

Before voting, you'll need:
1. MetaMask browser extension installed
2. Wallet connected to Polygon Amoy testnet
3. Some test MATIC (free from faucet)

Login here: ${loginUrl}
Get test MATIC: https://faucet.polygon.technology/

This voting system runs on Polygon Amoy Testnet.
Your vote will be securely recorded on the blockchain.

© 2024 Blockchain Voting System
  `;

  try {
    const info = await transporter.sendMail({
      from: `"Blockchain Voting System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Your Voting Credentials - Blockchain Voting System",
      text,
      html,
    });

    console.log(`Email sent to ${email}: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error("Failed to send email:", error);
    throw error;
  }
}

/**
 * Send password reset email
 */
export async function sendPasswordReset(email, fullName, newPassword) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn("Email credentials not configured. Skipping email send.");
    return null;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Password Reset</title>
    </head>
    <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #1a1a2e; margin: 0; padding: 20px;">
      <div style="max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #16213e 0%, #1a1a2e 100%); border-radius: 12px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 30px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Password Reset</h1>
        </div>

        <div style="padding: 40px 30px;">
          <h2 style="color: #ffffff; margin: 0 0 20px 0;">Hello, ${fullName || "Voter"}</h2>

          <p style="color: #cbd5e1; font-size: 16px; line-height: 1.6;">
            Your password has been reset by an administrator. Here are your new credentials:
          </p>

          <div style="background: #0f3460; border: 1px solid #f59e0b; border-radius: 8px; padding: 25px; margin: 25px 0;">
            <p style="color: #94a3b8; margin: 0; font-size: 14px;">Email: <span style="color: #22d3ee;">${email}</span></p>
            <p style="color: #94a3b8; margin: 10px 0 0 0; font-size: 14px;">New Password: <span style="color: #fbbf24; font-weight: bold;">${newPassword}</span></p>
          </div>

          <p style="color: #fbbf24; font-size: 14px; background: #fef3c720; padding: 15px; border-radius: 8px;">
            <strong>Security Notice:</strong> You will be required to change this password when you login.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `
Password Reset - Blockchain Voting System
==========================================

Hello ${fullName || "Voter"},

Your password has been reset by an administrator.

Your new credentials:
- Email: ${email}
- New Password: ${newPassword}

You will be required to change this password when you login.
  `;

  await transporter.sendMail({
    from: `"Blockchain Voting System" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Password Reset - Blockchain Voting System",
    text,
    html,
  });
}

/**
 * Send election notification
 */
export async function sendElectionNotification(email, fullName, electionTitle, startDate, endDate) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn("Email credentials not configured. Skipping email send.");
    return null;
  }

  const formatDate = (date) => new Date(date).toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Election Notification</title>
    </head>
    <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #1a1a2e; margin: 0; padding: 20px;">
      <div style="max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #16213e 0%, #1a1a2e 100%); border-radius: 12px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px;">New Election Available</h1>
        </div>

        <div style="padding: 40px 30px;">
          <h2 style="color: #ffffff; margin: 0 0 20px 0;">${electionTitle}</h2>

          <p style="color: #cbd5e1; font-size: 16px; line-height: 1.6;">
            A new election is now available for voting. Please make sure your voice is heard!
          </p>

          <div style="background: #0f3460; border-radius: 8px; padding: 25px; margin: 25px 0;">
            <p style="color: #94a3b8; margin: 0; font-size: 14px;">
              Start: <span style="color: #34d399;">${startDate ? formatDate(startDate) : "Immediately"}</span>
            </p>
            ${endDate ? `<p style="color: #94a3b8; margin: 10px 0 0 0; font-size: 14px;">End: <span style="color: #f87171;">${formatDate(endDate)}</span></p>` : ""}
          </div>

          <p style="color: #22d3ee; font-size: 14px; text-align: center;">
            Login to your account to cast your vote.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: `"Blockchain Voting System" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: `New Election: ${electionTitle} - Blockchain Voting System`,
    text: `New Election: ${electionTitle}\n\nStart: ${startDate ? formatDate(startDate) : "Immediately"}\n${endDate ? `End: ${formatDate(endDate)}` : ""}\n\nLogin to cast your vote.`,
    html,
  });
}

export default {
  sendVoterCredentials,
  sendPasswordReset,
  sendElectionNotification,
};
