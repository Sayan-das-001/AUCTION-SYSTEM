import { useEffect, useState } from "react";
import { api } from "../../utils/api";

const POSITIONS = ["GOAL KEEPER", "DEFENDER", "MIDFIELDER", "FORWARD"];
const YEARS = ["1st", "2nd", "3rd", "4th"];

export default function AdminPlayers() {
  const [players, setPlayers] = useState([]);
  const [form, setForm] = useState({ name: "", mobile: "", year: "1st", position: "MIDFIELDER", basePrice: 10 });
  const [photoFile, setPhotoFile] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");

  async function load() {
    const res = await api.get("/players");
    setPlayers(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function addPlayer(e) {
    e.preventDefault();
    setError("");
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photoFile) fd.append("photo", photoFile);
      await api.post("/players", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setForm({ name: "", mobile: "", year: "1st", position: "MIDFIELDER", basePrice: 10 });
      setPhotoFile(null);
      load();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add player");
    }
  }

  async function removePlayer(id, player) {
    const warning =
      player.status === "sold"
        ? `${player.name} is already SOLD to ${player.soldTo?.teamName || "a team"} for ${player.soldPrice} pt. Deleting will refund that amount to the team's purse and remove the player from their squad. Continue?`
        : `Remove ${player.name}?`;
    if (!confirm(warning)) return;
    try {
      await api.delete(`/players/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to remove");
    }
  }

  const filtered = filter ? players.filter((p) => p.status === filter) : players;

  return (
    <div className="bg-auction-panel rounded-xl p-5">
      <h2 className="text-lg font-semibold mb-4">Players ({players.length})</h2>

      <form onSubmit={addPlayer} className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <input
          placeholder="Player name"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <input
          placeholder="Mobile"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.mobile}
          onChange={(e) => setForm({ ...form, mobile: e.target.value })}
        />
        <select
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.year}
          onChange={(e) => setForm({ ...form, year: e.target.value })}
        >
          {YEARS.map((y) => (
            <option key={y} value={y}>{y} Yr.</option>
          ))}
        </select>
        <select
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.position}
          onChange={(e) => setForm({ ...form, position: e.target.value })}
        >
          {POSITIONS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <input
          type="number"
          min={0}
          placeholder="Base price"
          className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          value={form.basePrice}
          onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
          required
        />
        <input
          type="file"
          accept="image/*"
          className="text-sm px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
          onChange={(e) => setPhotoFile(e.target.files[0])}
        />
        <button className="col-span-2 sm:col-span-3 px-4 py-2 rounded-lg bg-auction-accent text-slate-900 font-semibold">
          Add Player
        </button>
      </form>
      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      <div className="flex gap-2 mb-3 text-sm">
        {["", "unsold", "in_auction", "sold"].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1 rounded-full ${filter === s ? "bg-auction-accent text-slate-900" : "bg-slate-800"}`}
          >
            {s || "all"}
          </button>
        ))}
      </div>

      <div className="space-y-2 max-h-[480px] overflow-y-auto">
        {filtered.map((p) => (
          <div key={p._id} className="flex justify-between items-center bg-slate-800 rounded-lg px-4 py-3">
            <div className="flex items-center gap-3">
              {p.photoUrl && (
                <img src={`${import.meta.env.VITE_API_BASE || "http://localhost:5000"}${p.photoUrl}`} className="w-10 h-10 rounded-full object-cover" />
              )}
              <div>
                <p className="font-medium">{p.name} <span className="text-xs text-slate-400">({p.year} Yr, {p.position})</span></p>
                <p className="text-xs text-slate-400">
                  Base: {p.basePrice} • Status: {p.status}
                  {p.status === "sold" && ` • Sold: ${p.soldPrice} to ${p.soldTo?.teamName || ""}`}
                </p>
              </div>
            </div>
            <button onClick={() => removePlayer(p._id, p)} className="text-red-400 text-sm whitespace-nowrap ml-3">
              {p.status === "sold" ? "Remove & Refund" : "Remove"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}