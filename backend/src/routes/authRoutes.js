import { Router } from "express";
import bcrypt from "bcryptjs";
import Admin from "../models/Admin.js";
import Team from "../models/Team.js";
import { signToken } from "../middleware/auth.js";

const router = Router();

// POST /api/auth/admin/login
router.post("/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "username and password are required" });
    }
    const admin = await Admin.findOne({ username: username.toLowerCase() });
    if (!admin) return res.status(401).json({ error: "Invalid credentials" });

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = signToken({ role: "admin", id: admin._id, username: admin.username });
    res.json({ token, role: "admin", username: admin.username });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/captain/login
router.post("/captain/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "username and password are required" });
    }
    const team = await Team.findOne({ username: username.toLowerCase() });
    if (!team) return res.status(401).json({ error: "Invalid credentials" });

    const ok = await bcrypt.compare(password, team.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = signToken({
      role: "captain",
      id: team._id,
      teamId: team._id,
      username: team.username,
      teamName: team.teamName,
    });
    res.json({ token, role: "captain", team: team.toSafeJSON() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
