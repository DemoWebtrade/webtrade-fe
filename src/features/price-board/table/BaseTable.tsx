import {
  FLASH_COLORS,
  LIST_STOCKS,
  TEXT_COLORS,
  VALID_TOPICS,
} from "@/configs";
import { useAgGridAutoScroll } from "@/hooks/useAgGridAutoScroll";
import { useColumnDefs } from "@/hooks/useColumnDefs";
import { useAppDispatch, useAppSelector } from "@/store/hook";
import {
  selectExport,
  selectRowData,
  selectScroll,
  selectStockSearch,
} from "@/store/modules/priceboard/selector";
import { setExport, setStockSearch } from "@/store/modules/priceboard/slice";
import type { StockData } from "@/types";
import { flashCellWithColor } from "@/utils";
import {
  CellStyleModule,
  ClientSideRowModelApiModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  CsvExportModule,
  HighlightChangesModule,
  ModuleRegistry,
  PinnedRowModule,
  RowApiModule,
  RowDragModule,
  ScrollApiModule,
  themeQuartz,
  TooltipModule,
  ValidationModule,
  type CellDoubleClickedEvent,
  type ColDef,
  type GridApi,
  type IRowNode,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { createSortSnapshot } from "../../../utils/createSortSnapshot";
import { getRowFlashes, type CellFlash } from "../../../utils/getRowFlashes";

ModuleRegistry.registerModules([
  ClientSideRowModelModule,
  CellStyleModule,
  RowDragModule,
  PinnedRowModule,
  RowApiModule,
  ScrollApiModule,
  ClientSideRowModelApiModule,
  TooltipModule,
  CsvExportModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  HighlightChangesModule,
  ...(import.meta.env.MODE !== "production" ? [ValidationModule] : []),
]);

const theme = themeQuartz.withParams({ pinnedRowBorder: { width: 2 } });

const getPinnedNodes = (api: GridApi) =>
  Array.from(
    { length: api.getPinnedTopRowCount() },
    (_, i) => api.getPinnedTopRow(i) as IRowNode<StockData>,
  );

const findNode = (api: GridApi, symbol: string) =>
  api.getRowNode(symbol) ??
  getPinnedNodes(api).find((node) => node.data?.symbol === symbol);

export default function BaseTable({
  id,
  setId,
}: {
  id: string;
  setId: (id: string) => void;
}) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const scroll = useAppSelector(selectScroll);
  const exportFile = useAppSelector(selectExport);
  const data = useAppSelector(selectRowData);
  const stockSearch = useAppSelector(selectStockSearch);

  const rootRef = useRef<HTMLDivElement>(null);
  const prevDataRef = useRef(new Map<string, StockData>());
  const pendingSearchRef = useRef<string | null>(null);

  const [gridReady, setGridReady] = useState(false);
  const [sortSnapshot] = useState(createSortSnapshot);

  const columnDefs = useColumnDefs(sortSnapshot);
  const { gridRef, resumeAutoScroll, stopAutoScroll } = useAgGridAutoScroll({
    containerRef: rootRef,
    speed: 30,
  });

  const defaultColDef = useMemo<ColDef>(
    () => ({
      sortable: true,
      resizable: false,
      headerClass: "text-xs! font-normal! border-r! border-border!",
      headerTooltip: t("change-col"),
      enableCellChangeFlash: false,
    }),
    [t],
  );

  // đổi sàn/nhóm: xóa sạch grid
  useEffect(() => {
    prevDataRef.current = new Map();
    sortSnapshot.clear();
    gridRef.current?.api?.setGridOption("pinnedTopRowData", []);
    gridRef.current?.api?.setGridOption("rowData", []);
  }, [id, gridRef, sortSnapshot]);

  // đồng bộ data vào grid + flash ô thay đổi
  useEffect(() => {
    const api = gridRef.current?.api;
    if (!gridReady || !api) return;

    if (data.length === 0) {
      prevDataRef.current = new Map();
      sortSnapshot.clear();
      api.setGridOption("rowData", []);
      return;
    }

    const pinned = new Map(
      getPinnedNodes(api).map((node) => [node.data!.symbol, node.data!]),
    );
    const add: StockData[] = [];
    const update: StockData[] = [];
    const flashes = new Map<string, Map<string, CellFlash>>();
    let pinnedChanged = false;

    for (const row of data) {
      const prev = prevDataRef.current.get(row.symbol);
      if (prev === row) continue; // mã không đổi thì bỏ qua
      prevDataRef.current.set(row.symbol, row);

      if (pinned.has(row.symbol)) {
        pinned.set(row.symbol, row);
        pinnedChanged = true;
      } else if (prev) {
        update.push(row);
      } else {
        add.push(row);
      }

      if (prev) flashes.set(row.symbol, getRowFlashes(prev, row));
    }

    if (add.length || update.length) api.applyTransaction({ add, update });
    if (pinnedChanged) {
      api.setGridOption("pinnedTopRowData", [...pinned.values()]);
    }
    if (!flashes.size) return;

    requestAnimationFrame(() => {
      if (api.isDestroyed()) return;

      for (const [symbol, cells] of flashes) {
        const node = findNode(api, symbol);
        if (!node) continue;
        for (const [colId, { flashClass, colorClass }] of cells) {
          flashCellWithColor(
            node,
            colId,
            FLASH_COLORS[flashClass] ?? "",
            TEXT_COLORS[colorClass] ?? "",
          );
        }
      }
    });
  }, [data, gridReady, gridRef, sortSnapshot]);

  const resortNow = useCallback(() => {
    sortSnapshot.capture(prevDataRef.current);
    gridRef.current?.api?.refreshClientSideRowModel("sort");
  }, [gridRef, sortSnapshot]);

  // tự sort lại mỗi 3s, trừ khi đang rê chuột vào bảng
  useEffect(() => {
    const timer = setInterval(() => {
      const api = gridRef.current?.api;
      if (!api || rootRef.current?.matches(":hover")) return;
      if (api.getColumnState().some((col) => col.sort)) resortNow();
    }, 3000);
    return () => clearInterval(timer);
  }, [gridRef, resortNow]);

  useEffect(() => {
    if (scroll) resumeAutoScroll();
    else stopAutoScroll();
  }, [scroll, resumeAutoScroll, stopAutoScroll]);

  const findAndFlashNode = useCallback(
    (symbol: string) => {
      const api = gridRef.current?.api;
      const node = api && findNode(api, symbol);
      if (!api || !node) return false;

      // dòng ghim luôn hiển thị, không cần cuộn tới
      if (!node.rowPinned) api.ensureNodeVisible(node, "top");

      setTimeout(() => {
        if (api.isDestroyed()) return;
        api.flashCells({
          rowNodes: [node],
          flashDuration: 5000,
          fadeDuration: 500,
        });
      }, 100);
      return true;
    },
    [gridRef],
  );

  useEffect(() => {
    const symbol = stockSearch?.trim().toUpperCase();
    if (!symbol || !gridRef.current?.api) return;

    if (!findAndFlashNode(symbol)) {
      const exchange = LIST_STOCKS.find(
        (s) => s?.code?.toUpperCase() === symbol,
      )?.exchange?.toUpperCase();

      if (exchange && VALID_TOPICS?.some((topic) => topic === exchange)) {
        pendingSearchRef.current = symbol;
        setId(exchange);
      }
    }
    dispatch(setStockSearch(""));
  }, [stockSearch, dispatch, setId, findAndFlashNode, gridRef]);

  // tìm mã ở sàn khác: chờ data về rồi mới flash
  useEffect(() => {
    const symbol = pendingSearchRef.current;
    if (symbol && data.length && findAndFlashNode(symbol)) {
      pendingSearchRef.current = null;
    }
  }, [data, findAndFlashNode]);

  // export CSV (chỉ chạy khi bấm export)
  useEffect(() => {
    const api = gridRef.current?.api;
    if (!exportFile || !api) return;

    api.exportDataAsCsv({
      fileName: `GROUP_${id}.csv`,
      skipColumnGroupHeaders: true,
      columnKeys: api
        .getAllGridColumns()
        .map((col) => col.getColId())
        .filter((colId) => colId !== "pinRow"),
      processCellCallback: ({ value }) => {
        const text = String(value ?? "").trim();
        // thêm ký tự ẩn để Excel không tự đổi định dạng số
        return /^-?\d+(\.\d+)?$/.test(text) ? "\u200C" + text : text;
      },
    });
    dispatch(setExport(false));
  }, [exportFile, id, dispatch, gridRef]);

  // ghim / bỏ ghim
  const onCellDoubleClicked = useCallback(
    ({ column, node, api }: CellDoubleClickedEvent<StockData>) => {
      const row = node.data;
      if (column.getColId() !== "pinRow" || !row) return;

      const pinned = getPinnedNodes(api).map((n) => n.data!);

      if (node.rowPinned) {
        api.setGridOption(
          "pinnedTopRowData",
          pinned.filter((item) => item.symbol !== row.symbol),
        );
        api.applyTransaction({ add: [row] });
      } else {
        api.applyTransaction({ remove: [row] });
        api.setGridOption("pinnedTopRowData", [...pinned, row]);
      }
    },
    [],
  );

  return (
    <div
      ref={rootRef}
      className="w-full h-full ag-theme-custom ag-theme-quartz-custom table-price flex flex-col min-h-50"
    >
      <AgGridReact
        ref={gridRef}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        getRowId={(p) => p.data.symbol}
        onGridReady={() => setGridReady(true)}
        onSortChanged={resortNow}
        onCellDoubleClicked={onCellDoubleClicked}
        theme={theme}
        loading={false}
        rowHeight={28}
        headerHeight={28}
        groupHeaderHeight={28}
        maintainColumnOrder
        suppressCellFocus
        suppressDragLeaveHidesColumns
        suppressMoveWhenRowDragging
        suppressScrollOnNewData
        rowDragManaged
        overlayNoRowsTemplate="<div></div>"
      />
    </div>
  );
}
