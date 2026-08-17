import { useEffect, useState } from "react";
import { getSocket } from "../utils/socket";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function CaptainDashboard() {
  const [state, setState] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [customAmount, setCustomAmount] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on("auction:state", (s) => setState(s));
    socket.on("auction:error", (e) => {
      setErrorMsg(e.error);
      setTimeout(() => setErrorMsg(""), 3000);
    });

    return () => {
      socket.off("auction:state");
      socket.off("auction:error");
    };
  }, []);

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

  const session = state?.session;
  const myTeam = state?.teams?.find((t) => t._id === user?._id || t.username === user?.username);
  const isLive = session?.status === "live" && session?.currentPlayer;
  const isHighestBidder = session?.currentHighestBidder === myTeam?._id;
  const squadFull = myTeam && state?.config && myTeam.squad.length >= state.config.maxPlayersPerTeam;

  function quickBid(increment) {
    if (!session) return;
    const amount = session.currentHighestBid + increment;
    placeBid(amount);
  }

  function placeBid(amount) {
    const n = Number(amount);
    if (!n || n <= session.currentHighestBid) {
      setErrorMsg("Enter an amount higher than the current bid");
      return;
    }
    getSocket()?.emit("captain:bid", { amount: n });
  }

  return (
    <div className="min-h-screen px-4 py-5 max-w-md mx-auto">
      <div className="flex justify-between items-center mb-4">
        <div>
          <p className="text-xs text-slate-400">{myTeam?.teamName || "..."}</p>
          <p className="text-lg font-bold text-auction-accent">
            Purse: {myTeam?.pursesRemaining ?? "..."} / {myTeam?.pursesTotal ?? "..."}
          </p>
        </div>
        <button onClick={() => { logout(); navigate("/login"); }} className="text-sm text-slate-400">
          Log out
        </button>
      </div>

      <p className="text-xs text-slate-400 mb-4">
        Squad: {myTeam?.squad?.length ?? 0} / {state?.config?.maxPlayersPerTeam ?? "?"}
      </p>

      {session?.status === "finished" ? (
        <div className="bg-red-900/30 border border-red-700 rounded-xl p-8 text-center">
          <p className="text-lg font-semibold text-red-300">Auction has ended</p>
          <p className="text-sm text-slate-400 mt-1">Check your squad below.</p>
        </div>
      ) : (
        !isLive && (
          <div className="bg-auction-panel rounded-xl p-8 text-center text-slate-400">
            Waiting for the next player to go up for auction...
          </div>
        )
      )}

      {isLive && (
        <div className="bg-auction-panel rounded-xl p-5">
          {session.currentPlayer.photoUrl && (
            <img
              src={`${import.meta.env.VITE_API_BASE || "http://localhost:5000"}${session.currentPlayer.photoUrl}`}
              className="w-full aspect-square object-cover rounded-xl mb-4"
            />
          )}
          <p className="text-2xl font-bold text-center">{session.currentPlayer.name}</p>
          <p className="text-center text-slate-400 text-sm mb-4">
            {session.currentPlayer.position} • {session.currentPlayer.year} Yr • Base {session.currentPlayer.basePrice}
          </p>

          <div className="text-center mb-2">
            <p className="text-4xl font-bold text-auction-accent tabular-nums">{countdown ?? "--"}s</p>
          </div>

          <div className="text-center mb-5">
            <p className="text-3xl font-bold">{session.currentHighestBid}</p>
            <p className={`text-sm ${isHighestBidder ? "text-green-400 font-semibold" : "text-slate-400"}`}>
              {isHighestBidder ? "You are the highest bidder!" : session.currentHighestBidder ? "Someone else is leading" : "No bids yet"}
            </p>
          </div>

          {errorMsg && <p className="text-red-400 text-sm text-center mb-3">{errorMsg}</p>}

          {squadFull && <p className="text-amber-400 text-sm text-center mb-3">Your squad is full — you can't bid.</p>}
          {isHighestBidder && <p className="text-slate-400 text-sm text-center mb-3">You can't bid against yourself.</p>}

          {!squadFull && !isHighestBidder && (
            <>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[1, 5, 10].map((inc) => (
                  <button
                    key={inc}
                    onClick={() => quickBid(inc)}
                    className="py-4 rounded-xl bg-auction-accent text-slate-900 font-bold text-lg"
                  >
                    +{inc}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder={`> ${session.currentHighestBid}`}
                  className="flex-1 px-3 py-3 rounded-lg bg-slate-800 border border-slate-700"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                />
                <button
                  onClick={() => { placeBid(customAmount); setCustomAmount(""); }}
                  className="px-5 py-3 rounded-lg bg-slate-700 font-semibold"
                >
                  Bid
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {myTeam?.squad?.length > 0 && (
        <div className="mt-5 bg-auction-panel rounded-xl p-4">
          <p className="text-sm font-semibold mb-2">My Squad</p>
          <div className="space-y-1 text-sm text-slate-300">
            {myTeam.squad.map((s, i) => (
              <div key={i} className="flex justify-between">
                <span>{s.player?.name}</span>
                <span className="text-slate-400">{s.soldPrice} pt</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}