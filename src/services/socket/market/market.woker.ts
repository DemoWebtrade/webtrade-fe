import type { StockData } from "@/types";

const FLUSH_MS = 50;
const buffer = new Map<string, Partial<StockData>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const flush = () => {
  flushTimer = null;
  if (!buffer.size) return;
  self.postMessage({ type: "BATCH_READY", payload: [...buffer.values()] });
  buffer.clear();
};

self.onmessage = (
  e: MessageEvent<{ type: string; payload?: Partial<StockData> }>,
) => {
  const { type, payload: tick } = e.data;

  if (type === "RESET") {
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = null;
    buffer.clear();
    return;
  }

  if (type !== "TICK_BATCH" || !tick?.symbol) return;

  buffer.set(tick.symbol, { ...buffer.get(tick.symbol), ...tick });
  flushTimer ??= setTimeout(flush, FLUSH_MS);
};
