import { numberFormat, priceFormatter } from "./format";

export interface OrderStatementItem {
  id: string;
  orderId: string;
  type: "PLACED" | "UPDATED" | "MATCHED" | "CANCELLED";
  symbol: string;
  side: "buy" | "sell";
  orderType: string;
  price: number;
  quantity: number;
  amount: number;
  reason?: string;
  orderStatusAfter: string;
  actorRole: string;
  createdAt: string;
  unsettledQuantity: number;
  sellableQuantity: number;
}

export interface OrderStatementRow {
  id: string;
  orderId: string;
  side: "buy" | "sell";
  type: OrderStatementItem["type"];
  transactionDate: string;
  command: string;
  symbol: string;
  orderPrice: string;
  orderQuantity: string;
  matchPrice: string;
  matchQuantity: string;
  matchValue: string;
  transactionValue: string;
  commandNumber: string;
  status: string;
  reason?: string;
}

const EMPTY = "-";
const num = (n?: number | null) => (n == null ? EMPTY : numberFormat(n));
const numPrice = (n?: number | null) =>
  n == null
    ? EMPTY
    : priceFormatter({ value: n } as Parameters<typeof priceFormatter>[0]);

// en-GB cho thứ tự dd/MM/yyyy HH:mm:ss
const dtf = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const formatDateTime = (iso: string) =>
  dtf.format(new Date(iso)).replace(",", "");

const STATUS_LABEL: Record<OrderStatementItem["type"], string> = {
  PLACED: "Chờ khớp",
  UPDATED: "Đã sửa",
  MATCHED: "Đã khớp",
  CANCELLED: "Đã hủy",
};

export const hasPositiveQuantity = (i: OrderStatementItem) =>
  Number(i.sellableQuantity) > 0 || Number(i.unsettledQuantity) > 0;

export function mapOrderStatementItem(
  i: OrderStatementItem,
): OrderStatementRow {
  const matched = i.type === "MATCHED";

  return {
    id: i.id,
    orderId: i.orderId,
    side: i.side,
    type: i.type,
    transactionDate: formatDateTime(i.createdAt),
    command: i.side === "buy" ? "Mua" : "Bán",
    symbol: i.symbol,
    orderPrice: numPrice(i.price),
    orderQuantity: num(i.quantity),
    matchPrice: matched ? numPrice(i.price) : EMPTY,
    matchQuantity: matched ? num(i.quantity) : EMPTY,
    matchValue: matched ? num(i.amount) : EMPTY,
    transactionValue: matched ? num(i.amount) : EMPTY,
    commandNumber: i.orderId,
    status: STATUS_LABEL[i.type] ?? i.type,
    reason: i.reason,
  };
}
