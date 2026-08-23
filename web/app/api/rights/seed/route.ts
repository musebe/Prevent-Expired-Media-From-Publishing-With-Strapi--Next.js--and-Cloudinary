import { NextResponse } from "next/server";

import { RightsServiceError, seedStrapiRightsDrafts } from "@/lib/server/strapi-rights";

export async function POST() {
  try {
    const payload = await seedStrapiRightsDrafts();
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const serviceError = error instanceof RightsServiceError ? error : null;
    return NextResponse.json(
      { error: serviceError?.message ?? "The CMS test drafts could not be loaded." },
      { status: serviceError?.status ?? 502 },
    );
  }
}
