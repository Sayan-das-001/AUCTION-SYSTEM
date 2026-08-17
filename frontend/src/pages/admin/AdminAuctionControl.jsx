import { useEffect, useState } from "react";
import { getSocket } from "../../utils/socket";
import { api } from "../../utils/api";

export default function AdminAuctionControl() {
  const [state, setState] = useState(null);
  const [unsoldPlayers, setUnsoldPlayers] = useState([]);
  const [selectedPlayer, setSelectedPlayer] = useState("");
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on("auction:state", (s) => setState(s));
    socket.on("auction:error", (e) => alert(e.error));

    loadUnsold();
    return () => {
      socket.off("auction:state");
      socket.off("auction:error");
    };
  }, []);

  async function loadUnsold() {
    const res = await api.get("/players?status=unsold");
    setUnsoldPlayers(res.data);
  }

  useEffect(() => {
    if (!state?.session?.timerEndsAt) {
      setCountdown(null);
      return;
    }
    const interval = setInterval(() => {
      const diff = Math.max(0, Math.ceil((new Date(state.session.timerEndsAt) - Date.now()) / 1000));
      setCountdown(diff);
    }, 200);
    return () => clearInterval(interval);
  }, [state?.session?.timerEndsAt]);

  function putPlayer() {
    if (!selectedPlayer) return;
    getSocket()?.emit("admin:putPlayer", { playerId: selectedPlayer });
  }

  function skip() {
    getSocket()?.emit("admin:skip");
    loadUnsold();
  }

  function forceSell() {
    getSocket()?.emit("admin:forceSell");
    loadUnsold();
  }

  function pause() {
    getSocket()?.emit("admin:pause");
  }

  function resume() {
    getSocket()?.emit("admin:resume");
  }

  function clearStage() {
    getSocket()?.emit("admin:clearStage");
    loadUnsold();
  }

  function endAuction() {
    if (!confirm("End the auction? Captains will no longer be able to bid. You can still view Results.")) return;
    getSocket()?.emit("admin:endAuction");
  }

  function reopenAuction() {
    getSocket()?.emit("admin:reopenAuction");
    loadUnsold();
  }

  const session = state?.session;
  const config = state?.config;

  return (
    <div className="bg-auction-panel rounded-xl p-5">
      <h2 className="text-lg font-semibold mb-4">Live Auction Control</h2>

      {!config && (
        <p className="text-amber-400 text-sm mb-4">Set up Auction Config first (Config tab).</p>
      )}

      {session?.status === "finished" && (
        <div className="bg-red-900/40 border border-red-700 rounded-xl p-4 mb-4 flex justify-between items-center">
          <p className="font-medium">Auction has ended. Captains can no longer bid — check the Results tab for final squads.</p>
          <button onClick={reopenAuction} className="px-4 py-2 rounded-lg bg-slate-700 text-sm whitespace-nowrap">
            Reopen (undo)
          </button>
        </div>
      )}

      {(!session || session.status === "idle") && config && (
        <div className="flex gap-3 mb-6">
          <select
            className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            value={selectedPlayer}
            onChange={(e) => setSelectedPlayer(e.target.value)}
            onFocus={loadUnsold}
          >
            <option value="">Select a player to put up for bid...</option>
            {unsoldPlayers.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} — {p.position} ({p.year} Yr) — base {p.basePrice}
              </option>
            ))}
          </select>
          <button onClick={putPlayer} className="px-5 py-2 rounded-lg bg-auction-accent text-slate-900 font-semibold">
            Start Bidding
          </button>
        </div>
      )}

      {session?.currentPlayer && (
        <div className="bg-slate-800 rounded-xl p-5 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold">{session.currentPlayer.name}</p>
              <p className="text-slate-400 text-sm">
                {session.currentPlayer.position} • {session.currentPlayer.year} Yr • Base {session.currentPlayer.basePrice}
              </p>
            </div>
            {countdown !== null && session.status === "live" && (
              <div className="text-4xl font-bold text-auction-accent tabular-nums">{countdown}s</div>
            )}
          </div>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-auction-accent">{session.currentHighestBid}</span>
            <span className="text-slate-400 text-sm">
              {session.currentHighestBidder
                ? `highest bidder: ${state.teams.find((t) => t._id === session.currentHighestBidder)?.teamName || "..."}`
                : "no bids yet"}
            </span>
          </div>

          <div className="mt-3 text-xs text-slate-400 max-h-24 overflow-y-auto">
            {session.bidHistory?.slice().reverse().map((b, i) => (
              <div key={i}>{b.teamName}: {b.amount}</div>
            ))}
          </div>

          <div className="mt-4 flex gap-2 flex-wrap">
            {session.status === "live" && (
              <button onClick={pause} className="px-4 py-2 rounded-lg bg-slate-700">Pause</button>
            )}
            {session.status === "paused" && (
              <button onClick={resume} className="px-4 py-2 rounded-lg bg-slate-700">Resume</button>
            )}
            <button onClick={forceSell} className="px-4 py-2 rounded-lg bg-green-700">Force Sell Now</button>
            <button onClick={skip} className="px-4 py-2 rounded-lg bg-red-800">Skip (Unsold)</button>
          </div>
        </div>
      )}

      {session?.status === "sold_pause" && (
        <div className="bg-green-900/40 border border-green-700 rounded-xl p-4 mb-4 flex justify-between items-center">
          <p>
            {session.currentHighestBidder
              ? "Player SOLD. Ready for next player."
              : "Player went UNSOLD. Ready for next player."}
          </p>
          <button onClick={clearStage} className="px-4 py-2 rounded-lg bg-auction-accent text-slate-900 font-semibold">
            Next Player
          </button>
        </div>
      )}

      <div className="flex justify-between items-center mt-4">
        <p className="text-xs text-slate-500">Unsold remaining: {state?.remainingUnsold ?? "..."}</p>
        {session?.status !== "finished" && (
          <button onClick={endAuction} className="px-4 py-2 rounded-lg bg-red-800 text-sm font-semibold">
            End Auction
          </button>
        )}
      </div>
    </div>
  );
}