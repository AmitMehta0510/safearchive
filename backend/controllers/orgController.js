const mongoose = require("mongoose");
const Organization = require("../models/orgModel");
const Team = require("../models/teamModel");
const Repository = require("../models/repoModel");
const User = require("../models/userModel");

// ── Create Organization ───────────────────────────────────────────────────────
const createOrg = async (req, res) => {
  const { name, slug, description = "", website = "", location = "", email = "" } = req.body;
  const ownerId = req.user;

  if (!name?.trim() || !slug?.trim()) {
    return res.status(400).json({ error: "Name and slug are required" });
  }
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");

  try {
    const org = new Organization({
      name: name.trim(), slug: cleanSlug, description, website, location, email,
      owner: ownerId,
      members: [{ user: ownerId, role: "owner" }],
    });
    await org.save();
    res.status(201).json({ message: "Organization created", org });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ error: "Slug already taken" });
    console.error("createOrg error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// ── Get Organization by slug ──────────────────────────────────────────────────
const getOrg = async (req, res) => {
  const { slug } = req.params;
  try {
    const org = await Organization.findOne({ slug })
      .populate("owner", "username avatar")
      .populate("members.user", "username avatar")
      .populate("repositories", "name description visibility starCount forkCount")
      .populate("teams", "name slug description privacy");
    if (!org) return res.status(404).json({ error: "Organization not found" });
    res.json(org);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// ── List all public Organizations ─────────────────────────────────────────────
const listOrgs = async (req, res) => {
  try {
    const orgs = await Organization.find({ visibility: "public" })
      .populate("owner", "username")
      .select("name slug description avatar members repositories createdAt")
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(orgs);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// ── Update Organization ───────────────────────────────────────────────────────
const updateOrg = async (req, res) => {
  const { slug } = req.params;
  const userId = req.user;
  const { name, description, website, location, email, visibility } = req.body;

  try {
    const org = await Organization.findOne({ slug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const member = org.members.find((m) => m.user.toString() === userId.toString());
    if (!member || !["owner", "admin"].includes(member.role)) {
      return res.status(403).json({ error: "Only org owners/admins can update" });
    }

    if (name) org.name = name.trim();
    if (description !== undefined) org.description = description;
    if (website !== undefined) org.website = website;
    if (location !== undefined) org.location = location;
    if (email !== undefined) org.email = email;
    if (visibility) org.visibility = visibility;

    await org.save();
    res.json({ message: "Organization updated", org });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// ── Delete Organization ───────────────────────────────────────────────────────
const deleteOrg = async (req, res) => {
  const { slug } = req.params;
  const userId = req.user;
  try {
    const org = await Organization.findOne({ slug });
    if (!org) return res.status(404).json({ error: "Organization not found" });
    if (org.owner.toString() !== userId.toString()) {
      return res.status(403).json({ error: "Only the owner can delete this organization" });
    }
    await Organization.findByIdAndDelete(org._id);
    await Team.deleteMany({ organization: org._id });
    res.json({ message: "Organization deleted" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// ── Add / Remove Member ───────────────────────────────────────────────────────
const addMember = async (req, res) => {
  const { slug } = req.params;
  const { username, role = "member" } = req.body;
  const requesterId = req.user;

  try {
    const org = await Organization.findOne({ slug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const requester = org.members.find((m) => m.user.toString() === requesterId.toString());
    if (!requester || !["owner", "admin"].includes(requester.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }

    const targetUser = await User.findOne({ username });
    if (!targetUser) return res.status(404).json({ error: "User not found" });

    const existing = org.members.find((m) => m.user.toString() === targetUser._id.toString());
    if (existing) return res.status(400).json({ error: "User is already a member" });

    org.members.push({ user: targetUser._id, role });
    await org.save();
    res.json({ message: "Member added", members: org.members });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

const removeMember = async (req, res) => {
  const { slug, userId: targetId } = req.params;
  const requesterId = req.user;

  try {
    const org = await Organization.findOne({ slug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const requester = org.members.find((m) => m.user.toString() === requesterId.toString());
    if (!requester || !["owner", "admin"].includes(requester.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    if (org.owner.toString() === targetId) {
      return res.status(400).json({ error: "Cannot remove the organization owner" });
    }

    org.members = org.members.filter((m) => m.user.toString() !== targetId);
    await org.save();
    res.json({ message: "Member removed" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// ── Add Repository to Org ─────────────────────────────────────────────────────
const addRepoToOrg = async (req, res) => {
  const { slug } = req.params;
  const { repoId } = req.body;
  const userId = req.user;

  try {
    const org = await Organization.findOne({ slug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const member = org.members.find((m) => m.user.toString() === userId.toString());
    if (!member || !["owner", "admin"].includes(member.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }

    const repo = await Repository.findById(repoId);
    if (!repo) return res.status(404).json({ error: "Repository not found" });

    if (!org.repositories.includes(repoId)) {
      org.repositories.push(repoId);
      await org.save();
    }
    res.json({ message: "Repository added to organization" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

// ── Teams ──────────────────────────────────────────────────────────────────────
const createTeam = async (req, res) => {
  const { slug: orgSlug } = req.params;
  const { name, description = "", privacy = "visible" } = req.body;
  const userId = req.user;

  if (!name?.trim()) return res.status(400).json({ error: "Team name is required" });

  try {
    const org = await Organization.findOne({ slug: orgSlug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const member = org.members.find((m) => m.user.toString() === userId.toString());
    if (!member || !["owner", "admin"].includes(member.role)) {
      return res.status(403).json({ error: "Only org owners/admins can create teams" });
    }

    const teamSlug = name.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const team = new Team({
      name: name.trim(), slug: teamSlug, description, privacy,
      organization: org._id,
      members: [{ user: userId, role: "maintainer" }],
    });
    await team.save();
    org.teams.push(team._id);
    await org.save();
    res.status(201).json({ message: "Team created", team });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ error: "Team slug already exists in this org" });
    res.status(500).json({ error: "Server error" });
  }
};

const getTeam = async (req, res) => {
  const { slug: orgSlug, teamSlug } = req.params;
  try {
    const org = await Organization.findOne({ slug: orgSlug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const team = await Team.findOne({ organization: org._id, slug: teamSlug })
      .populate("members.user", "username avatar")
      .populate("repositories.repo", "name description visibility");
    if (!team) return res.status(404).json({ error: "Team not found" });
    res.json(team);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

const addTeamMember = async (req, res) => {
  const { slug: orgSlug, teamSlug } = req.params;
  const { username } = req.body;
  const requesterId = req.user;

  try {
    const org = await Organization.findOne({ slug: orgSlug });
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const team = await Team.findOne({ organization: org._id, slug: teamSlug });
    if (!team) return res.status(404).json({ error: "Team not found" });

    const isMaintainer = team.members.some(
      (m) => m.user.toString() === requesterId.toString() && m.role === "maintainer"
    );
    const isOrgAdmin = org.members.some(
      (m) => m.user.toString() === requesterId.toString() && ["owner", "admin"].includes(m.role)
    );
    if (!isMaintainer && !isOrgAdmin) {
      return res.status(403).json({ error: "Only team maintainers or org admins can add members" });
    }

    const targetUser = await User.findOne({ username });
    if (!targetUser) return res.status(404).json({ error: "User not found" });

    const alreadyIn = team.members.some((m) => m.user.toString() === targetUser._id.toString());
    if (alreadyIn) return res.status(400).json({ error: "User already in team" });

    team.members.push({ user: targetUser._id, role: "member" });
    await team.save();
    res.json({ message: "Member added to team" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
};

module.exports = {
  createOrg, getOrg, listOrgs, updateOrg, deleteOrg,
  addMember, removeMember, addRepoToOrg,
  createTeam, getTeam, addTeamMember,
};
