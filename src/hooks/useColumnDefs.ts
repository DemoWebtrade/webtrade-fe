import { coloredCellStyle } from "@/configs";
import PinRow from "@/features/price-board/table/PinRow";
import SymbolRow from "@/features/price-board/table/SymbolRow";
import { useAppSelector } from "@/store/hook";
import { selectHeaderTableBaseConfig } from "@/store/modules/priceboard/selector";
import type { StockData } from "@/types";
import { changePctFormatter, priceFormatter, volFormatter } from "@/utils";
import type { SortSnapshot } from "@/utils/createSortSnapshot";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

export function useColumnDefs(sortSnapshot: SortSnapshot) {
  const { t } = useTranslation();
  const config = useAppSelector(selectHeaderTableBaseConfig);

  return useMemo<(ColDef | ColGroupDef)[]>(() => {
    const hidden = new Map(config?.map((item) => [item.field, item.hide]));

    // cột cơ bản: ẩn/hiện + sort theo snapshot
    const column = (field: string, def: ColDef): ColDef => ({
      field,
      hide: hidden.get(field),
      comparator: (_a, _b, nodeA, nodeB) => {
        const key = field as keyof StockData;
        const a = (sortSnapshot.get(nodeA.data.symbol) ?? nodeA.data)[key];
        const b = (sortSnapshot.get(nodeB.data.symbol) ?? nodeB.data)[key];
        if (a === b) return 0;
        if (a == null) return -1;
        if (b == null) return 1;
        return a > b ? 1 : -1;
      },
      ...def,
    });

    const price = (field: string, headerName: string, def?: ColDef) =>
      column(field, {
        headerName,
        minWidth: 50,
        flex: 1,
        cellStyle: coloredCellStyle,
        valueFormatter: priceFormatter,
        ...def,
      });

    const volume = (field: string, headerName: string, def?: ColDef) =>
      price(field, headerName, {
        minWidth: 60,
        valueFormatter: volFormatter,
        ...def,
      });

    // cột khối lượng không tô màu theo giá
    const total = (field: string, headerName: string, def?: ColDef) =>
      column(field, {
        headerName,
        minWidth: 72,
        flex: 1.5,
        valueFormatter: volFormatter,
        ...def,
      });

    const depth = (side: "buy" | "sell", level: number) => [
      price(`${side}Price${level}`, `${t("p")}${level}`),
      volume(`${side}Vol${level}`, `${t("vol")}${level}`),
    ];

    const pinnedLeft: ColDef = {
      pinned: "left",
      lockPinned: true,
      lockPosition: "left",
    };

    return [
      {
        field: "pinRow",
        colId: "pinRow",
        headerName: " ",
        width: 28,
        cellRenderer: PinRow,
        ...pinnedLeft,
      },
      column("symbol", {
        headerName: t("symbol"),
        width: 60,
        minWidth: 55,
        maxWidth: 55,
        cellRenderer: SymbolRow,
        cellStyle: coloredCellStyle,
        ...pinnedLeft,
      }),

      price("ceil", t("ceil")),
      price("ref", t("ref")),
      price("floor", t("floor")),

      {
        headerName: t("bid"),
        children: [3, 2, 1].flatMap((level) => depth("buy", level)),
      },
      {
        headerName: t("matched"),
        children: [
          price("matchPrice", t("price"), { minWidth: 55 }),
          volume("matchVol", t("vol"), { minWidth: 55 }),
          price("change", "+/-", { minWidth: 48 }),
          price("changePct", "%", {
            minWidth: 48,
            valueFormatter: changePctFormatter,
          }),
        ],
      },
      {
        headerName: t("asked"),
        children: [1, 2, 3].flatMap((level) => depth("sell", level)),
      },

      price("high", t("high")),
      price("low", t("low")),
      total("totalVolume", t("total-vol")),

      {
        headerName: t("foreign"),
        headerClass: "text-xs text-center",
        children: [
          total("nnBuy", t("fbuy")),
          total("nnSell", t("fsell")),
          total("nnRoom", t("room"), {
            minWidth: 75,
            headerClass: "text-xs",
            cellClass: "text-xs text-right",
          }),
        ],
      },
    ];
  }, [t, config, sortSnapshot]);
}
