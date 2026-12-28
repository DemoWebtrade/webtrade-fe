import { Toggle } from "@/components/ui/Toggle";
import { useClickOutside } from "@/hooks/useClickOutside";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  useNotificationSync,
  type NotificationItem,
} from "@/hooks/useNotifications";
import { useSocketEvent } from "@/hooks/useSocketEvent";
import {
  isSupported,
  requestPermission,
  unsubscribe,
} from "@/services/fcm/firebase-messaging";
import { useAppDispatch, useAppSelector } from "@/store/hook";
import { selectToken } from "@/store/modules/auth/selector";
import { selectUnreadCount } from "@/store/modules/client/selector";
import { setUnreadCount } from "@/store/modules/client/slice";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellRing, Settings } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

const PAGE_SIZE = 20;

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });

export default function Notifications() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const token = useAppSelector(selectToken);

  const containerRef = useRef<HTMLDivElement>(null);
  const notiRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<boolean>(false);
  const [openSetting, setOpenSetting] = useState<boolean>(false);
  const [notifOn, setNotifOn] = useState(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission === "granted"
      : false,
  );
  const [denied, setDenied] = useState(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission === "denied"
      : false,
  );

  useNotificationSync();

  const unreadCount = useAppSelector(selectUnreadCount);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (targetPage: number) => {
      if (!token) return;
      setLoading(true);
      try {
        const data = await fetchNotifications({
          page: targetPage,
          limit: PAGE_SIZE,
        });
        setItems((prev) => {
          if (targetPage === 1) return data.items;
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...data.items.filter((i) => !seen.has(i.id))];
        });
        setPage(data.page);
        setTotalPages(data.totalPages);
        dispatch(setUnreadCount(data.unreadCount));
      } catch {
        // toast.error("Không tải được thông báo");
      } finally {
        setLoading(false);
      }
    },
    [dispatch],
  );

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) load(1);
  };

  useSocketEvent<{ notification: NotificationItem }>(
    "notification",
    ({ notification }) => {
      setItems((prev) =>
        prev.some((i) => i.id === notification.id)
          ? prev
          : [notification, ...prev],
      );
    },
  );

  // Bấm vào một thông báo = đã xem
  const handleOpenItem = async (item: NotificationItem) => {
    if (item.isRead) return;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, isRead: true } : i)),
    );
    try {
      const { unreadCount: count } = await markNotificationRead(item.id);
      dispatch(setUnreadCount(count));
    } catch {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isRead: false } : i)),
      );
      toast.error("Không thể đánh dấu đã đọc");
    }
  };

  const handleReadAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
      dispatch(setUnreadCount(0));
    } catch {
      toast.error("Thao tác thất bại");
    }
  };

  useClickOutside(containerRef, () => {
    setOpen(false);
    setOpenSetting(false);
  });
  useClickOutside(notiRef, () => setOpenSetting(false));

  const handleToggleNotif = async () => {
    if (notifOn) {
      // Tắt — xoá token khỏi server
      await unsubscribe();
      setNotifOn(false);
      return;
    }

    if (Notification.permission === "denied") {
      setDenied(true);
      return;
    }

    // Xin quyền + lấy FCM token
    const token = await requestPermission();
    if (token) {
      setNotifOn(true);
      setDenied(false);
    } else {
      setDenied(true);
    }
  };

  const supported = isSupported();

  return (
    <div
      ref={containerRef}
      className="relative flex items-center justify-center"
    >
      <div
        className="relative p-1 hover:bg-bg-button rounded-md cursor-pointer"
        data-tooltip-id="global-tooltip"
        data-tooltip-content={t("announce")}
        data-tooltip-place="left"
        onClick={handleToggleOpen}
      >
        <Bell className="size-5" />
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} thông báo chưa đọc`}
            className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-red-base text-white text-[10px] leading-4 text-center font-medium"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute md:w-90 md:h-120 w-60 h-80 bg-bg-tertiary border border-border rounded-lg top-[calc(100%+4px)] -right-20 md:right-0 z-10 flex flex-col"
          >
            <div className="flex flex-row items-center justify-between p-2 border-b border-border">
              <h1 className="text-base text-content-primary font-semibold">
                {t("noti.header")}
              </h1>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleReadAll}
                    className="text-xs text-green-base hover:underline px-1"
                  >
                    {t("noti.mark-all-read", "Đọc tất cả")}
                  </button>
                )}
                <div
                  className="p-1 rounded-md relative"
                  data-tooltip-id="global-tooltip"
                  data-tooltip-content={t("setting-noti")}
                  data-tooltip-place="left"
                  ref={notiRef}
                >
                  <Settings
                    className="size-5"
                    onClick={() => setOpenSetting((pre) => !pre)}
                  />
                  {openSetting && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute md:w-72 w-60 bg-bg-tertiary border border-border rounded-lg top-[calc(100%+4px)] -right-20 md:right-0 z-10 flex flex-col overflow-hidden"
                    >
                      {/* Toggle chính */}
                      {supported ? (
                        <button
                          onClick={handleToggleNotif}
                          className="flex items-center justify-between px-4 py-3 hover:bg-bg-secondary transition-colors text-left w-full"
                        >
                          <div>
                            <p className="text-sm">
                              {t("noti.receive-notifications")}
                            </p>
                            <p className="text-xs text-text-secondary mt-0.5">
                              {denied
                                ? t("noti.browser-block")
                                : notifOn
                                  ? t("noti.turn-on")
                                  : t("noti.turn-off")}
                            </p>
                          </div>
                          <Toggle on={notifOn} />
                        </button>
                      ) : (
                        <div className="px-4 py-3 border-t border-border">
                          <p className="text-xs text-text-secondary">
                            {t("noti.not-support")}
                          </p>
                        </div>
                      )}

                      {/* Cảnh báo bị block */}
                      {denied && (
                        <div className="px-4 py-2.5 bg-warning/10 border-t border-border">
                          <p className="text-xs text-warning">
                            {t("noti.browser-lock")}
                          </p>
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>
              </div>
            </div>

            {/* Danh sách thông báo */}
            {items.length > 0 ? (
              <ul className="flex-1 min-h-0 overflow-y-auto divide-y divide-border">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className="w-full text-left px-3 py-2.5 flex gap-2 hover:bg-bg-secondary transition-colors"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${
                          item.isRead ? "bg-transparent" : "bg-green-base"
                        }`}
                      />
                      <span className="flex-1 min-w-0">
                        <span
                          className={`block text-sm ${
                            item.isRead
                              ? "text-content-secondary"
                              : "text-content-primary font-semibold"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="block text-xs text-content-tertiary mt-0.5 wrap-break-word">
                          {item.body}
                        </span>
                        <span className="block text-[11px] text-content-tertiary mt-1">
                          {formatTime(item.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
                {page < totalPages && (
                  <li className="p-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => load(page + 1)}
                      className="w-full h-8 text-xs border border-border rounded hover:border-green-base disabled:opacity-50"
                    >
                      {loading
                        ? t("noti.loading", "Đang tải...")
                        : t("noti.load-more", "Tải thêm")}
                    </button>
                  </li>
                )}
              </ul>
            ) : (
              !loading && (
                <div className="flex-1 p-2 flex items-center justify-center">
                  <div className="flex flex-col items-center justify-center gap-4 md:px-8 px-2">
                    <BellRing className="size-20 md:size-30 text-content-disable/50" />
                    <div className="flex flex-col gap-1">
                      <h2 className="text-center text-content-disable/50 text-sm md:px-4 px-1">
                        {t("noti.title")}
                      </h2>
                      <span className="text-center text-xs text-content-disable/50">
                        {t("noti.detail")}
                      </span>
                    </div>
                  </div>
                </div>
              )
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
