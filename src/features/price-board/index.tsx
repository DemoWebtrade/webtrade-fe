import OrderSmart from "@/components/order-smart";
import { Button } from "@/components/ui/Button";
import { useRefetchOnVisible } from "@/hooks/useRefetchOnVisible";
import { MarketSocket } from "@/services/socket/market";
import { useAppDispatch, useAppSelector } from "@/store/hook";
import { selectToken } from "@/store/modules/auth/selector";
import { setIsLogin } from "@/store/modules/auth/slice";
import { setOpenOrder } from "@/store/modules/order/slice";
import { selectMarketStatus } from "@/store/modules/socket/selector";
import { lazy, Suspense, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import SekeletonChartIndex from "./index-infor/Sekeleton";
import MenuBoard from "./menu-board";
import SearchStock from "./search-stock";
import SettingBoard from "./setting";
import Status from "./status";
import Table from "./table";

const IndexInfor = lazy(() => import("./index-infor"));

export default function PriceBoard() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const marketStatus = useAppSelector(selectMarketStatus);
  const token = useAppSelector(selectToken);

  const [id, setId] = useState<string>("VN30");

  useEffect(() => {
    MarketSocket.subscribe(id);
    return () => MarketSocket.unsubscribe(id);
  }, [id]);

  useRefetchOnVisible(MarketSocket.refresh);

  const handleOpenOrder = () => {
    if (token) {
      dispatch(setOpenOrder(true));
    } else {
      dispatch(setIsLogin(true));
    }
  };

  return (
    <div className="w-full h-full flex flex-col gap-3 relative p-2 md:p-4">
      <div className="h-40 w-full">
        <Suspense fallback={<SekeletonChartIndex />}>
          <IndexInfor />
        </Suspense>
      </div>

      <div className="h-10 w-full flex flex-row items-center justify-between md:gap-4 gap-2">
        <div className="flex flex-row gap-2 items-center flex-1 min-w-0">
          <SearchStock />

          <div className="flex-1 min-w-0">
            <MenuBoard id={id} setId={setId} />
          </div>
        </div>

        <div className="flex flex-row items-center justify-between md:gap-4 gap-2 shrink-0">
          <SettingBoard />

          <div className="h-4 w-px bg-border md:mx-2 max-[550px]:hidden"></div>

          {/* Đặt lệnh */}
          <div data-tour="prop-10">
            {" "}
            <Button
              className="w-auto whitespace-nowrap"
              variant="success"
              onClick={handleOpenOrder}
            >
              {t("button.order")}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-secondary-base rounded-xl">
        <Table id={id} setId={setId} />

        <div className="w-full">
          <Status marketStatus={marketStatus} />
        </div>
      </div>

      {/* Đặt lệnh */}
      <OrderSmart />
    </div>
  );
}
