import { createContext, useContext, useState } from "react";
import { disconnectSocket } from "../utils/socket";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [role, setRole] = useState(localStorage.getItem("tpl_role"));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("tpl_user");
    return raw ? JSON.parse(raw) : null;
  });

  function login(token, role, user) {
    localStorage.setItem("tpl_token", token);
    localStorage.setItem("tpl_role", role);
    localStorage.setItem("tpl_user", JSON.stringify(user || {}));
    setRole(role);
    setUser(user);
  }

  function logout() {
    localStorage.removeItem("tpl_token");
    localStorage.removeItem("tpl_role");
    localStorage.removeItem("tpl_user");
    disconnectSocket();
    setRole(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ role, user, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
