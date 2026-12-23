import type { IRowNode } from "ag-grid-community";

const FLASH_DURATION = 300;

const cellCache = new WeakMap<IRowNode, Map<string, HTMLElement>>();
const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

function getCell(rowNode: IRowNode, colId: string, root: ParentNode) {
  let cells = cellCache.get(rowNode);
  if (!cells) cellCache.set(rowNode, (cells = new Map()));

  const cached = cells.get(colId);
  if (cached?.isConnected) return cached;

  const container = rowNode.rowPinned ? ".ag-floating-top" : ".ag-body";
  const cell = root.querySelector<HTMLElement>(
    `${container} [row-id="${rowNode.id}"] [col-id="${colId}"]`,
  );
  if (cell) cells.set(colId, cell);
  return cell;
}

export function flashCellWithColor(
  rowNode: IRowNode,
  colId: string,
  flash: string,
  color: string,
  root: ParentNode = document,
) {
  const cell = getCell(rowNode, colId, root);
  if (!cell) return; // ô đang ngoài vùng hiển thị

  clearTimeout(timers.get(cell));

  cell.style.backgroundColor = flash;
  cell.style.color = colId === "symbol" ? color : "#fffff8";

  timers.set(
    cell,
    setTimeout(() => {
      cell.style.backgroundColor = "transparent";
      cell.style.color = color;
    }, FLASH_DURATION),
  );
}

export function getFlashClass(
  price: number | undefined,
  ref: number,
  ceil: number,
  floor: number,
): string {
  if (price == null) return "";
  if (price === ceil) return "cell-flash-ceil";
  if (price === floor) return "cell-flash-floor";
  if (price > ref) return "cell-flash-up";
  if (price < ref) return "cell-flash-down";
  return price === ref ? "cell-flash-ref" : "";
}

export function getFlashVolumePriceClass(val: number, preVal: number): string {
  if (val > preVal) return "cell-flash-up";
  if (val < preVal) return "cell-flash-down";
  return "";
}

export function getFlashVolumeClass(check: boolean): string {
  return check ? "cell-flash-volume" : "";
}
