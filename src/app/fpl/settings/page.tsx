"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Link2, Link2Off, RefreshCw, Info, Trash2, CheckCircle2, Laptop } from "lucide-react";
import { toast } from "sonner";
import { deleteMyFplTeam, getFplSyncStatus, unlinkOfficialFpl, type FplSyncStatus } from "@/app/lib/api/endpoints";
import { FplShell } from "@/components/layout/fpl-shell";
import { OneClickLink } from "@/components/fpl/one-click-link";
import { useFinishLink } from "@/components/fpl/use-finish-link";
import { IphoneLink, isIosDevice } from "@/components/fpl/bookmark-link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

// Phones: iPhone Safari gets its own bookmark steps; other phones link once on a computer.
function PhoneLink() {
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(isIosDevice()), []);
  return ios ? <IphoneLink /> : <ComputerNote />;
}

function ComputerNote() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
      <Laptop className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="text-xs">
        <p className="font-semibold text-amber-700 dark:text-amber-300">Linking is done once, on a computer</p>
        <p className="mt-1 text-muted-foreground">
          Open this page on a laptop or desktop and follow the steps. After that, everything keeps working on your phone.
        </p>
      </div>
    </div>
  );
}

export default function FplSettingsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<FplSyncStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const refreshStatus = async () => setStatus(await getFplSyncStatus());

  useEffect(() => {
    getFplSyncStatus().then(setStatus).catch(() => null).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsMobile(window.matchMedia("(max-width: 768px)").matches);
  }, []);

  // Finishes a link started with the "Finish FPL link" bookmark.
  useFinishLink(refreshStatus);

  async function handleUnlink() {
    setSubmitting(true);
    try {
      await unlinkOfficialFpl();
      setStatus(prev => prev ? { ...prev, linked: false, enabled: false, lastAt: null, lastSuccessAt: null, lastError: null } : prev);
      toast.success("Official FPL account unlinked");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to unlink");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteMyFplTeam();
      toast.success("FPL team deleted. Set up a new one to start over.");
      router.push("/fpl/setup");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete FPL team");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FplShell title="FPL Settings">
      <Card className="mb-5">
        <CardContent className="py-6">
          <div className="mb-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <RefreshCw className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold">Official FPL Sync</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Keep this team the same as your team on the official Fantasy Premier League site.
              </p>
            </div>
          </div>

          {loading ? (
            <Skeleton className="h-24 w-full rounded-xl" />
          ) : !status?.hasImportId ? (
            <div className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
              <p>Official FPL sync requires an imported team.</p>
              <p className="mt-1">Go to <strong>Setup</strong> and import your team using your FPL Team ID to enable this feature.</p>
            </div>
          ) : status.linked ? (
            <div className="space-y-4">
              {!status.lastError && (
                <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 px-4 py-3">
                  <Link2 className="h-5 w-5 text-success" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-success">Official FPL linked</p>
                    <p className="text-xs text-muted-foreground">
                      {status.lastSuccessAt
                        ? `Last successful sync: ${new Date(status.lastSuccessAt).toLocaleString()}`
                        : status.lastAt
                        ? `Last sync: ${new Date(status.lastAt).toLocaleString()}`
                        : "Linked — first sync will run on your next page load."}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Changes on either site show up on the other: lineup, captain, transfers and chips.
                    </p>
                  </div>
                </div>
              )}

              {status.lastError && (
                <>
                  <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-destructive">Sync is not working</p>
                      <p className="mt-1 text-xs text-muted-foreground">{status.lastError}</p>
                      {status.lastAt && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Last tried: {new Date(status.lastAt).toLocaleString()}
                          {status.lastSuccessAt && <> · Last good: {new Date(status.lastSuccessAt).toLocaleString()}</>}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-muted-foreground">
                        Signing in to FPL again fixes this. {isMobile ? "Do it once from a computer." : "Use the steps below."}
                      </p>
                    </div>
                  </div>
                  {isMobile ? <PhoneLink /> : <OneClickLink onLinked={refreshStatus} />}
                </>
              )}

              {confirmUnlink ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Changes you make here will stop being sent to the official FPL site. Your lineup will still be read from FPL.
                      Linking again needs a computer.
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      className="flex-1"
                      disabled={submitting}
                      onClick={async () => {
                        await handleUnlink();
                        setConfirmUnlink(false);
                      }}
                    >
                      {submitting ? "Unlinking…" : "Yes, unlink"}
                    </Button>
                    <Button variant="outline" className="flex-1" disabled={submitting} onClick={() => setConfirmUnlink(false)}>
                      Keep linked
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="outline" className="w-full" onClick={() => setConfirmUnlink(true)} disabled={submitting}>
                  <Link2Off className="mr-2 h-4 w-4" />
                  Unlink Official FPL Account
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 px-4 py-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <div className="text-xs">
                  <p className="text-sm font-semibold text-success">Already reading your team from FPL</p>
                  <p className="mt-1 text-muted-foreground">
                    No login needed. After each deadline your lineup, captain, chip, transfer cost and points are copied from the official site automatically.
                    {status.publicSyncAt
                      ? ` Last read: ${new Date(status.publicSyncAt).toLocaleString()}.`
                      : " The first read happens when you open Points or Pick Team."}
                  </p>
                </div>
              </div>

              <div className="flex gap-2.5 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">Link your FPL account</strong>{" "}
                  to go two ways: the lineup, captain, transfers and chips you set here are also
                  sent to the official site, and transfers you make there show here before the deadline. You sign in on FPL&apos;s own page; we never see your password.
                </span>
              </div>

              {isMobile ? <PhoneLink /> : <OneClickLink onLinked={refreshStatus} />}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/30">
        <CardContent className="py-6">
          <div className="mb-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10">
              <Trash2 className="h-5 w-5 text-destructive" />
            </div>
            <div className="flex-1">
              <p className="font-semibold">Delete FPL team</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Permanently delete your Fantasy XI team for the current season. You can start fresh afterwards by importing or building a new squad. This does not affect your Fan Predictor account, wallet, or prediction pool history.
              </p>
            </div>
          </div>

          {confirmDelete ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  This will permanently remove your squad, your saved picks, your transfers and your private FPL league memberships for the current season. It cannot be undone.
                </span>
              </div>
              <div className="flex gap-2">
                <Button variant="destructive" className="flex-1" disabled={deleting} onClick={handleDelete}>
                  {deleting ? "Deleting…" : "Yes, delete my FPL team"}
                </Button>
                <Button variant="outline" className="flex-1" disabled={deleting} onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="outline"
              className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete my FPL team
            </Button>
          )}
        </CardContent>
      </Card>
    </FplShell>
  );
}
