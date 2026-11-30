"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  buildFplAuthorizeUrl,
  createPkcePair,
  finishBookmarklet,
  savePendingLink,
} from "@/app/lib/fpl-link";

/** True on iPhone / iPad Safari (iPadOS reports as a Mac with touch). */
export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * iPhone version. Safari on iPhone can't drag a button to a bookmarks bar, but it CAN
 * run a saved bookmark on the page you're looking at. So: copy the bookmark code, save
 * any page as a bookmark, paste the code into that bookmark's address, then use it on
 * the FPL page after signing in. Same flow and same code as the desktop bookmark.
 */
export function IphoneLink() {
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    setCode(finishBookmarklet(window.location.origin));
  }, []);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast.error("Couldn't copy automatically. Press and hold the box below, choose Select All, then Copy.");
    }
  }

  async function startSignIn() {
    try {
      const pkce = await createPkcePair();
      savePendingLink(pkce);
      const win = window.open(buildFplAuthorizeUrl(pkce), "_blank");
      if (!win) {
        toast.error("Safari blocked the new tab. Allow pop-ups for this site and try again.");
        return;
      }
      setOpened(true);
    } catch {
      toast.error("Could not start the FPL sign-in in this browser.");
    }
  }

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      <p className="text-sm font-semibold text-primary">Link on iPhone (Safari)</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Do this once in <strong className="text-foreground">Safari</strong> (not inside another app&apos;s browser). You sign in on FPL&apos;s own page,{" "}
        <strong className="text-foreground">we never see your password</strong>.
      </p>
      <ol className="mt-3 space-y-3 text-xs text-muted-foreground">
        <li>
          <strong className="text-foreground">Step 1.</strong> Copy the bookmark code:
          <div className="mt-2">
            <Button type="button" size="sm" variant="outline" onClick={copyCode}>
              {copied ? "Copied ✓" : "Copy bookmark code"}
            </Button>
          </div>
        </li>
        <li>
          <strong className="text-foreground">Step 2.</strong> Tap the Share button in Safari → <em>Add Bookmark</em> → name it{" "}
          <em>Finish FPL link</em> → Save. Then tap the Bookmarks icon (open book) → <em>Edit</em> → tap <em>Finish FPL link</em> →
          delete its address, paste the code you copied → <em>Done</em>.
        </li>
        <li>
          <strong className="text-foreground">Step 3.</strong> Sign in to FPL the normal way. Open the FPL site, sign in, and wait until you see your team. Skip this if you&apos;re already signed in.
          <div className="mt-2">
            <Button type="button" size="sm" variant="outline" asChild>
              <a href="https://fantasy.premierleague.com/" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                Open FPL and sign in
              </a>
            </Button>
          </div>
        </li>
        <li>
          <strong className="text-foreground">Step 4.</strong> Come back to this page and tap the button below. FPL opens and should bounce straight back, with no password screen:
          <div className="mt-2">
            <Button type="button" size="sm" variant="outline" onClick={startSignIn}>
              <ExternalLink className="mr-2 h-3.5 w-3.5" />
              {opened ? "Try the link again" : "Link my FPL account"}
            </Button>
          </div>
        </li>
        <li>
          <strong className="text-foreground">Step 5.</strong> On that FPL page, tap the Bookmarks icon and tap{" "}
          <em>Finish FPL link</em>. You land back here, linked. Don&apos;t refresh the FPL page first.
        </li>
      </ol>
      <details className="mt-3 text-[11px] text-muted-foreground">
        <summary className="cursor-pointer">Copy button not working?</summary>
        <textarea
          readOnly
          value={code}
          onFocus={(e) => e.currentTarget.select()}
          className="mt-2 h-20 w-full rounded-lg border border-border bg-background p-2 font-mono text-[10px]"
        />
      </details>
    </div>
  );
}

/**
 * Link without the extension (desktop browsers). Three small steps: save the
 * "Finish FPL link" bookmark once, sign in on FPL's own page, click the bookmark.
 * We never see the FPL password.
 */
export function BookmarkLink() {
  const bookmarkRef = useRef<HTMLAnchorElement>(null);
  const [opened, setOpened] = useState(false);

  // React blocks javascript: URLs in href, so set it on the DOM node directly.
  useEffect(() => {
    bookmarkRef.current?.setAttribute("href", finishBookmarklet(window.location.origin));
  }, []);

  async function startSignIn() {
    try {
      const pkce = await createPkcePair();
      savePendingLink(pkce);
      const win = window.open(buildFplAuthorizeUrl(pkce), "_blank");
      if (!win) {
        toast.error("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
        return;
      }
      setOpened(true);
    } catch {
      toast.error("Could not start the FPL sign-in in this browser. Try a current version of Chrome, Edge or Firefox.");
    }
  }

  return (
    <ol className="mt-3 space-y-3 text-xs text-muted-foreground">
      <li>
        <p>
          <strong className="text-foreground">Step 1 (once only).</strong> Show your bookmarks bar
          (<kbd className="rounded bg-background px-1.5 py-0.5 font-mono">Ctrl</kbd>+
          <kbd className="rounded bg-background px-1.5 py-0.5 font-mono">Shift</kbd>+
          <kbd className="rounded bg-background px-1.5 py-0.5 font-mono">B</kbd>, or{" "}
          <kbd className="rounded bg-background px-1.5 py-0.5 font-mono">⌘</kbd>+
          <kbd className="rounded bg-background px-1.5 py-0.5 font-mono">Shift</kbd>+
          <kbd className="rounded bg-background px-1.5 py-0.5 font-mono">B</kbd> on Mac), then drag this button onto it:
        </p>
        <div className="mt-2 ml-5">
          <a
            ref={bookmarkRef}
            href="#"
            onClick={(e) => {
              e.preventDefault();
              toast.info("Drag this button up to your bookmarks bar — don't just click it.");
            }}
            draggable
            title="Drag me to your bookmarks bar"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-primary/90"
          >
            <Link2 className="h-3.5 w-3.5" />
            Finish FPL link
          </a>
        </div>
      </li>
      <li>
        <p>
          <strong className="text-foreground">Step 2.</strong>{" "}
          Sign in to FPL the normal way. Open the FPL site, sign in, and wait until you see your team. Skip this if you&apos;re already signed in.
        </p>
        <Button type="button" size="sm" variant="outline" className="mt-2 ml-5" asChild>
          <a href="https://fantasy.premierleague.com/" target="_blank" rel="noopener noreferrer">
            <ExternalLink className="mr-2 h-3.5 w-3.5" />
            Open FPL and sign in
          </a>
        </Button>
      </li>
      <li>
        <p>
          <strong className="text-foreground">Step 3.</strong>{" "}
          Come back to this page and click the button below. FPL opens in a new tab and should bounce straight back, with no password screen:
        </p>
        <Button type="button" size="sm" variant="outline" className="mt-2 ml-5" onClick={startSignIn}>
          <ExternalLink className="mr-2 h-3.5 w-3.5" />
          {opened ? "Try the link again" : "Link my FPL account"}
        </Button>
      </li>
      <li>
        <p>
          <strong className="text-foreground">Step 4.</strong> On that new FPL tab, click the{" "}
          <em>Finish FPL link</em>{" "}
          bookmark right away. You land back here, linked. Don&apos;t refresh the FPL tab first. If it says it can&apos;t match the sign-in, go back to Step 3 and click the button once.
        </p>
      </li>
    </ol>
  );
}
