import type { HeaderTableBaseConfig } from "@/store/modules/priceboard/types";
import type { CellClassParams, CellStyle } from "ag-grid-community";

interface RowData {
  ceil: number;
  ref: number;
  floor: number;
  [key: string]: number;
}

/** Cột khối lượng đi kèm cột giá */
export const VOL_TO_PRICE: Record<string, string> = {
  buyVol3: "buyPrice3",
  buyVol2: "buyPrice2",
  buyVol1: "buyPrice1",
  sellVol1: "sellPrice1",
  sellVol2: "sellPrice2",
  sellVol3: "sellPrice3",
  matchVol: "matchPrice",
};

export const VOL_PRICE_COLS = Object.keys(VOL_TO_PRICE);

export const VOL_COLS = ["totalVolume", "nnBuy", "nnSell", "nnRoom"];

export const PRICE_COLS = [
  "buyPrice3",
  "buyPrice2",
  "buyPrice1",
  "sellPrice1",
  "sellPrice2",
  "sellPrice3",
  "matchPrice",
  "change",
  "changePct",
  "symbol",
  "high",
  "low",
];

// cột lấy màu theo giá của cột khác; không khai báo thì theo chính nó
const COLOR_SOURCE: Record<string, string> = {
  ...VOL_TO_PRICE,
  change: "matchPrice",
  changePct: "matchPrice",
  symbol: "matchPrice",
};

const NO_COLOR_COLS = new Set(VOL_COLS);

const TONES = {
  up: "green",
  down: "red",
  ceil: "purple",
  floor: "blue",
  ref: "yellow",
} as const;

const toColorMap = (variant: "active" | "base"): Record<string, string> =>
  Object.fromEntries(
    Object.entries(TONES).map(([tone, color]) => [
      `cell-flash-${tone}`,
      `var(--${color}-${variant})`,
    ]),
  );

export const TEXT_COLORS = toColorMap("base");

export const FLASH_COLORS: Record<string, string> = {
  ...toColorMap("active"),
  "cell-flash-volume": "var(--border-secondary)",
};

const getPriceTone = (price: number, { ref, ceil, floor }: RowData) => {
  if (price === ceil) return "ceil";
  if (price === floor) return "floor";
  if (price > ref) return "up";
  if (price < ref) return "down";
  if (price === ref) return "ref";
  return undefined;
};

export const coloredCellStyle = ({
  value,
  data,
  colDef,
}: CellClassParams<RowData, number>): CellStyle => {
  const field = colDef.field;
  if (value == null || !data || !field || NO_COLOR_COLS.has(field)) return {};

  const price = data[COLOR_SOURCE[field] ?? field];
  if (price == null) return {};

  const tone = getPriceTone(price, data);
  return tone ? { color: `var(--${TONES[tone]}-base)` } : {};
};

// [field, label], thứ tự trong mảng là thứ tự cột
const HEADER_COLUMNS = [
  ["symbol", "symbol"],
  ["ceil", "ceil"],
  ["ref", "ref"],
  ["floor", "floor"],
  ["buyPrice3", "p3"],
  ["buyVol3", "vol3"],
  ["buyPrice2", "p2"],
  ["buyVol2", "vol2"],
  ["buyPrice1", "p1"],
  ["buyVol1", "vol1"],
  ["matchPrice", "price"],
  ["matchVol", "vol"],
  ["change", "+/-"],
  ["changePct", "%"],
  ["sellPrice1", "p1"],
  ["sellVol1", "vol1"],
  ["sellPrice2", "p2"],
  ["sellVol2", "vol2"],
  ["sellPrice3", "p3"],
  ["sellVol3", "vol3"],
  ["high", "high"],
  ["low", "low"],
  ["totalVolume", "total-vol"],
  ["nnBuy", "fbuy"],
  ["nnSell", "fsell"],
  ["nnRoom", "room"],
] as const;

export const HEADER_TABLE_BASE_CONFIG: HeaderTableBaseConfig[] =
  HEADER_COLUMNS.map(([field, label], i) => ({
    index: i + 1,
    label,
    field,
    hide: false,
  }));
