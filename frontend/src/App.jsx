import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import CaptainDashboard from "./pages/CaptainDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import PublicDisplay from "./pages/PublicDisplay";
import ProtectedRoute from "./components/ProtectedRoute";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/display" element={<PublicDisplay />} />
      <Route
        path="/captain"
        element={
          <ProtectedRoute role="captain">
            <CaptainDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute role="admin">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
