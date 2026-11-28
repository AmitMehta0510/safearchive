const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const {
  createOrg, getOrg, listOrgs, updateOrg, deleteOrg,
  addMember, removeMember, addRepoToOrg,
  createTeam, getTeam, addTeamMember,
} = require("../controllers/orgController");

const orgRouter = express.Router();

// ── Organizations ─────────────────────────────────────────────────────────────
orgRouter.get("/orgs", listOrgs);
orgRouter.get("/orgs/:slug", getOrg);
orgRouter.post("/orgs", authMiddleware, createOrg);
orgRouter.put("/orgs/:slug", authMiddleware, updateOrg);
orgRouter.delete("/orgs/:slug", authMiddleware, deleteOrg);

// ── Org Members ───────────────────────────────────────────────────────────────
orgRouter.post("/orgs/:slug/members", authMiddleware, addMember);
orgRouter.delete("/orgs/:slug/members/:userId", authMiddleware, removeMember);

// ── Org Repositories ──────────────────────────────────────────────────────────
orgRouter.post("/orgs/:slug/repos", authMiddleware, addRepoToOrg);

// ── Teams ─────────────────────────────────────────────────────────────────────
orgRouter.post("/orgs/:slug/teams", authMiddleware, createTeam);
orgRouter.get("/orgs/:slug/teams/:teamSlug", getTeam);
orgRouter.post("/orgs/:slug/teams/:teamSlug/members", authMiddleware, addTeamMember);

module.exports = orgRouter;
