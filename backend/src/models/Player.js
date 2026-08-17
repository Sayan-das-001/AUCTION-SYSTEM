import mongoose from "mongoose";

const playerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    mobile: { type: String, trim: true },
    year: { type: String, enum: ["1st", "2nd", "3rd", "4th"], required: true },
    position: {
      type: String,
      enum: ["GOAL KEEPER", "DEFENDER", "MIDFIELDER", "FORWARD"],
      required: true,
    },
    photoUrl: { type: String }, // path/URL to uploaded photo
    basePrice: { type: Number, required: true, min: 0 }, // admin sets manually for every player
    status: {
      type: String,
      enum: ["unsold", "in_auction", "sold", "skipped"],
      default: "unsold",
    },
    soldTo: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    soldPrice: { type: Number, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("Player", playerSchema);
