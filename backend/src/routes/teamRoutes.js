import { Router } from "express";
import bcrypt from "bcryptjs";
import Team from "../models/Team.js";
import AuctionConfig from "../models/AuctionConfig.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

// GET /api/teams -> list all teams (with squads populated), any logged-in user
router.get("/", requireAuth, async (req, res) => {
  const teams = await Team.find().populate("squad.player").select("-passwordHash");
  res.json(teams);
});

// GET /api/teams/me -> captain's own team detail
router.get("/me", requireAuth, async (req, res) => {
  if (req.user.role !== "captain") return res.status(403).json({ error: "Captains only" });
  const team = await Team.findById(req.user.teamId).populate("squad.player").select("-passwordHash");
  res.json(team);
});

// POST /api/teams -> admin creates a captain account for a team.
// Enforces numberOfTeams from AuctionConfig so you can't accidentally add a 9th team
// when config says 8.
router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { teamName, captainName, username, password } = req.body;
    if (!teamName || !captainName || !username || !password) {
      return res.status(400).json({ error: "teamName, captainName, username, password are required" });
    }

    const config = await AuctionConfig.findOne({ key: "main" });
    if (!config) {
      return res.status(400).json({ error: "Set AuctionConfig (number of teams, purse, squad size) first" });
    }

    const existingCount = await Team.countDocuments();
    if (existingCount >= config.numberOfTeams) {
      return res.status(400).json({
        error: `Config allows only ${config.numberOfTeams} teams. Delete a team or increase numberOfTeams first.`,
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const team = await Team.create({
      teamName,
      captainName,
      username: username.toLowerCase(),
      passwordHash,
      pursesRemaining: config.pursePerTeam,
      pursesTotal: config.pursePerTeam,
      squad: [],
    });

    res.status(201).json(team.toSafeJSON());
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "Team name or username already exists" });
    }
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/teams/:id -> admin only, only allowed before auction starts (config not locked)
router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  const config = await AuctionConfig.findOne({ key: "main" });
  if (config?.isLocked) {
    return res.status(400).json({ error: "Cannot delete teams after the auction has started" });
  }
  await Team.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
