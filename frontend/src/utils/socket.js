import { io } from "socket.io-client";
import { API_BASE } from "./api";

let socket = null;

// Creates (or returns existing) authenticated socket connection.
// Called once the user is logged in and a JWT exists in localStorage.
export function getSocket() {
  const token = localStorage.getItem("tpl_token");
  if (!token) return null;

  if (socket && socket.connected) return socket;

  socket = io(API_BASE, {
    auth: { token },
    transports: ["websocket", "polling"],
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
