import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearApiBearerToken,
  detachWindowAccount,
  getApiBearerToken,
  getApiRefreshToken,
  getWindowAccountId,
  markWindowAccountAsLast,
  openAccountSession,
  setApiTokens,
} from "@/lib/api/auth-token";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

/** Fenêtre du même navigateur : localStorage commun, sessionStorage propre. */
function openWindow() {
  const own = memoryStorage();
  return <T>(action: () => T): T => {
    vi.stubGlobal("sessionStorage", own);
    return action();
  };
}

describe("sessions par fenêtre", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ADMIN_BEARER_TOKEN", "");
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", memoryStorage());
  });

  it("garde deux comptes connectés dans deux fenêtres", () => {
    const a = openWindow();
    const b = openWindow();
    a(() => openAccountSession("alice", "tok-a", "ref-a"));
    b(() => {
      detachWindowAccount();
      expect(getApiBearerToken()).toBeNull();
      openAccountSession("bob", "tok-b", "ref-b");
    });
    expect(a(getApiBearerToken)).toBe("tok-a");
    expect(a(getApiRefreshToken)).toBe("ref-a");
    expect(b(getApiBearerToken)).toBe("tok-b");
  });

  it("ne déconnecte que le compte de la fenêtre", () => {
    const a = openWindow();
    const b = openWindow();
    a(() => openAccountSession("alice", "tok-a", "ref-a"));
    b(() => openAccountSession("bob", "tok-b", "ref-b"));
    b(clearApiBearerToken);
    expect(b(getApiBearerToken)).toBeNull();
    expect(a(getApiBearerToken)).toBe("tok-a");
  });

  it("partage les jetons renouvelés entre fenêtres du même compte", () => {
    const a1 = openWindow();
    const a2 = openWindow();
    a1(() => openAccountSession("alice", "tok-1", "ref-1"));
    expect(a2(getApiBearerToken)).toBe("tok-1");
    a1(() => setApiTokens("alice", "tok-2", "ref-2"));
    expect(a2(getApiBearerToken)).toBe("tok-2");
    expect(a2(getApiRefreshToken)).toBe("ref-2");
  });

  it("ouvre une nouvelle fenêtre sur le compte de la dernière fenêtre active", () => {
    const a = openWindow();
    const b = openWindow();
    a(() => openAccountSession("alice", "tok-a", "ref-a"));
    b(() => openAccountSession("bob", "tok-b", "ref-b"));
    a(markWindowAccountAsLast);
    expect(openWindow()(getWindowAccountId)).toBe("alice");
    expect(b(getWindowAccountId)).toBe("bob");
  });
});
