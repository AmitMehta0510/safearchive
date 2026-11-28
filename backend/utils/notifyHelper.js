const Notification = require("../models/notificationModel");
const User = require("../models/userModel");
const { sendEmail } = require("./emailHelper");

// Map notification type → email template type
const TYPE_TO_EMAIL_TEMPLATE = {
  follow: "new_follower",
  star: "new_star",
  pr: "pr_review_request",
  issue: "generic",
  comment: "generic",
  collaborator: "generic",
};

/**
 * Creates and dispatches an in-app and real-time notification to a user.
 * Also sends a transactional email if the recipient has opted in.
 */
async function sendNotification(io, { recipient, sender, type, title, message = "", link = "" }) {
  if (!recipient) return null;
  // Don't notify user of their own action
  if (sender && recipient.toString() === sender.toString()) return null;

  try {
    const notification = new Notification({
      recipient,
      sender: sender || null,
      type,
      title,
      message,
      link,
      read: false,
    });

    await notification.save();

    if (io) {
      const populated = await Notification.findById(notification._id).populate(
        "sender",
        "username avatar"
      );
      // Emit to recipient user room
      io.to(recipient.toString()).emit("notification", populated);
    }

    // ── Transactional Email ──────────────────────────────────────────────────
    // Fire-and-forget: fetch recipient prefs and email if opted-in
    User.findById(recipient).select("email notifyByEmail username").then(async (user) => {
      if (!user || !user.notifyByEmail || !user.email) return;

      let senderUsername = "";
      if (sender) {
        const senderDoc = await User.findById(sender).select("username");
        senderUsername = senderDoc?.username || "someone";
      }

      const emailType = TYPE_TO_EMAIL_TEMPLATE[type] || "generic";
      const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
      const fullLink = link ? (link.startsWith("http") ? link : `${clientUrl}${link}`) : clientUrl;

      await sendEmail({
        to: user.email,
        type: emailType,
        data: {
          actor: senderUsername,
          title,
          message,
          link: fullLink,
          entityTitle: title,
          repoName: title,
          prTitle: message,
        },
      });
    }).catch((err) => console.error("[SafeArchive Email] Notification email error:", err.message));

    return notification;
  } catch (err) {
    console.error("Error creating notification:", err.message);
    return null;
  }
}

module.exports = {
  sendNotification,
};
