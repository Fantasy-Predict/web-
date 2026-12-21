"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "../../../../components/ui/card";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { Label } from "../../../../components/ui/label";
import { Textarea } from "../../../../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../../components/ui/select";
import { cn } from "../../../lib/utils";
import { createPool, getUserCompetitions, type UserCompetition } from "../../../lib/api/endpoints";

type PrizeSlot = { position: number; percentage: number };

const schema = z.object({
  name: z.string().trim().min(3, "Pool name must be at least 3 characters").max(60),
  competition: z.string().min(1, "Select a competition"),
  poolType: z.enum(["free", "monetized"]),
  entryFee: z.coerce.number().optional(),
  maxPlayers: z.coerce.number().min(2, "At least 2 players").max(1000),
  privacy: z.string().min(1),
  poolFor: z.string().min(1, "Select who the pool is for"),
  prizeType: z.string().min(1, "Select prize type"),
  introduction: z.string().max(1000, "Introduction must be under 1000 characters").optional(),
}).refine((data) => {
  if (data.poolType === "monetized") {
    return data.entryFee !== undefined && data.entryFee > 0;
  }
  return true;
}, {
  message: "Entry fee is required for monetized pools",
  path: ["entryFee"],
});

const POOL_FOR_OPTIONS = [
  { value: "office", label: "Office pool" },
  { value: "friends-family", label: "Friends / family" },
  { value: "open", label: "Open pool - anyone is welcome!" },
  { value: "media-blog", label: "Media / blog" },
  { value: "business", label: "Business / competition" },
  { value: "other", label: "Other" },
];

const PRIZE_OPTIONS = [
  { value: "fun", label: "It's just for fun" },
  { value: "prizes", label: "There are prizes" },
];

export default function CreatePoolPage() {
  const router = useRouter();
  const [competitions, setCompetitions] = useState<UserCompetition[]>([]);
  const [values, setValues] = useState({
    name: "",
    competition: "Premier League",
    poolType: "free" as "free" | "monetized",
    entryFee: "",
    maxPlayers: "20",
    privacy: "private",
    poolFor: "",
    prizeType: "fun",
    introduction: "",
  });
  const [prizeSlots, setPrizeSlots] = useState<PrizeSlot[]>([
    { position: 1, percentage: 60 },
    { position: 2, percentage: 30 },
  ]);
  // How long the pool runs (same idea as Fantasy XI leagues): the whole season, a payout every
  // matchday, or a fixed run of matchdays.
  const [duration, setDuration] = useState<"season" | "weekly" | "fixed">("season");
  const [matchdayCount, setMatchdayCount] = useState("3");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [invite, setInvite] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const totalPct = prizeSlots.reduce((s, p) => s + (Number(p.percentage) || 0), 0);

  function addSlot() {
    setPrizeSlots(prev => [...prev, { position: prev.length + 1, percentage: 0 }]);
  }

  function removeSlot(idx: number) {
    setPrizeSlots(prev =>
      prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, position: i + 1 }))
    );
  }

  function updateSlotPct(idx: number, val: string) {
    setPrizeSlots(prev =>
      prev.map((s, i) => (i === idx ? { ...s, percentage: Number(val) || 0 } : s))
    );
  }

  useEffect(() => {
    getUserCompetitions()
      .then((list) => {
        if (list.length > 0) {
          setCompetitions(list);
          setValues((v) => ({ ...v, competition: list[0]._id }));
        }
      })
      .catch(() => {});
  }, []);

  function set(key: keyof typeof values, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function setPoolType(type: "free" | "monetized") {
    setValues((v) => ({ 
      ...v, 
      poolType: type,
      entryFee: type === "free" ? "" : v.entryFee,
    }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = String(issue.path[0]);
        if (!next[path]) {
          next[path] = issue.message;
        }
      }
      setErrors(next);
      return;
    }
    if (duration === "fixed") {
      const n = Number(matchdayCount);
      if (!Number.isInteger(n) || n < 1 || n > 38) {
        setErrors({ duration: "Enter how many matchdays the pool runs (1 to 38)" });
        return;
      }
    }
    // Monetized pools: validate custom prize split (weekly pools pay each matchday's winner instead)
    if (parsed.data.poolType === "monetized" && duration !== "weekly") {
      const activeSlots = prizeSlots.filter(s => s.percentage > 0);
      if (activeSlots.length === 0) {
        toast.error("Set at least one prize position");
        return;
      }
      if (totalPct > 90) {
        toast.error("Prize distribution total must not exceed 90% (platform takes 10%)");
        return;
      }
    }
    setErrors({});
    setLoading(true);
    void submitPool(parsed.data);
  }

  async function submitPool(data: z.infer<typeof schema>) {
    try {
      const isMonetized = data.poolType === "monetized";
      const created = await createPool({
        name: data.name,
        description: data.introduction || "A fantasy football pool",
        privacy: data.privacy,
        competition: data.competition,
        maxMembers: data.maxPlayers,
        config: {
          amount: isMonetized ? data.entryFee ?? 0 : 0,
          paid: isMonetized,
        },
        poolType: duration,
        ...(duration === "fixed" ? { matchdayCount: Number(matchdayCount) } : {}),
        ...(isMonetized && duration !== "weekly"
          ? { prizeDistribution: prizeSlots.filter(s => s.percentage > 0) }
          : {}),
      });
      toast.success("Pool created");
      router.push("/dashboard/pools");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create your pool");
    } finally {
      setLoading(false);
    }
  }

  const isMonetized = values.poolType === "monetized";

  return (
    <AppShell title="Create a pool" description="You can invite players as soon as the pool is created.">
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Form Card */}
        <Card className="gap-0 p-4 sm:p-6 shadow-[var(--shadow-card)]">
          <form className="grid gap-4 sm:gap-5" onSubmit={submit} noValidate>
            {/* Pool Name */}
            <Field label="Pool name" error={errors.name}>
              <Input 
                value={values.name} 
                onChange={(e) => set("name", e.target.value)} 
                placeholder="e.g. Office Rivals"
                className="w-full"
              />
            </Field>

            {/* Pool Type – Free vs Monetized */}
            <Field label="Pool type" error={errors.poolType}>
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setPoolType("free")}
                    className={cn(
                      "w-full sm:flex-1 rounded-xl border px-4 py-3 text-sm font-semibold transition-all",
                      values.poolType === "free"
                        ? "border-primary bg-primary text-primary-foreground shadow-[0_0_20px_rgba(29,78,216,0.2)]"
                        : "border-border bg-background hover:bg-accent hover:border-primary/30"
                    )}
                  >
                    Free Pool
                  </button>
                  <button
                    type="button"
                    onClick={() => setPoolType("monetized")}
                    className={cn(
                      "w-full sm:flex-1 rounded-xl border px-4 py-3 text-sm font-semibold transition-all",
                      values.poolType === "monetized"
                        ? "border-gold bg-gold text-navy shadow-[0_0_20px_rgba(244,180,0,0.2)]"
                        : "border-border bg-background hover:bg-accent hover:border-gold/30"
                    )}
                  >
                    Monetized Pool
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {values.poolType === "free" 
                    ? "Free pools have no entry fees. Perfect for playing with friends." 
                    : "Monetized pools have entry fees. The platform takes 10% and the remaining 90% goes to winners."}
                </p>
              </div>
            </Field>

            {/* How long the pool runs */}
            <Field label="How long does the pool run?" error={errors.duration}>
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  {([
                    ["season", "Full season", "One table for the whole season."],
                    ["weekly", "Weekly", "The top scorer of each matchday wins that matchday's share."],
                    ["fixed", "Fixed length", "A set number of matchdays, then it ends."],
                  ] as const).map(([key, title, text]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDuration(key)}
                      className={cn(
                        "flex flex-col rounded-xl border p-3 text-left transition-all",
                        duration === key ? "border-primary bg-primary/10" : "border-border bg-background hover:bg-accent",
                      )}
                    >
                      <span className={cn("text-sm font-semibold", duration === key && "text-primary")}>{title}</span>
                      <span className="mt-1 text-[11px] leading-snug text-muted-foreground">{text}</span>
                    </button>
                  ))}
                </div>
                {duration === "fixed" && (
                  <div className="flex flex-wrap items-center gap-2">
                    {["1", "2", "3"].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMatchdayCount(n)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-semibold",
                          matchdayCount === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-accent",
                        )}
                      >
                        {n} {n === "1" ? "matchday" : "matchdays"}
                      </button>
                    ))}
                    <Input
                      inputMode="numeric"
                      value={matchdayCount}
                      onChange={(e) => setMatchdayCount(e.target.value.replace(/\D/g, ""))}
                      className="w-24"
                      aria-label="Number of matchdays"
                    />
                    <span className="text-xs text-muted-foreground">matchdays (you choose)</span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {duration === "season"
                    ? "Every prediction made in the pool counts for the whole season."
                    : "It starts at the next matchday that has not kicked off yet. Only predictions for its matchdays count, and members cannot predict outside them."}
                  {duration === "weekly" && isMonetized
                    ? " The prize pool is shared equally across the matchdays: the top scorer of each matchday is paid straight away (ties split it)."
                    : ""}
                  {duration === "fixed" && isMonetized
                    ? " The winners are paid by your prize split once the last matchday is scored."
                    : ""}
                </p>
              </div>
            </Field>

            {/* WHO IS THE POOL FOR? */}
            <Field label="Who is the pool for?" error={errors.poolFor}>
              <Select value={values.poolFor} onValueChange={(v) => set("poolFor", v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select who this pool is for" />
                </SelectTrigger>
                <SelectContent>
                  {POOL_FOR_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* ANYTHING TO WIN? */}
            <Field label="Anything to win?" error={errors.prizeType}>
              <div className="flex flex-col sm:flex-row gap-3">
                {PRIZE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => set("prizeType", option.value)}
                    className={cn(
                      "w-full sm:flex-1 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all",
                      values.prizeType === option.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background hover:bg-accent"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </Field>

            {/* INTRODUCTION */}
            <Field label="Introduction" error={errors.introduction}>
              <Textarea
                value={values.introduction}
                onChange={(e) => set("introduction", e.target.value)}
                placeholder="Tell members about your pool..."
                className="h-24 resize-none w-full"
                maxLength={1000}
              />
              <p className="text-xs text-muted-foreground text-right">
                {values.introduction.length}/1000 characters
              </p>
            </Field>

            {/* Sport & Competition */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <Field label="Sport" error={undefined}>
                <Input value="Football" disabled className="w-full" />
              </Field>
              <Field label="Competition" error={errors.competition}>
                <Select value={values.competition} onValueChange={(v) => set("competition", v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {competitions.length > 0 ? (
                      competitions.map((c) => (
                          <SelectItem key={c._id} value={c._id}>
                            {c.name}
                          </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="_default">Premier League</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            {/* Entry Fee & Max Players */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {isMonetized ? (
                <Field label="Entry fee per player (NGN)" error={errors.entryFee}>
                  <Input
                    inputMode="numeric"
                    value={values.entryFee}
                    onChange={(e) => set("entryFee", e.target.value.replace(/\D/g, ""))}
                    placeholder="e.g. 2000"
                    className="w-full"
                  />
                </Field>
              ) : (
                <Field label="Entry fee" error={undefined}>
                  <Input value="Free" disabled className="w-full text-green-600 font-semibold" />
                </Field>
              )}
              <Field label="Maximum players" error={errors.maxPlayers}>
                <Input
                  inputMode="numeric"
                  value={values.maxPlayers}
                  onChange={(e) => set("maxPlayers", e.target.value.replace(/\D/g, ""))}
                  className="w-full"
                />
              </Field>
            </div>

            {/* Platform Fee Notice */}
            {isMonetized && (
              <div className="rounded-xl border border-gold/30 bg-gold/5 p-3 sm:p-4 text-sm">
                <p className="font-semibold text-gold">Platform Fee: 10%</p>
                <p className="text-muted-foreground text-xs sm:text-sm">
                  The platform takes 10% of the total entry fees. The remaining 90% goes to pool 
                  winners based on your prize distribution settings.
                </p>
                {values.entryFee && values.maxPlayers && (
                  <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
                    <p>Entry fee: ₦{parseInt(values.entryFee || "0").toLocaleString()} × {values.maxPlayers} players = 
                    ₦{(parseInt(values.entryFee || "0") * parseInt(values.maxPlayers || "0")).toLocaleString()} total</p>
                    <p><span className="text-gold">Platform fee (10%):</span> ₦{Math.round(parseInt(values.entryFee || "0") * parseInt(values.maxPlayers || "0") * 0.1).toLocaleString()}</p>
                    <p><span className="text-green-600 dark:text-green-400">Prize pool (90%):</span> ₦{Math.round(parseInt(values.entryFee || "0") * parseInt(values.maxPlayers || "0") * 0.9).toLocaleString()}</p>
                  </div>
                )}
              </div>
            )}

            {/* Privacy */}
            <Field label="Privacy" error={errors.privacy}>
              <Select value={values.privacy} onValueChange={(v) => set("privacy", v)}>
                <SelectTrigger className="w-full sm:w-1/2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="private">Private — invite only</SelectItem>
                  <SelectItem value="public">Public — anyone can join</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            {/* Prize distribution — monetized pools set custom per-position splits,
                capped at 90% total since the platform takes 10%. */}
            {isMonetized && duration !== "weekly" && (
              <div className="grid gap-3 rounded-xl border border-gold/20 bg-gold/5 p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Prize distribution</Label>
                  <span className={cn("text-xs font-medium", totalPct > 90 ? "text-destructive" : "text-muted-foreground")}>
                    {totalPct}% / 90% max
                  </span>
                </div>
                <p className="-mt-1 text-xs text-muted-foreground">
                  Set the percentage each finishing position gets. You decide how to split the 90% winners' pool between your members.
                </p>
                {prizeSlots.map((slot, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-sm text-muted-foreground">
                      {idx === 0 ? "1st" : idx === 1 ? "2nd" : idx === 2 ? "3rd" : `${idx + 1}th`}
                    </span>
                    <div className="relative flex-1">
                      <Input
                        type="number"
                        min={0}
                        max={90}
                        step={1}
                        value={slot.percentage || ""}
                        onChange={(e) => updateSlotPct(idx, e.target.value)}
                        placeholder="0"
                        className="pr-8"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                    </div>
                    {prizeSlots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSlot(idx)}
                        className="rounded p-1 text-muted-foreground hover:text-destructive"
                        aria-label="Remove position"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
                {prizeSlots.length < 10 && (
                  <button
                    type="button"
                    onClick={addSlot}
                    className="flex items-center gap-1 text-xs text-gold hover:underline"
                  >
                    <Plus className="h-3 w-3" /> Add position
                  </button>
                )}
              </div>
            )}

            <Button type="submit" size="lg" disabled={loading || !values.name || !values.competition || !values.poolFor} className="w-full sm:w-auto">
              {loading ? "Creating pool…" : "Create pool"}
            </Button>
          </form>
        </Card>

        {/* Invitation Link Card */}
        <Card className="gap-0 self-start p-4 sm:p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-base font-semibold">Invitation link</h2>
          {invite ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                Share this link with players. It expires when the pool fills up.
              </p>
              <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-xs break-all">{invite}</p>
              <Button
                className="mt-4 w-full sm:w-auto"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(invite);
                  toast.success("Invitation link copied");
                }}
              >
                Copy link
              </Button>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Your invitation link is generated as soon as the pool is created.
            </p>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
