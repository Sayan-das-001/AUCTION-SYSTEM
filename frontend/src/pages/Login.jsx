import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [mode, setMode] = useState("captain"); // 'captain' | 'admin'
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const path = mode === "admin" ? "/auth/admin/login" : "/auth/captain/login";
      const res = await api.post(path, { username, password });
      if (mode === "admin") {
        login(res.data.token, "admin", { username: res.data.username });
        navigate("/admin");
      } else {
        login(res.data.token, "captain", res.data.team);
        navigate("/captain");
      }
    } catch (err) {
      setError(err.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-auction-panel rounded-2xl p-6 shadow-xl">
        <h1 className="text-2xl font-bold text-center text-auction-accent mb-1">TECHNO PREMIER LEAGUE</h1>
        <p className="text-center text-sm text-slate-400 mb-6">Auction Portal</p>

        <div className="flex bg-slate-800 rounded-lg p-1 mb-6">
          <button
            className={`flex-1 py-2 rounded-md text-sm font-medium transition ${
              mode === "captain" ? "bg-auction-accent text-slate-900" : "text-slate-300"
            }`}
            onClick={() => setMode("captain")}
          >
            Captain
          </button>
          <button
            className={`flex-1 py-2 rounded-md text-sm font-medium transition ${
              mode === "admin" ? "bg-auction-accent text-slate-900" : "text-slate-300"
            }`}
            onClick={() => setMode("admin")}
          >
            Admin
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-slate-400">Username</label>
            <input
              className="w-full mt-1 px-3 py-3 rounded-lg bg-slate-800 border border-slate-700 focus:border-auction-accent outline-none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              required
            />
          </div>
          <div>
            <label className="text-sm text-slate-400">Password</label>
            <input
              type="password"
              className="w-full mt-1 px-3 py-3 rounded-lg bg-slate-800 border border-slate-700 focus:border-auction-accent outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-auction-accent text-slate-900 font-semibold disabled:opacity-50"
          >
            {loading ? "Logging in..." : "Log in"}
          </button>
        </form>
      </div>
    </div>
  );
}
