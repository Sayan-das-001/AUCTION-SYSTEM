import { useEffect, useState } from "react";
import { api, API_BASE } from "../../utils/api";

export default function AdminResults() {
  const [teams, setTeams] = useState([]);
  const [unsoldPlayers, setUnsoldPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await api.get("/results");
    setTeams(res.data.teams);
    setUnsoldPlayers(res.data.unsoldPlayers);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function downloadCsv() {
    const token = localStorage.getItem("tpl_token");
    // CSV route needs the JWT, so fetch it manually and trigger a download
    // rather than just linking straight to the URL.
    fetch(`${API_BASE}/api/results/csv`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "auction_results.csv";
        a.click();
        window.URL.revokeObjectURL(url);
      });
  }

  if (loading) return <div className="bg-auction-panel rounded-xl p-5">Loading results...</div>;

  const totalSold = teams.reduce((sum, t) => sum + t.squad.length, 0);

  return (
    <div className="space-y-4">
      <div className="bg-auction-panel rounded-xl p-5 flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold">Auction Results</h2>
          <p className="text-sm text-slate-400">
            {totalSold} players sold across {teams.length} teams • {unsoldPlayers.length} still unsold
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="px-4 py-2 rounded-lg bg-slate-700 text-sm">Refresh</button>
          <button onClick={downloadCsv} className="px-4 py-2 rounded-lg bg-auction-accent text-slate-900 font-semibold text-sm">
            Download CSV
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {teams.map((team) => (
          <div key={team._id} className="bg-auction-panel rounded-xl p-5">
            <div className="flex justify-between items-baseline mb-3">
              <h3 className="font-bold text-lg">{team.teamName}</h3>
              <span className="text-sm text-slate-400">
                Purse left: <span className="text-auction-accent font-semibold">{team.pursesRemaining}</span> / {team.pursesTotal}
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-3">Captain: {team.captainName}</p>

            {team.squad.length === 0 ? (
              <p className="text-sm text-slate-500">No players yet</p>
            ) : (
              <div className="space-y-1">
                {team.squad.map((entry, i) => (
                  <div key={i} className="flex justify-between text-sm bg-slate-800 rounded-lg px-3 py-2">
                    <span>
                      {entry.player?.name}{" "}
                      <span className="text-slate-400 text-xs">
                        ({entry.player?.position}, {entry.player?.year} Yr)
                      </span>
                    </span>
                    <span className="text-auction-accent font-medium">{entry.soldPrice}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {unsoldPlayers.length > 0 && (
        <div className="bg-auction-panel rounded-xl p-5">
          <h3 className="font-semibold mb-3">Still Unsold ({unsoldPlayers.length})</h3>
          <div className="flex flex-wrap gap-2">
            {unsoldPlayers.map((p) => (
              <span key={p._id} className="text-sm bg-slate-800 rounded-full px-3 py-1">
                {p.name} ({p.position})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}