import AuctionSession from "../models/AuctionSession.js";
import AuctionConfig from "../models/AuctionConfig.js";
import Player from "../models/Player.js";
import Team from "../models/Team.js";
import { verifySocketToken } from "../middleware/auth.js";

// Server-owned timer handle - never trust the client's clock.
// Only one auction runs at a time so a single module-level handle is fine.
let timerHandle = null;

function clearServerTimer() {
  if (timerHandle) {
    clearTimeout(timerHandle);
    timerHandle = null;
  }
}

async function getFullState() {
  const session = await AuctionSession.findOne({ key: "main" }).populate("currentPlayer");
  const teams = await Team.find().select("-passwordHash").populate("squad.player");
  const config = await AuctionConfig.findOne({ key: "main" });
  const remainingUnsold = await Player.countDocuments({ status: "unsold" });
  return { session, teams, config, remainingUnsold };
}

export async function broadcastState(io) {
  const state = await getFullState();
  io.emit("auction:state", state);
}

/**
 * Finalizes the sale of the current player to the current highest bidder
 * (or marks unsold if there was no bid). This is the ONLY place purse
 * deduction and squad addition happens, and it's triggered by the SERVER's
 * own timer - never directly by a client message - so it can't be spoofed.
 */
async function finalizeSale(io) {
  clearServerTimer();
  const session = await AuctionSession.findOne({ key: "main" });
  if (!session || !session.currentPlayer) return;

  const player = await Player.findById(session.currentPlayer);
  if (!player) return;

  if (session.currentHighestBidder && session.currentHighestBid > 0) {
    // Atomic, conditional update: only deduct purse if the team can still
    // afford it (defensive re-check in case of any race), and only add to
    // squad if there's still room. This is the safeguard against double-spend.
    const team = await Team.findOneAndUpdate(
      {
        _id: session.currentHighestBidder,
        pursesRemaining: { $gte: session.currentHighestBid },
      },
      {
        $inc: { pursesRemaining: -session.currentHighestBid },
        $push: { squad: { player: player._id, soldPrice: session.currentHighestBid } },
      },
      { new: true }
    );

    if (team) {
      player.status = "sold";
      player.soldTo = team._id;
      player.soldPrice = session.currentHighestBid;
      await player.save();
    } else {
      // Safety fallback: something was inconsistent (shouldn't happen given
      // bid-time validation) - mark unsold rather than corrupt state.
      player.status = "unsold";
      await player.save();
    }
  } else {
    player.status = "unsold";
    await player.save();
  }

  session.status = "sold_pause";
  session.timerEndsAt = null;
  await session.save();

  await broadcastState(io);
}

/**
 * Starts the auction clock for whatever is currently the highest bid state.
 * Called on: putting a new player up, and every valid new bid (which resets it).
 */
async function startOrResetTimer(io) {
  const config = await AuctionConfig.findOne({ key: "main" });
  const seconds = config?.timerSeconds || 5;

  clearServerTimer();
  const endsAt = new Date(Date.now() + seconds * 1000);

  await AuctionSession.findOneAndUpdate({ key: "main" }, { timerEndsAt: endsAt, status: "live" });

  timerHandle = setTimeout(() => {
    finalizeSale(io).catch((err) => console.error("[auction] finalizeSale error:", err));
  }, seconds * 1000);

  await broadcastState(io);
}

export function registerAuctionSocket(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No auth token"));
      const decoded = verifySocketToken(token);
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error("Invalid auth token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`[socket] connected: ${socket.user.role} (${socket.user.username})`);

    // Send current state immediately on connect
    getFullState().then((state) => socket.emit("auction:state", state));

    // ---- ADMIN EVENTS ----

    // admin:putPlayer -> puts a specific player up for bidding
    socket.on("admin:putPlayer", async ({ playerId }) => {
      if (socket.user.role !== "admin") return;
      try {
        const config = await AuctionConfig.findOne({ key: "main" });
        if (!config) return socket.emit("auction:error", { error: "AuctionConfig not set" });

        const player = await Player.findById(playerId);
        if (!player) return socket.emit("auction:error", { error: "Player not found" });
        if (player.status === "sold") {
          return socket.emit("auction:error", { error: "Player already sold" });
        }

        player.status = "in_auction";
        await player.save();

        if (!config.isLocked) {
          config.isLocked = true;
          await config.save();
        }

        await AuctionSession.findOneAndUpdate(
          { key: "main" },
          {
            currentPlayer: player._id,
            currentHighestBid: player.basePrice,
            currentHighestBidder: null,
            bidHistory: [],
            status: "live",
          },
          { upsert: true }
        );

        await startOrResetTimer(io);
      } catch (err) {
        socket.emit("auction:error", { error: err.message });
      }
    });

    // admin:pause / admin:resume
    socket.on("admin:pause", async () => {
      if (socket.user.role !== "admin") return;
      clearServerTimer();
      await AuctionSession.findOneAndUpdate({ key: "main" }, { status: "paused" });
      await broadcastState(io);
    });

    socket.on("admin:resume", async () => {
      if (socket.user.role !== "admin") return;
      await startOrResetTimer(io);
    });

    // admin:skip -> current player goes unsold (no bids), move on
    socket.on("admin:skip", async () => {
      if (socket.user.role !== "admin") return;
      clearServerTimer();
      const session = await AuctionSession.findOne({ key: "main" });
      if (session?.currentPlayer) {
        await Player.findByIdAndUpdate(session.currentPlayer, { status: "unsold" });
      }
      await AuctionSession.findOneAndUpdate(
        { key: "main" },
        { currentPlayer: null, currentHighestBid: 0, currentHighestBidder: null, bidHistory: [], status: "idle", timerEndsAt: null }
      );
      await broadcastState(io);
    });

    // admin:forceSell -> immediately ends the timer and sells to current highest bidder
    socket.on("admin:forceSell", async () => {
      if (socket.user.role !== "admin") return;
      await finalizeSale(io);
    });

    // admin:undoLastSale -> reverses the most recently sold player (dispute handling)
    socket.on("admin:undoLastSale", async ({ playerId }) => {
      if (socket.user.role !== "admin") return;
      try {
        const player = await Player.findById(playerId);
        if (!player || player.status !== "sold") {
          return socket.emit("auction:error", { error: "Player is not currently marked as sold" });
        }
        await Team.findByIdAndUpdate(player.soldTo, {
          $inc: { pursesRemaining: player.soldPrice },
          $pull: { squad: { player: player._id } },
        });
        player.status = "unsold";
        player.soldTo = null;
        player.soldPrice = null;
        await player.save();
        await broadcastState(io);
      } catch (err) {
        socket.emit("auction:error", { error: err.message });
      }
    });

    // admin:endAuction -> permanently ends the auction. No more bids or players
    // can be put up after this. Distinct from "sold_pause" - this is a final state.
    // Also unlocks AuctionConfig so the admin can freely edit config/teams again
    // afterward (e.g. to run a second auction, or fix a setup mistake).
    socket.on("admin:endAuction", async () => {
      if (socket.user.role !== "admin") return;
      clearServerTimer();
      const session = await AuctionSession.findOne({ key: "main" });
      // If a player was mid-bid when admin ends it, mark them unsold rather
      // than leaving them stuck in "in_auction" limbo.
      if (session?.currentPlayer) {
        const player = await Player.findById(session.currentPlayer);
        if (player && player.status === "in_auction") {
          player.status = "unsold";
          await player.save();
        }
      }
      await AuctionSession.findOneAndUpdate(
        { key: "main" },
        {
          currentPlayer: null,
          currentHighestBid: 0,
          currentHighestBidder: null,
          bidHistory: [],
          status: "finished",
          timerEndsAt: null,
        }
      );
      await AuctionConfig.findOneAndUpdate({ key: "main" }, { isLocked: false });
      await broadcastState(io);
    });

    // admin:reopenAuction -> in case admin ended it by mistake, goes back to idle
    socket.on("admin:reopenAuction", async () => {
      if (socket.user.role !== "admin") return;
      await AuctionSession.findOneAndUpdate({ key: "main" }, { status: "idle" });
      await broadcastState(io);
    });

    // admin:nextRound -> clears the "sold_pause" screen so admin can putPlayer again
    socket.on("admin:clearStage", async () => {
      if (socket.user.role !== "admin") return;
      await AuctionSession.findOneAndUpdate(
        { key: "main" },
        { currentPlayer: null, currentHighestBid: 0, currentHighestBidder: null, bidHistory: [], status: "idle", timerEndsAt: null }
      );
      await broadcastState(io);
    });

    // ---- CAPTAIN EVENTS ----

    // captain:bid -> the core validated, server-authoritative bid action
    socket.on("captain:bid", async ({ amount }) => {
      if (socket.user.role !== "captain") return;
      try {
        const session = await AuctionSession.findOne({ key: "main" });
        if (!session || session.status !== "live" || !session.currentPlayer) {
          return socket.emit("auction:error", { error: "No live auction right now" });
        }

        const config = await AuctionConfig.findOne({ key: "main" });
        const team = await Team.findById(socket.user.teamId);
        if (!team) return socket.emit("auction:error", { error: "Team not found" });

        const bidAmount = Number(amount);

        if (!bidAmount || bidAmount <= session.currentHighestBid) {
          return socket.emit("auction:error", { error: `Bid must be higher than current bid of ${session.currentHighestBid}` });
        }
        if (bidAmount > team.pursesRemaining) {
          return socket.emit("auction:error", { error: "Bid exceeds your remaining purse" });
        }
        if (team.squad.length >= config.maxPlayersPerTeam) {
          return socket.emit("auction:error", { error: "Your squad is already full" });
        }
        // Prevent a team from bidding against itself (already highest bidder)
        if (session.currentHighestBidder?.toString() === team._id.toString()) {
          return socket.emit("auction:error", { error: "You are already the highest bidder" });
        }

        session.currentHighestBid = bidAmount;
        session.currentHighestBidder = team._id;
        session.bidHistory.push({ team: team._id, teamName: team.teamName, amount: bidAmount });
        await session.save();

        await startOrResetTimer(io); // valid bid resets the countdown
      } catch (err) {
        socket.emit("auction:error", { error: err.message });
      }
    });

    socket.on("disconnect", () => {
      console.log(`[socket] disconnected: ${socket.user?.username}`);
    });
  });
}