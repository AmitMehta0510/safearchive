const Repository = require("../models/repoModel");
const User = require("../models/userModel");
const Issue = require("../models/issueModel");

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getPagination(query) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit) || 10));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

// ── GET /search?q=&type=repositories|code|users|issues ───────────────────────
const globalSearch = async (req, res) => {
  const { q = "", type = "repositories" } = req.query;
  const { page, limit, skip } = getPagination(req.query);

  if (!q.trim()) {
    return res.status(400).json({ error: "Search query (q) is required" });
  }

  const regex = new RegExp(escapeRegex(q.trim()), "i");

  try {
    if (type === "repositories") {
      const filter = {
        visibility: "public",
        $or: [{ name: regex }, { description: regex }],
      };
      const [results, total] = await Promise.all([
        Repository.find(filter)
          .populate("owner", "username avatar")
          .select("name description visibility owner forkCount starCount isFork createdAt updatedAt")
          .sort({ starCount: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Repository.countDocuments(filter),
      ]);
      return res.json({ type, q, results, total, page, limit });
    }

    if (type === "code") {
      // Search file paths and content inside public repos
      const filter = {
        visibility: "public",
        $or: [
          { "files.path": regex },
          { "files.content": regex },
        ],
      };
      const repos = await Repository.find(filter)
        .populate("owner", "username")
        .select("name owner files")
        .skip(skip)
        .limit(limit);

      const total = await Repository.countDocuments(filter);

      // Extract matching file snippets
      const results = [];
      for (const repo of repos) {
        const matchingFiles = (repo.files || []).filter(
          (f) => regex.test(f.path) || regex.test(f.content || "")
        );
        for (const file of matchingFiles.slice(0, 3)) {
          // Extract up to 3 context lines around match
          const lines = (file.content || "").split("\n");
          const matchLineIdx = lines.findIndex((l) => regex.test(l));
          const start = Math.max(0, matchLineIdx - 2);
          const end = Math.min(lines.length, matchLineIdx + 3);
          const snippet = lines.slice(start, end).join("\n");
          results.push({
            repo: { _id: repo._id, name: repo.name, owner: repo.owner },
            file: { path: file.path, branch: file.branch || "main" },
            snippet,
            matchLine: matchLineIdx + 1,
          });
        }
      }
      return res.json({ type, q, results, total, page, limit });
    }

    if (type === "users") {
      const filter = {
        $or: [{ username: regex }, { bio: regex }],
      };
      const [results, total] = await Promise.all([
        User.find(filter)
          .select("username bio avatar location company")
          .sort({ username: 1 })
          .skip(skip)
          .limit(limit),
        User.countDocuments(filter),
      ]);
      return res.json({ type, q, results, total, page, limit });
    }

    if (type === "issues") {
      const filter = {
        $or: [{ title: regex }, { description: regex }],
      };
      const [results, total] = await Promise.all([
        Issue.find(filter)
          .populate("repository", "name owner")
          .populate("author", "username avatar")
          .select("title description status author repository createdAt")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Issue.countDocuments(filter),
      ]);
      return res.json({ type, q, results, total, page, limit });
    }

    return res.status(400).json({ error: "Invalid type. Use: repositories, code, users, issues" });
  } catch (err) {
    console.error("Global search error:", err.message);
    res.status(500).json({ error: "Search failed" });
  }
};

module.exports = { globalSearch };
