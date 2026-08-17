import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import AdminConfig from "./AdminConfig";
import AdminTeams from "./AdminTeams";
import AdminPlayers from "./AdminPlayers";
import AdminAuctionControl from "./AdminAuctionControl";
import AdminResults from "./AdminResults";

const TABS = [
  { key: "control", label: "Live Auction" },
  { key: "config", label: "Config" },
  { key: "teams", label: "Teams" },
  { key: "players", label: "Players" },
  { key: "results", label: "Results" },
];

export default function AdminDashboard() {
  const [tab, setTab] = useState("control");
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen px-4 py-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-xl font-bold text-auction-accent">Admin — TECHNO PREMIER LEAGUE</h1>
        <button
          onClick={() => {
            logout();
            navigate("/login");
          }}
          className="text-sm text-slate-400"
        >
          Log out
        </button>
      </div>

      <div className="flex gap-2 mb-5 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm whitespace-nowrap ${
              tab === t.key ? "bg-auction-accent text-slate-900 font-semibold" : "bg-slate-800 text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "control" && <AdminAuctionControl />}
      {tab === "config" && <AdminConfig />}
      {tab === "teams" && <AdminTeams />}
      {tab === "players" && <AdminPlayers />}
      {tab === "results" && <AdminResults />}
    </div>
  );
}