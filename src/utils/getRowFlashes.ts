import { PRICE_COLS, VOL_COLS, VOL_PRICE_COLS, VOL_TO_PRICE } from "@/configs";
import type { StockData } from "@/types";
import {
  getFlashClass,
  getFlashVolumeClass,
  getFlashVolumePriceClass,
  StringToInt,
} from "@/utils";

export interface CellFlash {
  flashClass: string;
  colorClass: string;
}

export function getRowFlashes(prev: StockData, row: StockData) {
  const flashes = new Map<string, CellFlash>();
  const { ref, ceil, floor } = row;
  const priceClass = (value: unknown) =>
    getFlashClass(value as number, ref, ceil, floor);
  const add = (colId: string, flashClass: string, colorClass = flashClass) =>
    flashes.set(colId, { flashClass, colorClass });

  const matchChanged = row.matchPrice !== prev.matchPrice;
  const matchClass = matchChanged ? priceClass(row.matchPrice) : "";

  // Giá
  for (const colId of PRICE_COLS) {
    const key = colId as keyof StockData;

    if (colId === "matchPrice") {
      if (!matchClass) continue;
      for (const id of ["matchPrice", "change", "changePct", "matchVol"]) {
        add(id, matchClass);
      }
      add("symbol", "", matchClass);
    } else if (colId === "change" || colId === "changePct") {
      if (matchClass) add(colId, matchClass);
    } else if (row[key] !== prev[key]) {
      const flashClass = priceClass(row[key]);
      if (flashClass) add(colId, flashClass);
    }
  }

  // Khối lượng 3 giá
  for (const colId of VOL_PRICE_COLS) {
    const key = colId as keyof StockData;
    if (row[key] === prev[key]) continue;

    const flashClass = getFlashVolumePriceClass(
      StringToInt(row[key]),
      StringToInt(prev[key]),
    );
    if (!flashClass) continue;

    const priceCol = VOL_TO_PRICE[key] as keyof StockData;
    const colorClass = priceClass(row[priceCol]);
    add(colId, colId !== "matchVol" ? flashClass : colorClass, colorClass);
  }

  // Khối lượng
  for (const colId of VOL_COLS) {
    const key = colId as keyof StockData;
    if (row[key] === prev[key]) continue;

    const flashClass = getFlashVolumeClass(true);
    if (flashClass) add(colId, flashClass, "var(--content-primary)");
  }

  return flashes;
}
