import { getToken } from "@/utils";
import { io } from "socket.io-client";

const MARKET_SOCKET_URL =
  import.meta.env.MODE === "production"
    ? import.meta.env.VITE_API_BASE_URL
    : "http://localhost:5001";

export const userSocket = io(`${MARKET_SOCKET_URL}/user`, {
  autoConnect: false,
  transports: ["websocket"],
  auth: (cb) => cb({ token: getToken() }),
});
