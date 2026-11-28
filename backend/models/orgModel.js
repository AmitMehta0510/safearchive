const mongoose = require("mongoose");
const { Schema } = mongoose;

const OrganizationSchema = new Schema({
  name: { type: String, required: true, trim: true },
  // URL-safe unique identifier: github.com/acme -> safearchive.com/org/acme
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
  description: { type: String, default: "" },
  website: { type: String, default: "" },
  location: { type: String, default: "" },
  avatar: { type: String, default: "" },
  email: { type: String, default: "" },
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
  members: [
    {
      user: { type: Schema.Types.ObjectId, ref: "User", required: true },
      role: { type: String, enum: ["owner", "admin", "member"], default: "member" },
      addedAt: { type: Date, default: Date.now },
    },
  ],
  repositories: [
    { type: Schema.Types.ObjectId, ref: "Repository" },
  ],
  teams: [
    { type: Schema.Types.ObjectId, ref: "Team" },
  ],
  visibility: { type: String, enum: ["public", "private"], default: "public" },
}, { timestamps: true });

const Organization = mongoose.model("Organization", OrganizationSchema);
module.exports = Organization;
