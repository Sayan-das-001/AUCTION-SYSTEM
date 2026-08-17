import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import Player from "../models/Player.js";
import Team from "../models/Team.js";
import AuctionConfig from "../models/AuctionConfig.js";
import AuctionSession from "../models/AuctionSession.js";
import { broadcastState } from "../sockets/auctionSocket.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

// Photo upload storage
const uploadDir = path.resolve("uploads/players");
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Only image files allowed"));
    cb(null, true);
  },
});

// GET /api/players -> list all, filterable by status/position/year via query
router.get("/", requireAuth, async (req, res) => {
  const { status, position, year } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (position) filter.position = position;
  if (year) filter.year = year;
  const players = await Player.find(filter).populate("soldTo", "teamName").sort({ createdAt: 1 });
  res.json(players);
});

// POST /api/players -> admin adds a player (with optional photo file, or photoUrl string)
router.post("/", requireAuth, requireAdmin, upload.single("photo"), async (req, res) => {
  try {
    const { name, mobile, year, position, basePrice, photoUrl } = req.body;
    if (!name || !year || !position || basePrice === undefined) {
      return res.status(400).json({ error: "name, year, position, basePrice are required" });
    }

    const finalPhotoUrl = req.file ? `/uploads/players/${req.file.filename}` : photoUrl || null;

    const player = await Player.create({
      name,
      mobile,
      year,
      position,
      basePrice: Number(basePrice),
      photoUrl: finalPhotoUrl,
    });

    res.status(201).json(player);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/players/bulk -> admin bulk-imports players as JSON array (e.g. from Google Form CSV, pre-parsed on frontend)
router.post("/bulk", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { players } = req.body; // [{name, mobile, year, position, basePrice, photoUrl}]
    if (!Array.isArray(players) || players.length === 0) {
      return res.status(400).json({ error: "players must be a non-empty array" });
    }
    const created = await Player.insertMany(players);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/players/:id -> admin edits player details (only if not sold)
router.patch("/:id", requireAuth, requireAdmin, async (req, res) => {
  const player = await Player.findById(req.params.id);
  if (!player) return res.status(404).json({ error: "Player not found" });
  if (player.status === "sold") {
    return res.status(400).json({ error: "Cannot edit a player that has already been sold" });
  }
  const { name, mobile, year, position, basePrice, photoUrl } = req.body;
  if (name !== undefined) player.name = name;
  if (mobile !== undefined) player.mobile = mobile;
  if (year !== undefined) player.year = year;
  if (position !== undefined) player.position = position;
  if (basePrice !== undefined) player.basePrice = Number(basePrice);
  if (photoUrl !== undefined) player.photoUrl = photoUrl;
  await player.save();
  res.json(player);
});

// DELETE /api/players/:id -> admin can remove ANY player, at any time.
// - If the player was already sold: refund the purse and pull them from the
//   team's squad before deleting, so purse/squad stay accurate.
// - If the player is currently live mid-auction: clear the live auction
//   session so nothing is left pointing at a deleted player, and broadcast
//   the change immediately so captains'/display screens update live.
router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: "Player not found" });

    if (player.status === "sold" && player.soldTo) {
      await Team.findByIdAndUpdate(player.soldTo, {
        $inc: { pursesRemaining: player.soldPrice },
        $pull: { squad: { player: player._id } },
      });
    }

    const session = await AuctionSession.findOne({ key: "main" });
    if (session?.currentPlayer?.toString() === player._id.toString()) {
      await AuctionSession.findOneAndUpdate(
        { key: "main" },
        {
          currentPlayer: null,
          currentHighestBid: 0,
          currentHighestBidder: null,
          bidHistory: [],
          status: "idle",
          timerEndsAt: null,
        }
      );
    }

    await player.deleteOne();

    const io = req.app.get("io");
    if (io) await broadcastState(io);

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;