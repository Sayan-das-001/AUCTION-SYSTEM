import jwt from "jsonwebtoken";

export function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "12h" });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }
  const token = header.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { role: 'admin' | 'captain', id, teamId?, username }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

export function requireCaptain(req, res, next) {
  if (req.user?.role !== "captain") {
    return res.status(403).json({ error: "Captain access required" });
  }
  next();
}

// Verifies a JWT from a raw token string, used inside Socket.io handshake
export function verifySocketToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}
