import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API_BASE } from "../utils/api";

// Public display connects with a lightweight read-only guest token issued
// by the backend... for simplicity in this scaffold, it reuses admin/captain
// session state passively by polling the health-open state endpoint isn't
// exposed unauthenticated by design (auction data shouldn't be fully public
// over plain HTTP). For the venue screen, log in once as a low-privilege
// "viewer" captain-like account, or extend backend with a public read-only
// socket namespace if you want zero-login big-screen display.
export default function PublicDisplay() {
  const [state, setState] = useState(null);
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("tpl_token");
    if (!token) return;
    const socket = io(API_BASE, { auth: { token } });
    socket.on("auction:state", (s) => setState(s));
    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    if (!state?.session?.timerEndsAt) return setCountdown(null);
    const interval = setInterval(() => {
      setCountdown(Math.max(0, Math.ceil((new Date(state.session.timerEndsAt) - Date.now()) / 1000)));
    }, 200);
    return () => clearInterval(interval);
  }, [state?.session?.timerEndsAt]);

  const session = state?.session;

  if (!localStorage.getItem("tpl_token")) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-6">
        <p className="text-slate-400">Log in on this device (any account) first, then open this page to use it as the big-screen display.</p>
      </div>
    );
  }

  if (session?.status === "finished") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-5xl font-bold text-red-400">Auction Ended</p>
      </div>
    );
  }

  if (!session?.currentPlayer) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-3xl text-slate-500">Waiting for next player...</p>
      </div>
    );
  }

  const leadingTeam = state.teams.find((t) => t._id === session.currentHighestBidder);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-6">
      {session.currentPlayer.photoUrl && (
        <img
          src={`${API_BASE}${session.currentPlayer.photoUrl}`}
          className="w-64 h-64 object-cover rounded-2xl shadow-2xl"
        />
      )}
      <h1 className="text-6xl font-extrabold">{session.currentPlayer.name}</h1>
      <p className="text-2xl text-slate-400">
        {session.currentPlayer.position} • {session.currentPlayer.year} Yr • Base {session.currentPlayer.basePrice}
      </p>

      <p className="text-8xl font-black text-auction-accent tabular-nums">{countdown ?? "--"}</p>

      <div className="text-center">
        <p className="text-6xl font-bold">{session.currentHighestBid}</p>
        <p className="text-2xl text-slate-300 mt-2">{leadingTeam ? leadingTeam.teamName : "No bids yet"}</p>
      </div>
    </div>
  );
}