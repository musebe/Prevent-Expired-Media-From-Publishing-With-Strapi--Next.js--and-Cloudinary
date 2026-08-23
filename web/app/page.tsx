import { RightsGateDemo } from "@/components/rights-gate-demo";
import type { RightsDemoResponse } from "@/lib/rights-demo";
import { checkStrapiRights } from "@/lib/server/strapi-rights";
import { connection } from "next/server";

export default async function Home() {
  await connection();
  let initialData: RightsDemoResponse | null = null;
  let initialError: string | null = null;
  const adminUrl = process.env.STRAPI_ADMIN_URL ??
    (process.env.NODE_ENV === "development"
      ? "http://localhost:1337/admin/content-manager/collection-types/api::article.article"
      : null);

  try {
    initialData = await checkStrapiRights({ region: "ke", scenario: "current" });
  } catch {
    initialError = "The CMS rights check is unavailable. Start Strapi and try again.";
  }

  return <RightsGateDemo initialData={initialData} initialError={initialError} adminUrl={adminUrl} />;
}
