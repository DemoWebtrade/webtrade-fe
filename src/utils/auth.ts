import { store } from "@/store";
import { selectToken } from "@/store/modules/auth/selector";

export const getToken = (): string | null =>
  selectToken(store.getState()) ?? null;
