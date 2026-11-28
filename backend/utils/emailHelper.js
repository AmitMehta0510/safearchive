const nodemailer = require("nodemailer");

// ── Transporter (lazy-init so it doesn't throw on startup if SMTP not configured) ──
let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    return null; // Email not configured — silently skip
  }
  _transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_PORT === "465",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return _transporter;
}

// ── Email templates ────────────────────────────────────────────────────────────
const templates = {
  mention: ({ actor, entityTitle, link }) => ({
    subject: `You were mentioned by @${actor}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0d1117;color:#c9d1d9;padding:24px;border-radius:8px;">
        <h2 style="color:#58a6ff;">👋 You were mentioned on SafeArchive</h2>
        <p><strong>@${actor}</strong> mentioned you in <strong>${entityTitle}</strong>.</p>
        <a href="${link}" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#1f6feb;color:#fff;border-radius:6px;text-decoration:none;">View</a>
        <hr style="border-color:#30363d;margin-top:24px;"/>
        <p style="font-size:12px;color:#6e7681;">SafeArchive · <a href="${process.env.CLIENT_URL || "http://localhost:5173"}/profile" style="color:#58a6ff;">Manage notifications</a></p>
      </div>`,
  }),

  pr_review_request: ({ actor, repoName, prTitle, link }) => ({
    subject: `@${actor} requested your review on a pull request`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0d1117;color:#c9d1d9;padding:24px;border-radius:8px;">
        <h2 style="color:#58a6ff;">🔍 Pull Request Review Requested</h2>
        <p><strong>@${actor}</strong> requested your review on <strong>${repoName}</strong>.</p>
        <p style="color:#8b949e;">${prTitle}</p>
        <a href="${link}" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#1f6feb;color:#fff;border-radius:6px;text-decoration:none;">Review PR</a>
        <hr style="border-color:#30363d;margin-top:24px;"/>
        <p style="font-size:12px;color:#6e7681;">SafeArchive · <a href="${process.env.CLIENT_URL || "http://localhost:5173"}/profile" style="color:#58a6ff;">Manage notifications</a></p>
      </div>`,
  }),

  new_follower: ({ actor, link }) => ({
    subject: `@${actor} is now following you`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0d1117;color:#c9d1d9;padding:24px;border-radius:8px;">
        <h2 style="color:#58a6ff;">🎉 New Follower</h2>
        <p><strong>@${actor}</strong> started following you on SafeArchive.</p>
        <a href="${link}" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#1f6feb;color:#fff;border-radius:6px;text-decoration:none;">View Profile</a>
        <hr style="border-color:#30363d;margin-top:24px;"/>
        <p style="font-size:12px;color:#6e7681;">SafeArchive · <a href="${process.env.CLIENT_URL || "http://localhost:5173"}/profile" style="color:#58a6ff;">Manage notifications</a></p>
      </div>`,
  }),

  new_star: ({ actor, repoName, link }) => ({
    subject: `@${actor} starred your repository`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0d1117;color:#c9d1d9;padding:24px;border-radius:8px;">
        <h2 style="color:#f8c000;">⭐ New Star</h2>
        <p><strong>@${actor}</strong> starred your repository <strong>${repoName}</strong>.</p>
        <a href="${link}" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#1f6feb;color:#fff;border-radius:6px;text-decoration:none;">View Repository</a>
        <hr style="border-color:#30363d;margin-top:24px;"/>
        <p style="font-size:12px;color:#6e7681;">SafeArchive · <a href="${process.env.CLIENT_URL || "http://localhost:5173"}/profile" style="color:#58a6ff;">Manage notifications</a></p>
      </div>`,
  }),

  generic: ({ title, message, link }) => ({
    subject: title,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0d1117;color:#c9d1d9;padding:24px;border-radius:8px;">
        <h2 style="color:#58a6ff;">${title}</h2>
        <p>${message}</p>
        ${link ? `<a href="${link}" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#1f6feb;color:#fff;border-radius:6px;text-decoration:none;">View</a>` : ""}
        <hr style="border-color:#30363d;margin-top:24px;"/>
        <p style="font-size:12px;color:#6e7681;">SafeArchive · <a href="${process.env.CLIENT_URL || "http://localhost:5173"}/profile" style="color:#58a6ff;">Manage notifications</a></p>
      </div>`,
  }),
};

/**
 * Send a transactional email notification.
 * @param {Object} opts
 * @param {string} opts.to          - Recipient email
 * @param {string} opts.type        - Template key: mention | pr_review_request | new_follower | new_star | generic
 * @param {Object} opts.data        - Template-specific data
 */
async function sendEmail({ to, type = "generic", data = {} }) {
  const transport = getTransporter();
  if (!transport) return; // SMTP not configured — silent no-op

  const builder = templates[type] || templates.generic;
  const { subject, html } = builder(data);

  try {
    await transport.sendMail({
      from: `"SafeArchive" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error("[SafeArchive Email] Failed to send email:", err.message);
  }
}

module.exports = { sendEmail };
