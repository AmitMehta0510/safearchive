const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/userModel");
const Repository = require("../models/repoModel");
const Issue = require("../models/issueModel");
const { sendNotification } = require("../utils/notifyHelper");

const getJwtSecret = () => process.env.JWT_SECRET_KEY || "safearchive_jwt_secret";
const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || "safearchive_refresh_secret";

// ── Helper: parse pagination params ──────────────────────────────────────────
function getPagination(query) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

// ── Signup ────────────────────────────────────────────────────────────────────
const signup = async (req, res) => {
  const { username, email, password } = req.body;

  try {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      const field = existingUser.email === email ? "email" : "username";
      return res.status(400).json({ message: `An account with this ${field} already exists` });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({ username, email, password: hashedPassword });
    const savedUser = await newUser.save();

    const accessToken = jwt.sign({ id: savedUser._id }, getJwtSecret(), { expiresIn: "15m" });
    const refreshToken = jwt.sign({ id: savedUser._id }, getRefreshSecret(), { expiresIn: "7d" });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      message: "User registered successfully!",
      token: accessToken,
      userId: savedUser._id,
      username: savedUser.username,
      email: savedUser.email,
    });
  } catch (err) {
    console.error("Error during signup:", err.message);
    if (err.code === 11000) {
      return res.status(400).json({ message: "Username or email already in use" });
    }
    res.status(500).json({ message: "Server error during signup" });
  }
};

// ── Login ─────────────────────────────────────────────────────────────────────
const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid Credentials!" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid Credentials!" });
    }

    const accessToken = jwt.sign({ id: user._id }, getJwtSecret(), { expiresIn: "15m" });
    const refreshToken = jwt.sign({ id: user._id }, getRefreshSecret(), { expiresIn: "7d" });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.json({
      token: accessToken,
      userId: user._id,
      username: user.username,
      email: user.email,
    });
  } catch (err) {
    console.error("Error during login:", err.message);
    res.status(500).json({ message: "Server error during login" });
  }
};

// ── Logout ────────────────────────────────────────────────────────────────────
const logout = (req, res) => {
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });
  res.status(200).json({ message: "Logged out successfully" });
};

// ── Refresh Token ─────────────────────────────────────────────────────────────
const refreshToken = (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) {
    return res.status(401).json({ message: "No refresh token provided." });
  }

  try {
    const decoded = jwt.verify(token, getRefreshSecret());
    const newAccessToken = jwt.sign({ id: decoded.id }, getJwtSecret(), { expiresIn: "15m" });
    res.json({ token: newAccessToken });
  } catch (err) {
    console.error("Refresh token verification failed:", err.message);
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });
    res.status(401).json({ message: "Refresh token expired or invalid. Please log in again." });
  }
};

// ── Get All Users (paginated) ─────────────────────────────────────────────────
const getAllUsers = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  try {
    const [users, total] = await Promise.all([
      User.find({}, "-password")
        .populate("repositories")
        .populate("followedUsers", "username")
        .sort({ _id: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments({}),
    ]);

    res.json({
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (err) {
    console.error("Error fetching all users:", err.message);
    res.status(500).json({ message: "Server error fetching users" });
  }
};

// ── Search Users ──────────────────────────────────────────────────────────────
const searchUsers = async (req, res) => {
  const { q = "" } = req.query;
  const { page, limit, skip } = getPagination(req.query);

  if (!q.trim()) {
    return res.status(400).json({ error: "Search query (q) is required" });
  }

  try {
    const searchRegex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const filter = {
      $or: [{ username: searchRegex }, { email: searchRegex }],
    };

    const [users, total] = await Promise.all([
      User.find(filter, "-password")
        .select("username email repositories")
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({
      query: q,
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (err) {
    console.error("Error searching users:", err.message);
    res.status(500).json({ message: "Server error searching users" });
  }
};

// ── Get User Profile ──────────────────────────────────────────────────────────
const getUserProfile = async (req, res) => {
  const { id } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const user = await User.findById(id, "-password")
      .populate("repositories")
      .populate({ path: "starRepos", populate: { path: "owner", select: "username" } })
      .populate("followedUsers", "username");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const followersCount = await User.countDocuments({ followedUsers: id });
    res.json({
      ...user.toObject(),
      followersCount,
    });
  } catch (err) {
    console.error("Error fetching user profile:", err.message);
    res.status(500).json({ message: "Server error fetching user profile" });
  }
};

// ── Update Profile ────────────────────────────────────────────────────────────
const updateUserProfile = async (req, res) => {
  const { id } = req.params;
  const { email, password, bio, company, location, website, avatar, pinnedRepos } = req.body;

  try {
    const updateFields = {};
    if (email) updateFields.email = email;
    if (bio !== undefined) updateFields.bio = bio;
    if (company !== undefined) updateFields.company = company;
    if (location !== undefined) updateFields.location = location;
    if (website !== undefined) updateFields.website = website;
    if (avatar !== undefined) updateFields.avatar = avatar;
    if (pinnedRepos !== undefined) updateFields.pinnedRepos = pinnedRepos;
    if (password) {
      const salt = await bcrypt.genSalt(10);
      updateFields.password = await bcrypt.hash(password, salt);
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true, select: "-password" }
    ).populate("pinnedRepos").populate("repositories");

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(updatedUser);
  } catch (err) {
    console.error("Error updating user profile:", err.message);
    res.status(500).json({ message: "Server error updating profile" });
  }
};

// ── Delete Profile ────────────────────────────────────────────────────────────
const deleteUserProfile = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await User.findByIdAndDelete(id);
    if (!result) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("Error deleting user profile:", err.message);
    res.status(500).json({ message: "Server error deleting profile" });
  }
};

// ── Toggle Star / Unstar ──────────────────────────────────────────────────────
const toggleStarRepo = async (req, res) => {
  const userId = req.user;
  const { repoId } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(repoId)) {
      return res.status(400).json({ error: "Invalid repository ID" });
    }

    const user = await User.findById(userId);
    const repo = await Repository.findById(repoId);
    if (!user || !repo) {
      return res.status(404).json({ error: "User or Repository not found" });
    }

    const isStarred = user.starRepos.some((rId) => rId.toString() === repoId.toString());

    if (isStarred) {
      user.starRepos = user.starRepos.filter((rId) => rId.toString() !== repoId.toString());
    } else {
      user.starRepos.push(repoId);
    }

    await user.save();

    const io = req.app.get("io");
    if (io) {
      io.emit("activity", {
        type: isStarred ? "repo_unstarred" : "repo_starred",
        user: user.username,
        repoName: repo.name,
        timestamp: new Date().toISOString(),
      });
      if (!isStarred && repo.owner) {
        sendNotification(io, {
          recipient: repo.owner,
          sender: userId,
          type: "star",
          title: "New Repository Star",
          message: `${user.username} starred your repository ${repo.name}`,
          link: `/repo/${repoId}`,
        });
      }
    }

    const starCount = await User.countDocuments({ starRepos: repoId });
    // Keep denormalized starCount on the repo document in sync
    await Repository.findByIdAndUpdate(repoId, { starCount });
    res.json({ message: isStarred ? "Repository unstarred" : "Repository starred", isStarred: !isStarred, starCount });
  } catch (err) {
    console.error("Error toggling star:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// ── Toggle Follow / Unfollow ──────────────────────────────────────────────────
const toggleFollowUser = async (req, res) => {
  const currentUserId = req.user;
  const { targetId } = req.params;

  try {
    if (currentUserId.toString() === targetId.toString()) {
      return res.status(400).json({ error: "You cannot follow yourself" });
    }

    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetId);
    if (!currentUser || !targetUser) {
      return res.status(404).json({ error: "User not found" });
    }

    const isFollowing = currentUser.followedUsers.some((fId) => fId.toString() === targetId.toString());

    if (isFollowing) {
      currentUser.followedUsers = currentUser.followedUsers.filter((fId) => fId.toString() !== targetId.toString());
    } else {
      currentUser.followedUsers.push(targetId);
    }

    await currentUser.save();

    const io = req.app.get("io");
    if (io) {
      io.emit("activity", {
        type: isFollowing ? "user_unfollowed" : "user_followed",
        user: currentUser.username,
        targetUser: targetUser.username,
        timestamp: new Date().toISOString(),
      });
      if (!isFollowing) {
        sendNotification(io, {
          recipient: targetId,
          sender: currentUserId,
          type: "follow",
          title: "New Follower",
          message: `${currentUser.username} started following you`,
          link: `/userProfile/${currentUserId}`,
        });
      }
    }

    const followersCount = await User.countDocuments({ followedUsers: targetId });
    res.json({
      message: isFollowing ? "Unfollowed user" : "Followed user",
      isFollowing: !isFollowing,
      followersCount,
      followingCount: currentUser.followedUsers.length,
    });
  } catch (err) {
    console.error("Error toggling follow:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// ── Real Contribution Heatmap ─────────────────────────────────────────────────
// Activity weights: commit = 2pts, issue = 1pt, repo created = 3pts
const getUserContributions = async (req, res) => {
  const { id } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Fetch all repos owned by user (with commits)
    const userRepos = await Repository.find({ owner: id }).select("commits _id createdAt");

    // Fetch all issues created by repos owned by user
    const repoIds = userRepos.map((r) => r._id);
    const userIssues = await Issue.find({ repository: { $in: repoIds } }).select("_id");

    // Build activity map over 365 days using pure UTC dates
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0]; // YYYY-MM-DD
    const [todayY, todayM, todayD] = todayStr.split("-").map(Number);
    const todayUTC = new Date(Date.UTC(todayY, todayM - 1, todayD));

    const dayOfWeek = todayUTC.getUTCDay(); // 0 is Sunday
    const thisSundayUTC = new Date(Date.UTC(todayY, todayM - 1, todayD - dayOfWeek));
    const startDateUTC = new Date(Date.UTC(thisSundayUTC.getUTCFullYear(), thisSundayUTC.getUTCMonth(), thisSundayUTC.getUTCDate() - 52 * 7));
    const startStr = startDateUTC.toISOString().split("T")[0];

    const activityMap = {};
    let totalContributions = 0;

    const toDateKey = (d) => new Date(d).toISOString().split("T")[0];

    // Count repo creations
    userRepos.forEach((repo) => {
      const dateKey = toDateKey(repo._id.getTimestamp());
      if (dateKey >= startStr && dateKey <= todayStr) {
        activityMap[dateKey] = (activityMap[dateKey] || 0) + 3;
        totalContributions += 3;
      }

      // Count commits per day
      (repo.commits || []).forEach((commit) => {
        const commitDate = toDateKey(commit.date);
        if (commitDate >= startStr && commitDate <= todayStr) {
          activityMap[commitDate] = (activityMap[commitDate] || 0) + 2;
          totalContributions += 2;
        }
      });
    });

    // Count issues
    userIssues.forEach((issue) => {
      const dateKey = toDateKey(issue._id.getTimestamp());
      if (dateKey >= startStr && dateKey <= todayStr) {
        activityMap[dateKey] = (activityMap[dateKey] || 0) + 1;
        totalContributions += 1;
      }
    });

    // Build continuous day array through todayUTC inclusive
    const data = [];
    const cur = new Date(startDateUTC);
    while (cur <= todayUTC) {
      const dateStr = cur.toISOString().split("T")[0];
      data.push({ date: dateStr, count: activityMap[dateStr] || 0 });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    // Calculate current streak
    let currentStreak = 0;
    for (let i = data.length - 1; i >= 0; i--) {
      if (data[i].count > 0) currentStreak++;
      else break;
    }

    res.json({
      data,
      totalContributions,
      currentStreak,
      repoCount: userRepos.length,
      commitCount: userRepos.reduce((acc, r) => acc + (r.commits?.length || 0), 0),
      issueCount: userIssues.length,
      startDate: startStr,
      endDate: todayStr,
    });
  } catch (err) {
    console.error("Error generating contributions:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};


// ── Toggle Pin Repository on Profile ──────────────────────────────────────────
const togglePinRepo = async (req, res) => {
  const userId = req.user;
  const { repoId } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(repoId)) {
      return res.status(400).json({ error: "Invalid repository ID" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!user.pinnedRepos) user.pinnedRepos = [];
    const isPinned = user.pinnedRepos.some((r) => r.toString() === repoId.toString());

    if (isPinned) {
      user.pinnedRepos = user.pinnedRepos.filter((r) => r.toString() !== repoId.toString());
    } else {
      if (user.pinnedRepos.length >= 6) {
        return res.status(400).json({ error: "You can pin up to 6 repositories." });
      }
      user.pinnedRepos.push(repoId);
    }

    await user.save();

    const populated = await User.findById(userId).populate("pinnedRepos");
    res.json({
      message: isPinned ? "Repository unpinned" : "Repository pinned",
      isPinned: !isPinned,
      pinnedRepos: populated.pinnedRepos,
    });
  } catch (err) {
    console.error("Error toggling pinned repository:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

module.exports = {
  togglePinRepo,
  signup,
  login,
  logout,
  refreshToken,
  getAllUsers,
  searchUsers,
  getUserProfile,
  updateUserProfile,
  deleteUserProfile,
  toggleStarRepo,
  toggleFollowUser,
  getUserContributions,
};