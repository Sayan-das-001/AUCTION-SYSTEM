import { useEffect, useState } from "react";
import { api } from "../../utils/api";

export default function AdminTeams() {
  const [teams, setTeams] = useState([]);
  const [form, setForm] = useState({ teamName: "", captainName: "", username: "", password: "" });
  const [error, setError] = useState("");

  async function load() {
    const res = await api.get("/teams");
    setTeams(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function addTeam(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/teams", form);
      setForm({ teamName: "", captainName: "", username: "", password: "" });
      load();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add team");
    }
  }

  async function removeTeam(id) {
    if (!confirm("Remove this team and captain login?")) return;
    try {
      await api.delete(`/teams/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to remove");
    }
  }

  return (
    <div className="bg-auction-panel rounded-xl p-5">
      <h2 className="text-lg font-semibold mb-4">Teams & Captains ({teams.length})</h2>

      <form onSubmit={addTeam} className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <input
          placeholder="Team name"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.teamName}
          onChange={(e) => setForm({ ...form, teamName: e.target.value })}
          required
        />
        <input
          placeholder="Captain name"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.captainName}
          onChange={(e) => setForm({ ...form, captainName: e.target.value })}
          required
        />
        <input
          placeholder="Login username"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          required
        />
        <input
          placeholder="Login password"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <button className="col-span-2 sm:col-span-4 px-4 py-2 rounded-lg bg-auction-accent text-slate-900 font-semibold">
          Add Team
        </button>
      </form>
      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      <div className="space-y-2">
        {teams.map((t) => (
          <div key={t._id} className="flex justify-between items-center bg-slate-800 rounded-lg px-4 py-3">
            <div>
              <p className="font-medium">{t.teamName}</p>
              <p className="text-xs text-slate-400">
                Captain: {t.captainName} • login: {t.username} • Purse: {t.pursesRemaining}/{t.pursesTotal} • Squad: {t.squad.length}
              </p>
            </div>
            <button onClick={() => removeTeam(t._id)} className="text-red-400 text-sm">
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
