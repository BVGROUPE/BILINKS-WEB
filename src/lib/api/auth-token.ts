/**
 * Sessions admin du navigateur.
 *
 * Les jetons sont rangés par compte dans localStorage, et chaque fenêtre retient
 * dans sessionStorage le compte qu'elle utilise : plusieurs comptes peuvent être
 * ouverts côte à côte. Deux fenêtres du même compte partagent les mêmes jetons,
 * car le serveur n'accepte qu'une session par compte.
 */
const ACCESS_TOKEN_PREFIX = "b_links_api_access_token:";
const REFRESH_TOKEN_PREFIX = "b_links_api_refresh_token:";
const UI_SESSION_PREFIX = "bibliotech_session:";
/** Dernier compte utilisé : celui qu'ouvre une nouvelle fenêtre. */
const LAST_ACCOUNT_KEY = "b_links_last_account";
/** Compte de cette fenêtre (sessionStorage). */
const WINDOW_ACCOUNT_KEY = "b_links_window_account";
/** Fenêtre volontairement sans compte (déconnexion, connexion à un autre compte). */
const NO_ACCOUNT = "-";

/** Anciennes clés, communes à toutes les fenêtres. */
const LEGACY_KEYS = [
  "b_links_api_access_token",
  "b_links_api_refresh_token",
  "bibliotech_session",
];

/** Compte utilisé par cette fenêtre, ou null si elle n'est pas connectée. */
export function getWindowAccountId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const own = sessionStorage.getItem(WINDOW_ACCOUNT_KEY);
    if (own) return own === NO_ACCOUNT ? null : own;
    const last = localStorage.getItem(LAST_ACCOUNT_KEY);
    if (last) sessionStorage.setItem(WINDOW_ACCOUNT_KEY, last);
    return last;
  } catch {
    return null;
  }
}

/** Libère cette fenêtre pour un autre compte, sans déconnecter le compte actuel. */
export function detachWindowAccount(): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(WINDOW_ACCOUNT_KEY, NO_ACCOUNT);
}

/** Un lien ouvert dans un nouvel onglet doit garder le compte de la fenêtre d'origine. */
export function markWindowAccountAsLast(): void {
  const accountId = getWindowAccountId();
  if (!accountId) return;
  try {
    if (localStorage.getItem(ACCESS_TOKEN_PREFIX + accountId)) {
      localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
    }
  } catch {
    /* ignore */
  }
}

/** Clé de la session d'interface du compte de cette fenêtre. */
export function getUiSessionKey(): string {
  return UI_SESSION_PREFIX + (getWindowAccountId() ?? "");
}

function readAccountItem(prefix: string): string | null {
  const accountId = getWindowAccountId();
  if (!accountId) return null;
  try {
    return localStorage.getItem(prefix + accountId)?.trim() || null;
  } catch {
    return null;
  }
}

/** JWT admin : compte de cette fenêtre (login API) puis variable d'environnement (dev). */
export function getApiBearerToken(): string | null {
  const stored = readAccountItem(ACCESS_TOKEN_PREFIX);
  if (stored) return stored;
  const env = process.env.NEXT_PUBLIC_ADMIN_BEARER_TOKEN?.trim();
  return env || null;
}

/** Refresh token admin (POST /auth/token/refresh) du compte de cette fenêtre. */
export function getApiRefreshToken(): string | null {
  return readAccountItem(REFRESH_TOKEN_PREFIX);
}

/** Remplace les jetons d'un compte (rafraîchissement). */
export function setApiTokens(
  accountId: string,
  accessToken: string,
  refreshToken: string | null
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_TOKEN_PREFIX + accountId, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_PREFIX + accountId, refreshToken);
  } else {
    localStorage.removeItem(REFRESH_TOKEN_PREFIX + accountId);
  }
}

/** Connecte cette fenêtre à un compte ; les autres fenêtres gardent le leur. */
export function openAccountSession(
  accountId: string,
  accessToken: string,
  refreshToken: string | null
): void {
  if (typeof window === "undefined") return;
  for (const key of LEGACY_KEYS) localStorage.removeItem(key);
  setApiTokens(accountId, accessToken, refreshToken);
  localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
  sessionStorage.setItem(WINDOW_ACCOUNT_KEY, accountId);
}

/** Déconnecte le compte de cette fenêtre ; les autres comptes restent ouverts. */
export function clearApiBearerToken(): void {
  if (typeof window === "undefined") return;
  for (const key of LEGACY_KEYS) localStorage.removeItem(key);

  const accountId = getWindowAccountId();
  if (!accountId) return;
  for (const prefix of [ACCESS_TOKEN_PREFIX, REFRESH_TOKEN_PREFIX, UI_SESSION_PREFIX]) {
    localStorage.removeItem(prefix + accountId);
  }
  if (localStorage.getItem(LAST_ACCOUNT_KEY) === accountId) {
    localStorage.removeItem(LAST_ACCOUNT_KEY);
  }
  detachWindowAccount();
}

export const API_SESSION_EXPIRED_EVENT = "b-links-api-session-expired";

/** JWT absent ou rejeté (401) — déconnecte la session API côté UI. */
export function notifyApiSessionExpired(): void {
  clearApiBearerToken();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(API_SESSION_EXPIRED_EVENT));
  }
}
