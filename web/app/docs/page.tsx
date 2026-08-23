import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Database,
  ExternalLink,
  FileCheck2,
  ShieldCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Project Docs | Media Rights Gate",
  description: "How the Strapi, Next.js, and Cloudinary media-rights publishing gate works.",
};

const architecture = [
  {
    icon: FileCheck2,
    title: "Strapi requests publication",
    description: "A Document Service middleware intercepts an article before its draft can go live.",
  },
  {
    icon: Cloud,
    title: "Cloudinary supplies evidence",
    description: "The gate reads the current structured metadata from the referenced Cloudinary asset.",
  },
  {
    icon: ShieldCheck,
    title: "The policy decides",
    description: "License dates, territory, model release, and creative approval are evaluated together.",
  },
  {
    icon: Database,
    title: "Strapi allows or blocks",
    description: "Only an allowed decision continues publication; uncertainty fails closed.",
  },
] as const;

const metadataFields = [
  ["drm_rights_owner", "Who controls the media rights"],
  ["drm_license_reference", "Contract or license identifier"],
  ["drm_license_start", "First licensed calendar date"],
  ["drm_license_expiration", "Final licensed calendar date"],
  ["drm_allowed_regions", "Markets where publication is permitted"],
  ["drm_model_release_status", "Whether depicted people are cleared"],
  ["drm_creative_approval_status", "Whether the creative is approved"],
] as const;

const blockConditions = [
  "Required rights metadata is missing or malformed",
  "The license has not started or has already expired",
  "The article's target region is not licensed",
  "The model release or creative approval is not cleared",
  "Cloudinary cannot be reached or the delivery window cannot be applied",
] as const;

export default function DocsPage() {
  return (
    <main className="min-h-svh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <ShieldCheck aria-hidden="true" className="size-4" />
            </span>
            Media Rights Gate
          </Link>
          <Button variant="outline" render={<Link href="/" />}>
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Back to demo
          </Button>
        </div>
      </header>

      <div className="mx-auto flex max-w-5xl flex-col gap-12 px-5 py-10 sm:px-8 sm:py-14">
        <section className="max-w-3xl">
          <Badge variant="secondary">Project documentation</Badge>
          <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
            A publishing gate for licensed Cloudinary media.
          </h1>
          <p className="mt-5 text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            This project prevents Strapi from publishing an article when its Cloudinary image is expired,
            not yet licensed, restricted in the target region, or missing required approvals.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button render={<Link href="/" />}>
              Open the live demo
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              render={(
                <a
                  href="https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary"
                  target="_blank"
                  rel="noreferrer"
                />
              )}
            >
              View source
              <ExternalLink data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </section>

        <Separator />

        <section aria-labelledby="architecture-title">
          <div className="max-w-2xl">
            <h2 id="architecture-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              How the gate works
            </h2>
            <p className="mt-2 leading-7 text-muted-foreground">
              Cloudinary is the source of truth for media rights. Strapi checks that evidence at the moment of publication.
            </p>
          </div>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {architecture.map(({ icon: Icon, title, description }, index) => (
              <li key={title}>
                <Card className="h-full">
                  <CardHeader>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="grid size-9 place-items-center rounded-lg bg-secondary">
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <Badge variant="outline">Step {index + 1}</Badge>
                    </div>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                  </CardHeader>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Cloudinary rights metadata</CardTitle>
              <CardDescription>Seven reusable structured metadata fields travel with each governed asset.</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <Table className="min-w-xl">
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="px-4">External ID</TableHead>
                    <TableHead className="px-4">Purpose</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {metadataFields.map(([field, purpose]) => (
                    <TableRow key={field}>
                      <TableCell className="px-4 font-mono text-xs">{field}</TableCell>
                      <TableCell className="px-4 text-muted-foreground">{purpose}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Fail-closed rules</CardTitle>
              <CardDescription>Publication proceeds only when every required check passes.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-4">
                {blockConditions.map((condition) => (
                  <li key={condition} className="flex items-start gap-3">
                    <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="leading-6">{condition}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="test-title" className="rounded-xl border bg-background p-5 sm:p-7">
          <Badge variant="outline">Try it yourself</Badge>
          <h2 id="test-title" className="mt-3 text-2xl font-semibold tracking-tight">Verify the policy in four steps</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "Run the pre-publish check for Kenya and today.",
              "Switch the date to after license expiration.",
              "Load the four seeded CMS test drafts.",
              "Open Strapi and try publishing each draft.",
            ].map((instruction, index) => (
              <li key={instruction} className="flex gap-3 text-sm leading-6">
                <Badge variant="secondary">{index + 1}</Badge>
                <span>{instruction}</span>
              </li>
            ))}
          </ol>
        </section>

        <p className="text-sm leading-6 text-muted-foreground">
          This is a technical governance demonstration, not legal advice or a complete digital rights management system.
          Previously downloaded media cannot be recalled, so production systems still need contracts, identity controls,
          audit retention, and an asset-removal process.
        </p>
      </div>
    </main>
  );
}
