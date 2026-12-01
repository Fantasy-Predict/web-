"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getFplSyncStatus } from "@/app/lib/api/endpoints";

/**
 * Shown on every Fantasy XI page when the user's official FPL link has stopped working,
 * so they hear about it straight away instead of finding out when a change doesn't send.
 * Reading the team from FPL still works without the link; only sending changes needs it.
 */
export function LinkBanner() {
  const pathname = usePathname();
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let active = true;
    getFplSyncStatus()
      .then((s) => {
        if (active) setBroken(Boolean(s?.linked && s?.lastError));
      })
      .catch(() => {
        if (active) setBroken(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  // The Settings page already explains it in detail.
  if (!broken || pathname?.startsWith("/fpl/settings")) return null;

  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <p className="text-xs text-muted-foreground">
        <strong className="text-destructive">Your FPL link stopped working</strong>, so changes you make here are{" "}
        <strong className="text-foreground">not reaching the official site</strong>. Link again to fix it. It takes about a minute, on a computer.{" "}
        <Link href="/fpl/settings" className="font-medium text-primary underline underline-offset-2">
          Fix it in Settings
        </Link>
      </p>
    </div>
  );
}
