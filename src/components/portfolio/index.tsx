import { usePortfolio } from "@/hooks/usePortfolio";
import { useSocketEvent, useSocketReconnect } from "@/hooks/useSocketEvent";
import { useAppDispatch, useAppSelector } from "@/store/hook";
import { selectProfile } from "@/store/modules/client/selector";
import { setSellStock } from "@/store/modules/order/slice";
import { priceFormatter, volFormatter } from "@/utils";
import {
  CellStyleModule,
  ClientSideRowModelModule,
  InfiniteRowModelModule,
  ModuleRegistry,
  ValidationModule,
  type ColDef,
  type ColGroupDef,
  type GridApi,
  type ICellRendererParams,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

ModuleRegistry.registerModules([
  CellStyleModule,
  InfiniteRowModelModule,
  ClientSideRowModelModule,
  ...(import.meta.env.MODE !== "production" ? [ValidationModule] : []),
]);

export default function Portfolio() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const profile = useAppSelector(selectProfile);

  const { datasource, isLoading } = usePortfolio({ userId: profile?.id });

  const gridApiRef = useRef<GridApi | null>(null);

  const reloadPortfolio = useCallback(() => {
    gridApiRef.current?.refreshInfiniteCache();
  }, []);

  useSocketEvent("assetChanged", reloadPortfolio, { debounceMs: 300 });
  useSocketReconnect(reloadPortfolio);

  const handleSellClick = useCallback(
    (symbol: string) => {
      if (location.pathname !== "/order") {
        navigate("/order");
      }
      dispatch(setSellStock(symbol));
    },
    [dispatch, location.pathname, navigate],
  );

  const ActionComponent = useCallback(
    (params: ICellRendererParams) => {
      const { symbol, sellableQuantity = 0 } = params.data ?? {};
      if (!symbol || sellableQuantity <= 0) return null;

      return (
        <div className="flex flex-row gap-2 items-center justify-center w-full h-full">
          <button
            onClick={() => handleSellClick(symbol)}
            className="hover:text-red-hover text-red-base underline cursor-pointer"
          >
            {t("button.sell")}
          </button>
        </div>
      );
    },
    [handleSellClick, t],
  );

  // daysLeft: 2 = vừa khớp (T0), 1 = sang ngày T1
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pendingByDays = (data: any, daysLeft: number): number =>
    (data?.pendingLots ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((lot: any) => lot.daysLeft === daysLeft)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .reduce((sum: number, lot: any) => sum + lot.quantity, 0);

  const columnDefs = useMemo<(ColDef | ColGroupDef)[]>(
    () => [
      {
        headerName: t("table.symbol"),
        field: "symbol",
        flex: 0.8,
        cellClass: "pl-1!",
        headerClass: "pl-1!",
        minWidth: 70,
      },
      {
        headerName: t("table.total-vol"),
        field: "quantity",
        flex: 1.2,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        minWidth: 90,
        valueFormatter: volFormatter,
      },
      {
        headerName: t("KL được bán"),
        field: "sellableQuantity",
        flex: 1,
        minWidth: 90,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        valueFormatter: volFormatter,
      },
      {
        colId: "pendingT0",
        headerName: t("Chờ về T0"),
        flex: 1,
        minWidth: 80,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        valueGetter: (p) => (p.data ? pendingByDays(p.data, 2) : null),
        valueFormatter: volFormatter,
      },
      {
        colId: "pendingT1",
        headerName: t("Chờ về T1"),
        flex: 1,
        minWidth: 80,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        valueGetter: (p) => (p.data ? pendingByDays(p.data, 1) : null),
        valueFormatter: volFormatter,
      },
      {
        headerName: t("table.avg-price"),
        field: "avgCost",
        flex: 1,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        minWidth: 80,
        valueFormatter: priceFormatter,
      },
      {
        headerName: t("table.mkt-price"),
        field: "marketPrice",
        flex: 1,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        minWidth: 80,
        valueFormatter: priceFormatter,
      },
      {
        headerName: t("table.market-value"),
        field: "marketValue",
        flex: 1.5,
        cellClass: "ag-right-aligned-cell",
        headerClass: "ag-right-aligned-header",
        minWidth: 120,
        valueFormatter: volFormatter,
      },
      // {
      //   headerName: t("table.profit-loss"),
      //   field: "unrealizedPnL",
      //   flex: 1,
      //   cellClass: "ag-right-aligned-cell",
      //   headerClass: "ag-right-aligned-header",
      //   minWidth: 70,
      //   cellRenderer: (p: ICellRendererParams) =>
      //     p.data ? (
      //       <span
      //         className={
      //           p.data.unrealizedPnL >= 0 ? "text-green-base" : "text-red-base"
      //         }
      //       >
      //         {numberFormat(p.data.unrealizedPnL)}
      //       </span>
      //     ) : null,
      // },
      // {
      //   headerName: t("table.profit-loss") + " (%)",
      //   field: "unrealizedPnLPercent",
      //   flex: 0.8,
      //   cellClass: "ag-right-aligned-cell",
      //   headerClass: "ag-right-aligned-header",
      //   minWidth: 70,
      //   cellRenderer: (p: ICellRendererParams) =>
      //     p.data ? (
      //       <span
      //         className={
      //           p.data.unrealizedPnL >= 0 ? "text-green-base" : "text-red-base"
      //         }
      //       >
      //         {p.data.unrealizedPnLPercent > 0
      //           ? p.data.unrealizedPnLPercent.toFixed(2) + "%"
      //           : ""}
      //       </span>
      //     ) : null,
      // },
      {
        headerName: t("table.sell"),
        field: "action",
        flex: 0.7,
        cellClass: "text-center!",
        headerClass: "header-center",
        cellRenderer: ActionComponent,
        minWidth: 70,
      },
    ],
    [t, ActionComponent],
  );

  return (
    <div className="ag-theme-custom table-history h-full w-full">
      <AgGridReact
        rowModelType="infinite"
        datasource={datasource}
        onGridReady={(e) => {
          gridApiRef.current = e.api;
        }}
        cacheBlockSize={10}
        maxBlocksInCache={10}
        columnDefs={columnDefs}
        defaultColDef={{
          sortable: false,
          resizable: false,
          cellClass: "text-xs!",
          wrapHeaderText: true,
          autoHeaderHeight: true,
        }}
        overlayNoRowsTemplate={`
          <div class="md:text-sm text-xs py-4">
            ${t("no-data")}
          </div>`}
        suppressMovableColumns={true}
        suppressCellFocus={true}
        rowHeight={28}
        headerHeight={28}
        loading={isLoading}
      />
    </div>
  );
}
