import { useEffect, useState } from "react";
import { api } from "../../utils/api";

export default function AdminConfig() {
  const [form, setForm] = useState({
    numberOfTeams: 8,
    maxPlayersPerTeam: 7,
    pursePerTeam: 100,
    timerSeconds: 5,
  });
  const [existing, setExisting] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.get("/config").then((res) => {
      if (res.data) {
        setExisting(res.data);
        setForm({
          numberOfTeams: res.data.numberOfTeams,
          maxPlayersPerTeam: res.data.maxPlayersPerTeam,
          pursePerTeam: res.data.pursePerTeam,
          timerSeconds: res.data.timerSeconds,
        });
      }
    });
  }, []);

  async function save(e) {
    e.preventDefault();
    setMsg("");
    try {
      const res = await api.post("/config", form);
      setExisting(res.data);
      setMsg("Saved!");
    } catch (err) {
      setMsg(err.response?.data?.error || "Failed to save");
    }
  }

  return (
    <div className="bg-auction-panel rounded-xl p-5">
      <h2 className="text-lg font-semibold mb-1">Auction Configuration</h2>
      <p className="text-sm text-slate-400 mb-4">
        Set this once before creating teams. {existing?.isLocked && (
          <span className="text-red-400 font-medium">Locked — auction has started, cannot change.</span>
        )}
      </p>

      <form onSubmit={save} className="grid grid-cols-2 gap-4 max-w-md">
        <div>
          <label className="text-sm text-slate-400">Number of teams</label>
          <select
            className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            value={form.numberOfTeams}
            disabled={existing?.isLocked}
            onChange={(e) => setForm({ ...form, numberOfTeams: Number(e.target.value) })}
          >
            {[6, 7, 8].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm text-slate-400">Max players per team</label>
          <select
            className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            value={form.maxPlayersPerTeam}
            disabled={existing?.isLocked}
            onChange={(e) => setForm({ ...form, maxPlayersPerTeam: Number(e.target.value) })}
          >
            {[6, 7, 8].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm text-slate-400">Purse per team (points)</label>
          <input
            type="number"
            min={1}
            className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            value={form.pursePerTeam}
            disabled={existing?.isLocked}
            onChange={(e) => setForm({ ...form, pursePerTeam: Number(e.target.value) })}
          />
        </div>

        <div>
          <label className="text-sm text-slate-400">Countdown timer (seconds)</label>
          <input
            type="number"
            min={3}
            max={60}
            className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            value={form.timerSeconds}
            onChange={(e) => setForm({ ...form, timerSeconds: Number(e.target.value) })}
          />
        </div>

        <div className="col-span-2">
          <button
            type="submit"
            disabled={existing?.isLocked}
            className="px-5 py-2 rounded-lg bg-auction-accent text-slate-900 font-semibold disabled:opacity-50"
          >
            Save Config
          </button>
          {msg && <span className="ml-3 text-sm text-slate-300">{msg}</span>}
        </div>
      </form>
    </div>
  );
}
