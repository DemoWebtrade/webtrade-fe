import type { StockData } from "@/types";

/** Giữ bản chụp dữ liệu dùng để sort, không phụ thuộc vào React */
export function createSortSnapshot() {
  let rows = new Map<string, StockData>();

  return {
    get: (symbol: string) => rows.get(symbol),
    capture: (source: Map<string, StockData>) => {
      rows = new Map(source);
    },
    clear: () => {
      rows = new Map();
    },
  };
}

export type SortSnapshot = ReturnType<typeof createSortSnapshot>;
