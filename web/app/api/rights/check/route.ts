import { NextResponse } from "next/server";

import { checkStrapiRights, RightsServiceError } from "@/lib/server/strapi-rights";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const payload = await checkStrapiRights(body);

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const serviceError = error instanceof RightsServiceError ? error : null;
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json(
      {
        error: serviceError?.message ?? (timedOut
          ? "The CMS rights check timed out. Publishing remains blocked."
          : "The CMS rights check is unavailable. Start Strapi and try again."),
      },
      { status: serviceError?.status ?? 502 },
    );
  }
}
