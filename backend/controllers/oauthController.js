const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const jwt = require("jsonwebtoken");
const User = require("../models/userModel");

// ── Passport Google Strategy (lazy — only register when credentials are set) ──
const OAUTH_ENABLED = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

if (OAUTH_ENABLED) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:3000/auth/google/callback",
      },
      async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error("No email from Google"), null);

        // Find by googleId first, then fall back to email
        let user = await User.findOne({ googleId: profile.id });
        if (!user) {
          user = await User.findOne({ email });
          if (user) {
            // Link existing local account to Google
            user.googleId = profile.id;
            user.provider = "google";
            if (!user.avatar && profile.photos?.[0]?.value) {
              user.avatar = profile.photos[0].value;
            }
            await user.save();
          } else {
            // Create new account from Google profile
            const baseUsername = (profile.displayName || email.split("@")[0])
              .toLowerCase()
              .replace(/[^a-z0-9_-]/g, "");
            let username = baseUsername;
            let counter = 1;
            while (await User.findOne({ username })) {
              username = `${baseUsername}${counter++}`;
            }
            user = await User.create({
              username,
              email,
              provider: "google",
              googleId: profile.id,
              avatar: profile.photos?.[0]?.value || "",
            });
          }
        }
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
  );  // end passport.use
} // end if (OAUTH_ENABLED)

// Minimal session serialization (we don't use sessions for auth — just for OAuth flow)
passport.serializeUser((user, done) => done(null, user ? user._id.toString() : null));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// ── Helper: issue tokens after Google login ────────────────────────────────────
function issueTokens(user) {
  const accessToken = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
    expiresIn: "15m",
  });
  const refreshToken = jwt.sign({ userId: user._id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: "7d",
  });
  return { accessToken, refreshToken };
}

// ── Controllers ───────────────────────────────────────────────────────────────

/** GET /auth/google  — redirect to Google (disabled if not configured) */
const googleLogin = OAUTH_ENABLED
  ? passport.authenticate("google", { scope: ["profile", "email"], session: true })
  : (req, res) => res.status(503).json({ error: "Google OAuth is not configured on this server." });

/** GET /auth/google/callback  — handle Google callback */
const googleCallback = OAUTH_ENABLED
  ? [
      passport.authenticate("google", {
        failureRedirect: `${process.env.CLIENT_URL || "http://localhost:5173"}/login?error=oauth_failed`,
        session: true,
      }),
      async (req, res) => {
        const user = req.user;
        const { accessToken, refreshToken } = issueTokens(user);

        // Set 7-day httpOnly refresh cookie
        res.cookie("refreshToken", refreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        // Redirect to frontend with access token + user info in query params
        const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
        const params = new URLSearchParams({
          access_token: accessToken,
          userId: user._id.toString(),
          username: user.username,
        });
        res.redirect(`${clientUrl}/oauth-callback?${params.toString()}`);
      },
    ]
  : (req, res) => res.status(503).json({ error: "Google OAuth is not configured on this server." });

module.exports = { googleLogin, googleCallback };
