import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    teamName: { type: String, required: true, trim: true, unique: true },
    captainName: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    pursesRemaining: { type: Number, required: true },
    pursesTotal: { type: Number, required: true },
    squad: [
      {
        player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
        soldPrice: Number,
      },
    ],
  },
  { timestamps: true }
);

teamSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

export default mongoose.model("Team", teamSchema);
