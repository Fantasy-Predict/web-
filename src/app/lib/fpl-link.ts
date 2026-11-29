/**
 * One-click FPL link — browser side.
 *
 * The "Fantasy Predict – Account Link" extension opens FPL's own sign-in page and
 * catches the one-time code FPL redirects back with. This module generates
 * the PKCE pair (the secret verifier never leaves this page and our backend),
 * talks to the extension over window.postMessage, and resolves with the code.
 *
 * Message protocol (same window + origin only):
 *   page → ext: { source: "fp-page", type: "FP_EXT_PING" }
 *               { source: "fp-page", type: "FP_LINK_START", challenge, state }
 *   ext → page: { source: "fp-extension", type: "FP_EXT_PONG", version }
 *               { source: "fp-extension", type: "FP_LINK_RESULT", ok, code?, state, error? }
 */

const base64Url = (bytes: Uint8Array): string => {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const randomString = (byteLength: number): string => {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
};

export type PkcePair = { verifier: string; challenge: string; state: string };

/** RFC 7636 S256 pair + a random state. Verifier is 64 chars (limit 43–128). */
export async function createPkcePair(): Promise<PkcePair> {
  const verifier = randomString(48); // 48 bytes → 64 base64url chars
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return {
    verifier,
    challenge: base64Url(new Uint8Array(digest)), // 43 chars
    state: randomString(24), // 32 chars
  };
}

// ───────────────────────── Bookmark ("Finish FPL link") flow ─────────────────────────
// For people without the extension. The page opens FPL's own sign-in; after signing
// in, the user clicks a bookmark on the FPL tab that carries the one-time code back
// here in the address fragment (never sent to any server). The PKCE verifier stays
// in this browser, so the code alone is useless to anyone else.

const FPL_AUTHORIZE = "https://account.premierleague.com/as/authorize";
const FPL_CLIENT_ID = "bfcbaf69-aade-4c1b-8f00-c1cb8a193030"; // FPL's public client id
const FPL_REDIRECT = "https://fantasy.premierleague.com/";
const FPL_SCOPE = "openid profile email offline_access p1:update:user consent interest";
const PENDING_KEY = "fp_pending_fpl_link";
const PENDING_MAX_AGE_MS = 15 * 60 * 1000;

export const buildFplAuthorizeUrl = (pkce: PkcePair): string => {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: FPL_CLIENT_ID,
    redirect_uri: FPL_REDIRECT,
    scope: FPL_SCOPE,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256",
    state: pkce.state,
  });
  return `${FPL_AUTHORIZE}?${params.toString()}`;
};

export const savePendingLink = (pkce: PkcePair) => {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ verifier: pkce.verifier, state: pkce.state, at: Date.now() }));
  } catch {
    /* storage blocked — the link will report it could not continue */
  }
};

export const loadPendingLink = (): { verifier: string; state: string } | null => {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.verifier || !parsed?.state || Date.now() - Number(parsed.at) > PENDING_MAX_AGE_MS) return null;
    return { verifier: parsed.verifier, state: parsed.state };
  } catch {
    return null;
  }
};

export const clearPendingLink = () => {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
};

/** Reads `#fpl_code=…&fpl_state=…` (placed there by the bookmark). */
export const parseFinishFragment = (hash: string): { code: string; state: string } | null => {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const code = params.get("fpl_code");
  const state = params.get("fpl_state");
  return code && state ? { code, state } : null;
};

/**
 * The bookmark itself (single line; applied with setAttribute because React blocks
 * javascript: hrefs). Runs on the FPL tab: reads the sign-in code from the page's
 * ORIGINAL address (FPL hides it from the address bar right after loading) and
 * sends the user back to Fantasy Predict with it.
 */
export const finishBookmarklet = (origin: string): string =>
  `javascript:(function(){try{if(location.hostname!=='fantasy.premierleague.com'){alert('Use this bookmark on the FPL tab that opened after you clicked Sign in to FPL on Fantasy Predict.');return;}var u=new URL(performance.getEntriesByType('navigation')[0].name);var c=u.searchParams.get('code'),s=u.searchParams.get('state');if(!c||!s){alert('No sign-in found on this page. Go back to Fantasy Predict, click Sign in to FPL, and use this bookmark straight after FPL loads (do not refresh the FPL tab).');return;}window.location.href=${JSON.stringify(
    origin + "/fpl/settings",
  )}+'#fpl_code='+encodeURIComponent(c)+'&fpl_state='+encodeURIComponent(s);}catch(e){alert('Could not read the sign-in: '+e.message);}})();`;

const postToExtension =(message: Record<string, unknown>) =>
  window.postMessage({ source: "fp-page", ...message }, window.location.origin);

type ExtensionEvent =
  | { source: "fp-extension"; type: "FP_EXT_PONG"; version?: string }
  | { source: "fp-extension"; type: "FP_LINK_RESULT"; ok: boolean; code?: string; state?: string; error?: string };

const isExtensionEvent = (event: MessageEvent): event is MessageEvent<ExtensionEvent> =>
  event.source === window &&
  event.origin === window.location.origin &&
  !!event.data &&
  event.data.source === "fp-extension";

/** Resolves true if the extension answers a ping within `timeoutMs`. */
export function detectExtension(timeoutMs = 900): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value: boolean) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      resolve(value);
    };
    const onMessage = (event: MessageEvent) => {
      if (isExtensionEvent(event) && event.data.type === "FP_EXT_PONG") finish(true);
    };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(() => finish(false), timeoutMs);
    postToExtension({ type: "FP_EXT_PING" });
  });
}

export type LinkCodeResult =
  | { ok: true; code: string }
  | { ok: false; error: string; cancelled?: boolean };

/**
 * Starts the sign-in via the extension and waits for the code. Gives up
 * after `timeoutMs` (default 10 minutes) so a forgotten tab doesn't hang.
 */
export function requestFplSignIn(pkce: PkcePair, timeoutMs = 10 * 60 * 1000): Promise<LinkCodeResult> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (result: LinkCodeResult) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      resolve(result);
    };
    const onMessage = (event: MessageEvent) => {
      if (!isExtensionEvent(event) || event.data.type !== "FP_LINK_RESULT") return;
      const data = event.data;
      if (data.state !== pkce.state) return; // not our request
      if (data.ok && data.code) return finish({ ok: true, code: data.code });
      if (data.error === "cancelled") return finish({ ok: false, error: "Sign-in was closed before finishing.", cancelled: true });
      finish({ ok: false, error: data.error || "The FPL sign-in did not complete." });
    };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(
      () => finish({ ok: false, error: "The FPL sign-in timed out. Please try again." }),
      timeoutMs,
    );
    postToExtension({ type: "FP_LINK_START", challenge: pkce.challenge, state: pkce.state });
  });
}
