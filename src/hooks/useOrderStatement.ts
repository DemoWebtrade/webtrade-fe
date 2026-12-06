import i18n from "@/lib/i18n";
import apiClient from "@/services/api/apiClient";
import {
  mapOrderStatementItem,
  type OrderStatementItem,
} from "@/utils/orderStatement";
import type { IDatasource, IGetRowsParams } from "ag-grid-community";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export function useOrderStatement(filters: {
  symbol?: string;
  type?: string;
  side?: string;
  fromDate?: string;
  toDate?: string;
}) {
  const [isLoading, setIsLoading] = useState(false);

  const datasource = useMemo<IDatasource>(
    () => ({
      getRows: async (params: IGetRowsParams) => {
        const { startRow, endRow } = params;
        const limit = endRow - startRow;
        const page = Math.floor(startRow / limit) + 1;

        const isFirstPage = startRow === 0;
        if (isFirstPage) setIsLoading(true);

        try {
          const res = await apiClient.get("/orders/statement", {
            params: { ...filters, page, limit },
          });

          if (res?.data?.code !== 1) {
            toast.error(res?.data?.message || i18n.t("api.error"));
            params.failCallback();
            return;
          }

          const { items, total } = res.data.data as {
            items: OrderStatementItem[];
            total: number;
          };

          const rows = (items ?? []).map(mapOrderStatementItem);

          params.successCallback(rows, total);
        } catch {
          toast.error(i18n.t("api.error"));
          params.failCallback();
        } finally {
          if (isFirstPage) setIsLoading(false);
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      filters.symbol,
      filters.type,
      filters.side,
      filters.fromDate,
      filters.toDate,
    ],
  );

  return { datasource, isLoading };
}
