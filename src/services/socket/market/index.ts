import { store } from "@/store";
import {
  batchUpdateStockDetail,
  batchUpdateStocks,
  clearStockDetail,
  clearStocks,
  snapshotStockDetail,
  snapshotStocks,
} from "@/store/modules/priceboard/slice";
import { setLatency, setMarketStatus } from "@/store/modules/socket/slice";
import type { StockData } from "@/types";
import { io, type Socket } from "socket.io-client";

const MARKET_SOCKET_URL =
  import.meta.env.MODE === "production"
    ? import.meta.env.VITE_MARKET_SOCKET_URL
    : "http://localhost:5001/market";

const PING_INTERVAL = 5000;
const PING_TIMEOUT = 3000;
const MAX_PING_FAIL = 3;

const marketWorker = new Worker(new URL("./market.woker.ts", import.meta.url), {
  type: "module",
});

marketWorker.onmessage = (e: MessageEvent) => {
  if (e.data.type !== "BATCH_READY") return;
  store.dispatch(batchUpdateStocks(e.data.payload));
  store.dispatch(batchUpdateStockDetail(e.data.payload));
};

let socket: Socket | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let pingFailCount = 0;
let lastTopic: string | null = null;

// những gì UI đang muốn nhận: tự đăng ký lại mỗi lần kết nối
const topics = new Set<string>();
const symbolSet = new Set<string>();
const listeners = new Map<string, Set<(data: unknown) => void>>();

const stopPing = () => {
  if (pingTimer) clearInterval(pingTimer);
  pingTimer = null;
  store.dispatch(setLatency(null));
};

const ping = () => {
  if (!socket?.connected) return;
  const start = performance.now();

  socket.timeout(PING_TIMEOUT).emit("latency_ping", (err: Error | null) => {
    if (!err) {
      pingFailCount = 0;
      store.dispatch(setLatency(Math.round(performance.now() - start)));
    } else if (++pingFailCount >= MAX_PING_FAIL) {
      refresh(); // socket "connected" nhưng thực tế đã chết
    }
  });
};

const startPing = () => {
  stopPing();
  pingFailCount = 0;
  ping();
  pingTimer = setInterval(ping, PING_INTERVAL);
};

const connect = () => {
  if (socket) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  socket = io(MARKET_SOCKET_URL, {
    autoConnect: false,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  socket.on("connect", () => {
    store.dispatch(setMarketStatus("connected"));
    topics.forEach((topic) => socket?.emit("subscribe", topic));
    if (symbolSet.size) socket?.emit("subscribeSymbols", [...symbolSet]);
    startPing();
  });

  socket.on("disconnect", (reason) => {
    store.dispatch(setMarketStatus("disconnected"));
    stopPing();
    // server chủ động ngắt thì socket.io không tự nối lại
    if (reason === "io server disconnect") socket?.connect();
  });

  socket.on("connect_error", () => {
    store.dispatch(setMarketStatus("connect_error"));
  });

  socket.io.on("reconnect_attempt", () => {
    store.dispatch(setMarketStatus("reconnecting"));
  });
  socket.io.on("reconnect_failed", () => {
    store.dispatch(setMarketStatus("failed"));
  });

  socket.on("marketUpdate", (data: Partial<StockData>) => {
    marketWorker.postMessage({ type: "TICK_BATCH", payload: data });
  });
  socket.on("marketSnapshot", (data: StockData[]) => {
    store.dispatch(snapshotStocks(data));
  });
  socket.on("marketSnapshot_symbol", (data: StockData[]) => {
    store.dispatch(snapshotStockDetail(data));
  });

  listeners.forEach((callbacks, event) =>
    callbacks.forEach((cb) => socket?.on(event, cb)),
  );

  socket.connect();
  return socket;
};

const resubscribe = () => {
  topics.forEach((topic) => socket?.emit("subscribe", topic));
  if (symbolSet.size) socket?.emit("subscribeSymbols", [...symbolSet]);
};

const refresh = () => {
  if (!socket) return;
  marketWorker.postMessage({ type: "RESET" });

  // đang mất kết nối: nối lại, handler "connect" sẽ tự subscribe
  if (!socket.connected) {
    socket.connect();
    return;
  }

  socket.timeout(PING_TIMEOUT).emit("latency_ping", (err: Error | null) => {
    if (!err) {
      resubscribe();
      return;
    }
    socket?.disconnect();
    socket?.connect();
  });
};

const send = <T = unknown>(eventName: string, data: T): boolean => {
  if (!socket?.connected) {
    console.warn(`[Socket] Chưa kết nối, không gửi được "${eventName}"`);
    return false;
  }

  try {
    const payload =
      typeof data === "object" && data !== null ? JSON.stringify(data) : data;
    socket.emit(eventName, payload);
    return true;
  } catch (error) {
    console.error(`[Socket] Lỗi khi gửi ${eventName}:`, error);
    return false;
  }
};

const close = () => {
  stopPing();
  socket?.removeAllListeners();
  socket?.io.removeAllListeners();
  socket?.disconnect();
  socket = null;
  lastTopic = null;
  topics.clear();
  symbolSet.clear();
  listeners.clear();
};

const subscribe = (topic: string) => {
  // chỉ xóa bảng khi đổi sang nhóm khác
  if (topic !== lastTopic) store.dispatch(clearStocks());
  lastTopic = topic;
  topics.add(topic);
  if (socket?.connected) socket.emit("subscribe", topic);
};

const unsubscribe = (topic: string) => {
  topics.delete(topic);
  if (socket?.connected) socket.emit("unsubscribe", topic);
};

const subscribeSymbols = (symbols: string[]) => {
  symbols.forEach((s) => symbolSet.add(s));
  store.dispatch(clearStockDetail());
  if (socket?.connected) socket.emit("subscribeSymbols", symbols);
};

const unsubscribeSymbols = (symbols: string[]) => {
  symbols.forEach((s) => symbolSet.delete(s));
  if (socket?.connected) socket.emit("unsubscribeSymbols", symbols);
};

const on = <T>(event: string, callback: (data: T) => void) => {
  const cb = callback as (data: unknown) => void;
  const callbacks = listeners.get(event) ?? new Set();
  if (callbacks.has(cb)) return;
  listeners.set(event, callbacks.add(cb));
  socket?.on(event, cb);
};

const off = (event: string) => {
  listeners.delete(event);
  socket?.off(event);
};

export const MarketSocket = {
  connect,
  close,
  refresh,
  subscribe,
  unsubscribe,
  subscribeSymbols,
  unsubscribeSymbols,
  on,
  off,
  getMarketSocket: () => socket,
  send,
};
