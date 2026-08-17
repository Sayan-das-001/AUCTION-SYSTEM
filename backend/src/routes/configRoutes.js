import { Router } from "express";
import AuctionConfig from "../models/AuctionConfig.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

// GET /api/config -> anyone logged in can read current config (captains need it for UI limits)
router.get("/", requireAuth, async (req, res) => {
  const config = await AuctionConfig.findOne({ key: "main" });
  res.json(config || null);
});

// POST /api/config -> admin only, creates/updates the config.
// Locked once isLocked = true (i.e. once auction has started) to prevent
// changing team count / squad size / purse mid-auction, which would corrupt state.
router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { numberOfTeams, maxPlayersPerTeam, pursePerTeam, timerSeconds } = req.body;

    const existing = await AuctionConfig.findOne({ key: "main" });
    if (existing?.isLocked) {
      return res.status(400).json({
        error: "Config is locked because the auction has already started. Reset the auction to change it.",
      });
    }

    if (![6, 7, 8].includes(Number(numberOfTeams))) {
      return res.status(400).json({ error: "numberOfTeams must be 6, 7, or 8" });
    }
    if (![6, 7, 8].includes(Number(maxPlayersPerTeam))) {
      return res.status(400).json({ error: "maxPlayersPerTeam must be 6, 7, or 8" });
    }
    if (!pursePerTeam || pursePerTeam <= 0) {
      return res.status(400).json({ error: "pursePerTeam must be a positive number" });
    }

    const config = await AuctionConfig.findOneAndUpdate(
      { key: "main" },
      {
        numberOfTeams,
        maxPlayersPerTeam,
        pursePerTeam,
        timerSeconds: timerSeconds || 5,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json(config);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/config/lock -> called internally when auction starts; also exposed for admin manual lock
router.post("/lock", requireAuth, requireAdmin, async (req, res) => {
  const config = await AuctionConfig.findOneAndUpdate(
    { key: "main" },
    { isLocked: true },
    { new: true }
  );
  res.json(config);
});

export default router;
