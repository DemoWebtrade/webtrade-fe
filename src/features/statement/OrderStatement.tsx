import { useOrderStatement } from "@/hooks/useOrderStatement";
import type { OrderStatementRow } from "@/utils/orderStatement";
import {
  CellStyleModule,
  ClientSideRowModelModule,
  InfiniteRowModelModule,
  ModuleRegistry,
  TooltipModule,
  ValidationModule,
  type CellClassRules,
  type ColDef,
  type ColGroupDef,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { formatDate } from "../../utils/format";

ModuleRegistry.registerModules([
  CellStyleModule,
  ClientSideRowModelModule,
  InfiniteRowModelModule,
  TooltipModule,
  ...(import.meta.env.MODE !== "production" ? [ValidationModule] : []),
]);

const PAGE_SIZE = 100;

const CELL = "flex! items-center! text-xs! px-3!";
const CELL_RIGHT = `${CELL} justify-end!`;
const HEADER = "px-3!";
const HEADER_RIGHT = "ag-right-aligned-header text-right! px-3!";

const dimDash: CellClassRules<OrderStatementRow> = {
  "text-gray-500!": (p) => p.value === "-",
};

export default function OrderStatement() {
  const { t } = useTranslation();

  const { fromDate, toDate } = useMemo(() => {
    const now = new Date();
    const pre = new Date(now);
    pre.setDate(now.getDate() - 30);
    return { fromDate: formatDate(pre), toDate: formatDate(now) };
  }, []);

  const { datasource, isLoading } = useOrderStatement({ fromDate, toDate });

  const columnDefs = useMemo(
    (): (ColDef<OrderStatementRow> | ColGroupDef<OrderStatementRow>)[] => [
      {
        headerName: t("table.transaction-date"),
        field: "transactionDate",
        width: 160,
        cellClass: CELL,
        headerClass: HEADER,
      },
      {
        headerName: t("table.command"),
        field: "command",
        width: 80,
        cellClass: CELL,
        headerClass: HEADER,
        cellClassRules: {
          "text-emerald-500! font-medium!": (p) => p.data?.side === "buy",
          "text-red-500! font-medium!": (p) => p.data?.side === "sell",
        },
      },
      {
        headerName: t("table.symbol"),
        field: "symbol",
        width: 70,
        cellClass: `${CELL} font-medium!`,
        headerClass: HEADER,
      },
      {
        headerName: t("table.order-price"),
        field: "orderPrice",
        flex: 0.8,
        minWidth: 80,
        cellClass: CELL_RIGHT,
        headerClass: HEADER_RIGHT,
      },
      {
        headerName: t("table.order-quantity"),
        field: "orderQuantity",
        flex: 0.7,
        minWidth: 80,
        cellClass: CELL_RIGHT,
        headerClass: HEADER_RIGHT,
      },

      {
        headerName: t("table.match-price"),
        field: "matchPrice",
        flex: 0.7,
        minWidth: 80,
        cellClass: CELL_RIGHT,
        headerClass: HEADER_RIGHT,
      },
      {
        headerName: t("table.match-volume"),
        field: "matchQuantity",
        flex: 0.7,
        minWidth: 80,
        cellClass: CELL_RIGHT,
        cellClassRules: dimDash,
        headerClass: HEADER_RIGHT,
      },
      {
        headerName: t("table.match-value"),
        field: "matchValue",
        flex: 1,
        minWidth: 130,
        cellClass: CELL_RIGHT,
        headerClass: HEADER_RIGHT,
      },
      {
        headerName: t("table.transaction-value"),
        field: "transactionValue",
        flex: 1,
        minWidth: 130,
        cellClass: CELL_RIGHT,
        cellClassRules: dimDash,
        headerClass: HEADER_RIGHT,
      },
      {
        headerName: t("table.command-number"),
        field: "commandNumber",
        width: 280,
        cellClass: `${CELL} font-mono! pl-6!`,
        headerClass: "px-3! pl-6!",
        tooltipField: "orderId",
      },
      {
        headerName: t("table.status"),
        field: "status",
        width: 120,
        cellClass: `${CELL} font-medium!`,
        headerClass: HEADER,
        tooltipField: "reason",
        cellClassRules: {
          "text-emerald-500!": (p) => p.data?.type === "MATCHED",
          "text-amber-400!": (p) => p.data?.type === "PLACED",
          "text-red-500!": (p) => p.data?.type === "CANCELLED",
          "text-sky-400!": (p) => p.data?.type === "UPDATED",
        },
      },
    ],
    [t],
  );

  return (
    <div className="ag-theme-custom table-history h-full w-full">
      <AgGridReact<OrderStatementRow>
        rowModelType="infinite"
        datasource={datasource}
        cacheBlockSize={PAGE_SIZE}
        getRowId={(params) => params.data.id}
        columnDefs={columnDefs}
        defaultColDef={{
          sortable: false,
          resizable: false,
        }}
        overlayNoRowsTemplate={`<div class="md:text-sm text-xs py-4">${t("no-data")}</div>`}
        suppressMovableColumns
        suppressCellFocus
        rowHeight={28}
        headerHeight={28}
        loading={isLoading}
      />
    </div>
  );
}
