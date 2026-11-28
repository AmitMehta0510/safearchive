const express = require("express");
const { googleLogin, googleCallback } = require("../controllers/oauthController");

const oauthRouter = express.Router();

// Redirect to Google consent screen
oauthRouter.get("/auth/google", googleLogin);

// Google OAuth callback
oauthRouter.get("/auth/google/callback", googleCallback);

module.exports = oauthRouter;
