"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { linkOfficialFplWithCode } from "@/app/lib/api/endpoints";
import { clearPendingLink, loadPendingLink, parseFinishFragment } from "@/app/lib/fpl-link";

/**
 * Completes a bookmark-based link. When the "Finish FPL link" bookmark sends the
 * user back to /fpl/settings#fpl_code=…&fpl_state=…, this exchanges the code (with
 * the verifier saved in this browser) and reports the result. The fragment is
 * removed from the address straight away.
 */
export function useFinishLink(onLinked: () => void | Promise<void>) {
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || typeof window === "undefined") return;
    const found = parseFinishFragment(window.location.hash);
    if (!found) return;
    ran.current = true;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    const pending = loadPendingLink();
    if (!pending) {
      toast.error("No FPL sign-in was started in this browser window, or it took longer than 15 minutes. Click “Sign in to FPL” and try again in this same window.");
      return;
    }
    if (pending.state !== found.state) {
      toast.error("The FPL page you clicked the bookmark on belongs to a different sign-in (you may have clicked “Sign in to FPL” more than once). Click it once, sign in, and use the bookmark straight after.");
      return;
    }

    (async () => {
      try {
        const linked = await linkOfficialFplWithCode({ code: found.code, codeVerifier: pending.verifier });
        clearPendingLink();
        const who = [linked?.managerName, linked?.teamId ? `Team ${linked.teamId}` : null].filter(Boolean).join(", ");
        toast.success(
          who ? `Linked to ${who}. Your picks will now sync automatically.` : "Official FPL account linked!",
        );
        await onLinked();
      } catch (err) {
        clearPendingLink();
        toast.error(err instanceof Error ? err.message : "Could not link your FPL account. Please try again.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
