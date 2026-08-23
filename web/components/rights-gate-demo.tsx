"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  CircleAlert,
  Cloud,
  DatabaseZap,
  ExternalLink,
  FileCheck2,
  Globe2,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  X,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { RightsDemoResponse, SeedRightsResponse } from "@/lib/rights-demo";

const regions = [
  ["ke", "Kenya"],
  ["gb", "United Kingdom"],
  ["us", "United States"],
  ["za", "South Africa"],
  ["de", "Germany"],
] as const;

const workflowSteps = [
  { Icon: Cloud, label: "1. Read", detail: "Cloudinary metadata" },
  { Icon: FileCheck2, label: "2. Decide", detail: "Evaluate rights policy" },
  { Icon: LockKeyhole, label: "3. Gate", detail: "Publish or block" },
];

type Scenario = "current" | "expired";

export function RightsGateDemo({
  initialData = null,
  initialError = null,
  adminUrl = null,
}: {
  initialData?: RightsDemoResponse | null;
  initialError?: string | null;
  adminUrl?: string | null;
}) {
  const [region, setRegion] = useState("ke");
  const [scenario, setScenario] = useState<Scenario>("current");
  const [data, setData] = useState<RightsDemoResponse | null>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);
  const [seedResult, setSeedResult] = useState<SeedRightsResponse | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [seedLoading, setSeedLoading] = useState(false);

  const runCheck = useCallback(async (nextRegion: string, nextScenario: Scenario) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/rights/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region: nextRegion, scenario: nextScenario }),
      });
      const payload = await response.json() as RightsDemoResponse & { error?: string };

      if (!response.ok) throw new Error(payload.error ?? "The rights check failed.");
      setData(payload);
    } catch (requestError) {
      setData(null);
      setError(requestError instanceof Error ? requestError.message : "The rights check failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  const passedChecks = useMemo(
    () => data?.checks.filter(({ status }) => status === "pass").length ?? 0,
    [data],
  );
  const isAllowed = data?.result.decision === "allow";

  async function loadTestDrafts() {
    setSeedLoading(true);
    setSeedError(null);

    try {
      const response = await fetch("/api/rights/seed", { method: "POST" });
      const payload = await response.json() as SeedRightsResponse & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "The CMS test drafts could not be loaded.");
      setSeedResult(payload);
    } catch (requestError) {
      setSeedResult(null);
      setSeedError(requestError instanceof Error ? requestError.message : "The CMS test drafts could not be loaded.");
    } finally {
      setSeedLoading(false);
    }
  }

  return (
    <main>
      <section className="border-b bg-[radial-gradient(circle_at_80%_0%,rgba(37,99,235,0.12),transparent_34%)]">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
          <div className="mb-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="grid size-8 place-items-center rounded-lg bg-blue-600 text-white">
                <ShieldCheck aria-hidden="true" className="size-4" />
              </span>
              Media Rights Gate
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" render={<Link href="/docs" />}>
                Project docs
              </Button>
              <Badge variant="outline" className="hidden bg-white/70 sm:inline-flex">Strapi + Cloudinary</Badge>
            </div>
          </div>

          <div className="max-w-3xl">
            <Badge className="mb-4 bg-blue-50 text-blue-700 hover:bg-blue-50">Live DRM governance demo</Badge>
            <h1 className="text-balance text-4xl font-semibold tracking-[-0.045em] sm:text-5xl lg:text-6xl">
              Stop expired media before it goes live.
            </h1>
            <p className="mt-5 max-w-2xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
              Test a Strapi pre-publish gate against rights metadata stored on a real Cloudinary asset.
              Missing, expired, restricted, or unapproved media fails closed.
            </p>
          </div>

          <ol aria-label="Publishing gate workflow" className="mt-9 grid gap-2 sm:grid-cols-3">
            {workflowSteps.map(({ Icon, label, detail }) => (
              <li key={label} className="flex items-center gap-3 rounded-xl border bg-white/80 p-3 shadow-xs">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-muted-foreground">{detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(21rem,0.9fr)]">
          <Card className="gap-0 py-0">
            <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
              {data?.asset.previewUrl ? (
                <Image
                  src={data.asset.previewUrl}
                  alt="Licensed Cloudinary demo asset showing flowers and greenery"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center text-muted-foreground">
                  <Cloud aria-hidden="true" className="size-8" />
                </div>
              )}
              <Badge className="absolute left-4 top-4 bg-white/90 text-foreground shadow-sm hover:bg-white/90">
                Cloudinary rights-managed asset
              </Badge>
            </div>
            <CardContent className="grid gap-5 py-5 sm:grid-cols-2">
              <MetadataValue label="Rights owner" value={data?.metadata.rightsOwner ?? "Checking…"} />
              <MetadataValue label="License reference" value={data?.metadata.licenseReference ?? "Checking…"} mono />
              <MetadataValue label="License window" value={data ? `${data.metadata.licenseStart ?? "—"} to ${data.metadata.licenseExpiration ?? "—"}` : "Checking…"} />
              <MetadataValue label="Allowed regions" value={data?.metadata.allowedRegions.map((value) => value.toUpperCase()).join(", ") ?? "Checking…"} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Pre-publish check</CardTitle>
              <CardDescription>Choose where and when this article should go live.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-2">
                <Label htmlFor="target-region">Target region</Label>
                <Select value={region} onValueChange={(value) => value && setRegion(value)}>
                  <SelectTrigger id="target-region" className="h-10 w-full">
                    <Globe2 aria-hidden="true" />
                    <SelectValue>{regions.find(([value]) => value === region)?.[1]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {regions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="evaluation-date">Evaluation date</Label>
                <Select value={scenario} onValueChange={(value) => value && setScenario(value as Scenario)}>
                  <SelectTrigger id="evaluation-date" className="h-10 w-full">
                    <CalendarClock aria-hidden="true" />
                    <SelectValue>{scenario === "current" ? "Today" : "After license expiration"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="current">Today</SelectItem>
                    <SelectItem value="expired">After license expiration</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button size="lg" className="h-11 w-full bg-blue-600 hover:bg-blue-700" onClick={() => void runCheck(region, scenario)} disabled={loading}>
                {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <ShieldCheck aria-hidden="true" />}
                {loading ? "Checking Cloudinary…" : "Run pre-publish check"}
              </Button>

              <div aria-live="polite">
                {error ? (
                  <Alert variant="destructive">
                    <CircleAlert aria-hidden="true" />
                    <AlertTitle>Publishing blocked</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                ) : data ? (
                  <Alert className={isAllowed ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-red-200 bg-red-50 text-red-950"}>
                    {isAllowed ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
                    <AlertTitle>{isAllowed ? "Cleared to publish" : "Publishing blocked"}</AlertTitle>
                    <AlertDescription className="text-current/75">
                      {isAllowed
                        ? `All ${data.checks.length} rights checks passed for ${data.result.targetRegion}.`
                        : data.result.reasons.map(({ message }) => message).join(" ")}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-5">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2">
              <DatabaseZap aria-hidden="true" className="size-4 text-blue-600" />
              Test the real Strapi publish button
            </CardTitle>
            <CardDescription>
              Load four reusable drafts, then publish each one from Content Manager to verify the gate.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button variant="outline" size="lg" className="h-10" onClick={() => void loadTestDrafts()} disabled={seedLoading}>
                {seedLoading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <DatabaseZap aria-hidden="true" />}
                {seedLoading ? "Loading Cloudinary test data…" : "Load 4 CMS test drafts"}
              </Button>
              {adminUrl ? (
                <a
                  href={adminUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-foreground px-3 text-sm font-medium text-background transition-colors hover:bg-foreground/80"
                >
                  Open Strapi articles <ExternalLink aria-hidden="true" className="size-3.5" />
                </a>
              ) : null}
            </div>

            <div className="mt-4" aria-live="polite">
              {seedError ? (
                <Alert variant="destructive">
                  <CircleAlert aria-hidden="true" />
                  <AlertTitle>Test data was not loaded</AlertTitle>
                  <AlertDescription>{seedError}</AlertDescription>
                </Alert>
              ) : seedResult ? (
                <div>
                  <Alert className="border-blue-200 bg-blue-50 text-blue-950">
                    <Check aria-hidden="true" />
                    <AlertTitle>{seedResult.created} drafts are ready in Strapi</AlertTitle>
                    <AlertDescription className="text-current/75">
                      Open each draft and select Publish. Only the active-license control should succeed.
                    </AlertDescription>
                  </Alert>
                  <div className="mt-3 grid gap-2 md:grid-cols-2">
                    {seedResult.drafts.map((draft) => (
                      <div key={draft.documentId} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                        <div>
                          <p className="text-sm font-medium">{draft.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{draft.expectedReason} · {draft.targetRegion}</p>
                        </div>
                        <Badge className={draft.expected === "allow" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50" : "bg-red-50 text-red-700 hover:bg-red-50"}>
                          {draft.expected}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Production loads the existing fixtures without changing CMS data. Local development creates or refreshes the same four drafts.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="mt-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="outline" className="mb-3"><FileCheck2 aria-hidden="true" /> Live policy evidence</Badge>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">DRM policy decision table</h2>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Live evidence from Cloudinary mapped to the exact rules that own the publishing decision.
              </p>
            </div>
            {data ? (
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge variant="outline">{passedChecks}/{data.checks.length} passed</Badge>
                <Badge variant="outline">Policy {data.result.policyVersion}</Badge>
              </div>
            ) : null}
          </div>

          <Card className="mt-5 min-w-0 max-w-full py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy rule</TableHead>
                  <TableHead>Cloudinary evidence</TableHead>
                  <TableHead className="text-right">Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.checks.map((check) => (
                  <TableRow key={check.rule}>
                    <TableCell className="font-medium">{check.rule}</TableCell>
                    <TableCell className="max-w-xl whitespace-normal text-muted-foreground">{check.evidence}</TableCell>
                    <TableCell className="text-right">
                      <Badge className={check.status === "pass" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50" : "bg-red-50 text-red-700 hover:bg-red-50"}>
                        {check.status === "pass" ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
                        {check.status === "pass" ? "Pass" : "Block"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )) ?? (
                  <TableRow><TableCell colSpan={3}>Run a check to load policy evidence.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Card>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Metric value={data?.checks.length ?? 5} label="Policy controls evaluated" />
            <Metric value={passedChecks} label="Controls passed" />
            <Metric value={data?.result.decision ?? "—"} label="Final Strapi disposition" capitalize />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-muted-foreground sm:px-8 lg:px-10">
          <p>Cloudinary remains the source of truth. Incomplete checks fail closed.</p>
        </div>
      </footer>
    </main>
  );
}

function MetadataValue({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className={`mt-1 font-medium ${mono ? "font-mono text-sm" : ""}`}>{value}</p>
    </div>
  );
}

function Metric({ value, label, capitalize = false }: { value: string | number; label: string; capitalize?: boolean }) {
  return (
    <Card size="sm">
      <CardContent>
        <p className={`text-2xl font-semibold tabular-nums ${capitalize ? "capitalize" : ""}`}>{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}
