import mongoose from "mongoose";

/**
 * Singleton-style config document. There should only ever be ONE of these
 * (we always upsert against { key: "main" }). This is what makes the whole
 * app versatile: number of teams, squad size, and purse are all set here
 * by the admin before the auction starts, and every other piece of logic
 * (validation, UI limits) reads from this instead of hardcoding numbers.
 */
const auctionConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    numberOfTeams: { type: Number, required: true, enum: [6, 7, 8] },
    maxPlayersPerTeam: { type: Number, required: true, enum: [6, 7, 8] },
    pursePerTeam: { type: Number, required: true, min: 1 },
    timerSeconds: { type: Number, default: 5, min: 3, max: 60 },
    isLocked: { type: Boolean, default: false }, // locked once auction starts
  },
  { timestamps: true }
);

export default mongoose.model("AuctionConfig", auctionConfigSchema);
