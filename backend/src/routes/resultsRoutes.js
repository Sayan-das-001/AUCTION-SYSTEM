import { Router } from "express";
import Team from "../models/Team.js";
import Player from "../models/Player.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/results -> full breakdown, any logged-in user can view (good for public results page too)
router.get("/", requireAuth, async (req, res) => {
  const teams = await Team.find().select("-passwordHash").populate("squad.player");
  const unsoldPlayers = await Player.find({ status: "unsold" });
  res.json({ teams, unsoldPlayers });
});

// GET /api/results/csv -> admin can download a CSV of final results
router.get("/csv", requireAuth, async (req, res) => {
  const teams = await Team.find().populate("squad.player");
  let csv = "Team,Captain,Player,Position,Year,SoldPrice\n";
  for (const team of teams) {
    for (const entry of team.squad) {
      const p = entry.player;
      if (!p) continue;
      csv += `${team.teamName},${team.captainName},${p.name},${p.position},${p.year},${entry.soldPrice}\n`;
    }
  }
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=auction_results.csv");
  res.send(csv);
});

export default router;
