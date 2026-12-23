import type { Params } from "ag-grid-community";
import Big from "big.js";

export function numberFormat(
  input: string | number | undefined | null,
  decimals: number = 0,
  fallback: string = "",
  decimalSeparator?: string,
  thousandSeparator?: string,
): string {
  if (
    input === null ||
    input === undefined ||
    input === "" ||
    input === " " ||
    input === "-" ||
    input === 0 ||
    input === "0" ||
    input === "NaN"
  ) {
    return fallback;
  }

  // Làm sạch input
  const cleaned = String(input)
    .replace(/[,\s]/g, "") // bỏ dấu phẩy và khoảng trắng
    .replace(/[^\d.-]/g, ""); // bỏ ký tự lạ

  // Nếu cleaned chỉ còn "." hoặc "-"  invalid
  if (
    cleaned === "" ||
    cleaned === "." ||
    cleaned === "-" ||
    cleaned === "-."
  ) {
    return fallback;
  }

  let bigNum: Big;
  try {
    bigNum = new Big(cleaned);
  } catch {
    return fallback;
  }

  // Làm tròn theo decimals
  const rounded = bigNum.round(decimals, 0);

  // Tách phần integer / decimal
  const [intStr, decStr] = rounded.toString().split(".");

  const dec = decimalSeparator ?? ".";
  const thou = thousandSeparator ?? ",";

  // Format phần nguyên
  const formattedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, thou);

  if (!decimals) {
    return formattedInt;
  }

  const paddedDec = (decStr ?? "").padEnd(decimals, "0");

  return `${formattedInt}${dec}${paddedDec}`;
}

export function formatVolPrice(vol: number) {
  return vol >= 1e6
    ? numberFormat(vol / 1e6, 0, "") + "M"
    : vol === 0
      ? ""
      : numberFormat(vol, 0, "");
}

export function formatPrice(price: string | number | undefined | null) {
  if (
    price === null ||
    price === undefined ||
    price === "" ||
    price === " " ||
    price === "-" ||
    price === 0 ||
    price === "0" ||
    price === "NaN"
  ) {
    return "";
  }
  return numberFormat(StringToDouble(price) / 1000, 2, "");
}

export const priceFormatter = (
  params: Params & { value: string | number },
): string => {
  if (!params.value) return "";
  return numberFormat(StringToDouble(params.value) / 1000, 2, "");
};

export const volFormatter = (
  params: Params & { value: string | number },
): string => {
  if (!params.value) return "";
  return numberFormat(params.value, 0, "");
};

export const changePctFormatter = (
  params: Params & { value: string | number },
): string => {
  if (!params.value) return "";
  return numberFormat(params.value, 2) + "%";
};

export function StringToInt(pString: string | number): number {
  if (typeof pString === "number") {
    return pString;
  }

  pString = "" + pString;
  pString = pString.replace(/,/g, "");
  const vInt = parseInt(pString, 10);
  if (isNaN(vInt)) {
    return 0;
  } else {
    return vInt;
  }
}

export function StringToDouble(pString: string | number): number {
  if (typeof pString === "number") {
    return pString;
  }

  pString = "" + pString;
  pString = pString.replace(/,/g, "");
  let vInt: number;
  if (!isNaN(Number(pString))) {
    vInt = Number(pString);
  } else {
    vInt = parseFloat(pString);
  }
  if (isNaN(vInt)) {
    return 0;
  } else {
    return vInt;
  }
}

export const formatDate = (date: Date | string | null | undefined): string => {
  if (!date) return "-";

  const d = new Date(date);
  if (isNaN(d.getTime())) return "-";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();

  return `${day}/${month}/${year}`;
};

export const parseDate = (
  dateStr: string | null | undefined,
): Date | undefined => {
  if (!dateStr) return undefined;

  const [day, month, year] = dateStr.split("/").map(Number);
  if (!day || !month || !year) return undefined;

  return new Date(year, month - 1, day);
};
