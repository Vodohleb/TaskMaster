import type { TokenPair } from "@/types/api";

const ACCESS_KEY = "tasker.access_token";
const REFRESH_KEY = "tasker.refresh_token";

function safeRead(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWrite(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* localStorage недоступен — работаем в памяти */
  }
}

let accessToken: string | null = safeRead(ACCESS_KEY);
let refreshToken: string | null = safeRead(REFRESH_KEY);

export const tokenStore = {
  getAccess(): string | null {
    return accessToken;
  },
  getRefresh(): string | null {
    return refreshToken;
  },
  set(tokens: Pick<TokenPair, "access_token" | "refresh_token">) {
    accessToken = tokens.access_token;
    refreshToken = tokens.refresh_token;
    safeWrite(ACCESS_KEY, accessToken);
    safeWrite(REFRESH_KEY, refreshToken);
  },
  clear() {
    accessToken = null;
    refreshToken = null;
    safeWrite(ACCESS_KEY, null);
    safeWrite(REFRESH_KEY, null);
  },
};
