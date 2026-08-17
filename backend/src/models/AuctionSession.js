import mongoose from "mongoose";

/**
 * Singleton live-state document (upsert against { key: "main" }).
 * The server is the single source of truth for timerEndsAt so that no
 * client can manipulate the countdown - the server's own setTimeout is
 * what actually finalizes a sale, this document just mirrors state out
 * to clients via Socket.io.
 */
const bidEntrySchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
    teamName: String,
    amount: Number,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const auctionSessionSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    status: {
      type: String,
      enum: ["idle", "live", "sold_pause", "paused", "finished"],
      default: "idle",
    },
    currentPlayer: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
    currentHighestBid: { type: Number, default: 0 },
    currentHighestBidder: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    timerEndsAt: { type: Date, default: null },
    bidHistory: [bidEntrySchema], // history for the CURRENT player only, cleared on next
  },
  { timestamps: true }
);

export default mongoose.model("AuctionSession", auctionSessionSchema);
