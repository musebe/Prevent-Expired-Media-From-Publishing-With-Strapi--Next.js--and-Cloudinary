import "server-only";

import type { RightsDemoResponse, SeedRightsResponse } from "@/lib/rights-demo";

const STRAPI_URL = (process.env.STRAPI_URL ?? "http://127.0.0.1:1337").replace(/\/$/, "");

export class RightsServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "RightsServiceError";
    this.status = status;
  }
}

export async function checkStrapiRights(input: {
  region: string;
  scenario: "current" | "expired";
}): Promise<RightsDemoResponse> {
  const response = await fetch(`${STRAPI_URL}/api/rights-demo/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new RightsServiceError(
      "Publishing remains blocked because the rights check could not complete.",
      response.status,
    );
  }

  return response.json() as Promise<RightsDemoResponse>;
}

export async function seedStrapiRightsDrafts(): Promise<SeedRightsResponse> {
  const response = await fetch(`${STRAPI_URL}/api/rights-demo/seed`, {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) {
    throw new RightsServiceError(
      response.status === 403
        ? "Test-data loading is available only in local development."
        : "The CMS test drafts could not be loaded.",
      response.status,
    );
  }

  return response.json() as Promise<SeedRightsResponse>;
}
