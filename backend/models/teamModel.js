const mongoose = require("mongoose");
const { Schema } = mongoose;

const TeamSchema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, trim: true, lowercase: true },
  description: { type: String, default: "" },
  organization: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
  members: [
    {
      user: { type: Schema.Types.ObjectId, ref: "User", required: true },
      role: { type: String, enum: ["member", "maintainer"], default: "member" },
      addedAt: { type: Date, default: Date.now },
    },
  ],
  repositories: [
    {
      repo: { type: Schema.Types.ObjectId, ref: "Repository" },
      permission: { type: String, enum: ["read", "write", "admin"], default: "read" },
    },
  ],
  privacy: { type: String, enum: ["visible", "secret"], default: "visible" },
}, { timestamps: true });

TeamSchema.index({ organization: 1, slug: 1 }, { unique: true });

const Team = mongoose.model("Team", TeamSchema);
module.exports = Team;
