# Prevent Expired Media From Publishing With Strapi, Next.js, and Cloudinary

A headless CMS can stop expired licensed media from publishing by intercepting the server-side publish operation, reading the asset's current rights metadata from Cloudinary, and continuing only when every license, territory, release, and approval rule passes. The same gate should also apply a delivery access window so an image that is valid today does not remain public after its license expires.

This tutorial builds that control with Strapi 5, Next.js, Cloudinary structured metadata, the Cloudinary Admin API, and time-limited media access.

- [Try the live media-rights gate](https://cloudinary-media-rights-gate.vercel.app/)
- [Explore the complete GitHub repository](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary)
- [Read the focused project documentation](https://cloudinary-media-rights-gate.vercel.app/docs)

The result is a technical governance layer, not a legal determination. Your policy still needs to reflect the contracts, markets, release requirements, and approval process used by your organization.

## What you will build

The project makes Cloudinary the source of truth for media rights and puts a fail-closed decision directly in Strapi's publish path:

```text
Strapi editor selects Publish
  -> Document Service middleware loads the draft and hero image
  -> Cloudinary Admin API returns current structured metadata
  -> shared rights policy evaluates dates, region, and approvals
       -> block: cancel publication and explain every failed rule
       -> allow: apply the Cloudinary license access window
  -> Strapi publication continues
```

A small Next.js application exposes the same policy as an interactive demo. It also loads four reusable Strapi drafts backed by real Cloudinary assets: active, expired, region-restricted, and approval-pending.

## Why media rights need a publish-time gate

An image can be technically valid and still be unusable for a specific publication. Its license may not have started, may have expired, may exclude the target market, or may require an approval that is still pending.

Storing a Cloudinary URL in the CMS does not answer those questions. Copying a license date into the article record is also fragile because the CMS copy can drift from the asset's current rights record.

The gate in this tutorial uses two complementary controls:

| Control | When it runs | What it prevents |
| --- | --- | --- |
| Strapi publish middleware | When an editor publishes | A noncompliant asset from entering a live article |
| Cloudinary access window | When the media URL is requested | Public delivery before the license starts or after it ends |

Cloudinary documents structured metadata as typed, programmable fields attached to assets. Its digital-rights guidance also describes asset expiration and scheduled access as rights-management controls. See [Cloudinary structured metadata](https://cloudinary.com/documentation/structured_metadata) and [Cloudinary digital rights management](https://cloudinary.com/documentation/dam_admin_digital_rights_management).

## Prerequisites

You need:

- Node.js 22 through 24. This repository recommends Node.js 24.
- npm.
- A Cloudinary account and product environment.
- A local Strapi administrator account, created the first time the CMS starts.

The project uses Strapi 5 with Draft & Publish, Next.js 16, React 19, the official Strapi Cloudinary upload provider, the Cloudinary Node.js SDK, and Vitest.

Cloudinary access control is available across Cloudinary accounts, but token-authenticated delivery outside a public access window requires a qualifying plan and account configuration. The public license window used by this tutorial does not require the browser to receive an API secret. Review the current [Cloudinary media access-control requirements](https://cloudinary.com/documentation/control_access_to_media) for your product environment.

## Step 1: Clone and configure the project

Clone the finished application and install its workspaces:

```bash
git clone https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary.git
cd Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary
npm install
```

Create the local Strapi environment file:

```bash
cp cms/.env.example cms/.env
openssl rand -base64 32
```

Run the random-value command for every Strapi secret. Then add your Cloudinary credentials to `cms/.env`:

```dotenv
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
DEMO_CLOUDINARY_PUBLIC_ID=media-rights-gate/licensed-campaign
```

Keep the API secret on the server. Do not prefix it with `NEXT_PUBLIC_`, expose it to a Client Component, or commit `cms/.env`.

The complete local configuration is documented in the repository's [environment template](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/cms/.env.example).

## Step 2: Define reusable digital-rights metadata

The policy needs stable field identifiers that code and asset managers can share. This project defines seven Cloudinary structured metadata fields:

| External ID | Type | Purpose | Example |
| --- | --- | --- | --- |
| `drm_rights_owner` | Text | Rights holder or licensor | `Example Studio` |
| `drm_license_reference` | Text | Contract or license identifier | `LIC-2026-1042` |
| `drm_license_start` | Date | First licensed calendar date | `2026-08-01` |
| `drm_license_expiration` | Date | Final licensed calendar date | `2026-08-30` |
| `drm_allowed_regions` | Multi-select | Markets in which the asset may appear | `ke`, `gb`, `us` |
| `drm_model_release_status` | Single-select | Whether a required model release is cleared | `approved` |
| `drm_creative_approval_status` | Single-select | Whether the creative is approved | `approved` |

The shared schema keeps these IDs in one package:

```typescript
export const RIGHTS_FIELD_IDS = {
  owner: "drm_rights_owner",
  reference: "drm_license_reference",
  startsOn: "drm_license_start",
  expiresOn: "drm_license_expiration",
  regions: "drm_allowed_regions",
  modelRelease: "drm_model_release_status",
  creativeApproval: "drm_creative_approval_status",
} as const;
```

Read the complete [rights metadata schema](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/packages/rights-policy/src/schema.ts). It also declares controlled region and approval values so typos cannot silently create new policy states.

Cloudinary supports typed fields, list data sources, validation, defaults, and mandatory values. This tutorial leaves the fields non-mandatory at the Cloudinary schema level because the fail-closed policy demonstrates how missing evidence is handled. In a production workflow, making high-confidence fields mandatory can improve data quality before an asset reaches the CMS.

## Step 3: Provision the Cloudinary schema

Run the idempotent setup command once for the Cloudinary product environment:

```bash
npm run cloudinary:setup
```

The setup script reads existing field definitions and creates only the missing ones:

```javascript
const response = await cloudinary.api.list_metadata_fields();
const existingIds = new Set(
  response.metadata_fields.map((field) => field.external_id),
);

for (const field of rightsMetadataFields) {
  if (existingIds.has(field.external_id)) continue;
  await cloudinary.api.add_metadata_field(field);
}
```

See the complete [Cloudinary provisioning script](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/scripts/provision-cloudinary-metadata.mjs).

To verify the result, open **Settings** in the Cloudinary Console, choose **Manage Structured Metadata**, and confirm that all seven `drm_*` fields exist. Asset editors can then populate the fields from an asset's metadata panel or through an authenticated API workflow.

## Step 4: Store Strapi media in Cloudinary

Strapi's media record needs a Cloudinary locator, but Cloudinary remains authoritative for rights evidence. Configure the official upload provider in `cms/config/plugins.ts`:

```typescript
upload: {
  config: {
    provider: "cloudinary",
    providerOptions: {
      cloud_name: env("CLOUDINARY_CLOUD_NAME"),
      api_key: env("CLOUDINARY_API_KEY"),
      api_secret: env("CLOUDINARY_API_SECRET"),
      secure: true,
    },
  },
},
```

The [full provider configuration](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/cms/config/plugins.ts) also places uploads in a dedicated folder, adds rights-managed tags, and denies executable file types. Strapi documents provider configuration in its [Media Library provider guide](https://docs.strapi.io/cms/configurations/media-library-providers).

## Step 5: Model the publishable article

The governed Strapi collection type enables Draft & Publish and requires two policy inputs:

- `targetRegion`: the market in which the article will appear.
- `hero`: one Cloudinary-backed image to evaluate.

```json
{
  "options": { "draftAndPublish": true },
  "attributes": {
    "targetRegion": {
      "type": "enumeration",
      "enum": ["au", "ca", "de", "fr", "gb", "jp", "ke", "us", "za"],
      "required": true
    },
    "hero": {
      "type": "media",
      "multiple": false,
      "required": true,
      "allowedTypes": ["images"]
    }
  }
}
```

See the complete [Strapi article schema](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/cms/src/api/article/content-types/article/schema.json). Strapi's [Draft & Publish documentation](https://docs.strapi.io/cms/features/draft-and-publish) explains how a collection type keeps editable drafts separate from published documents.

## Step 6: Evaluate the rights policy

The policy is a pure TypeScript function, independent of Strapi and Cloudinary network calls. That separation makes every decision branch deterministic and testable.

The expiration date is inclusive. For example, a license ending on `2026-08-30` may pass throughout that UTC calendar date. Its delivery window ends at `2026-08-31T00:00:00.000Z`.

The final decision stays intentionally small:

```typescript
return {
  decision: reasons.length === 0 ? "allow" : "block",
  policyVersion: POLICY_VERSION,
  evaluatedOn,
  targetRegion: targetRegion.toUpperCase(),
  licenseValidFrom: validStart
    ? `${metadata.licenseStart}T00:00:00.000Z`
    : null,
  licenseValidUntil: validExpiration
    ? dayAfter(metadata.licenseExpiration)
    : null,
  reasons,
};
```

The engine blocks missing ownership or license references, invalid dates, future or expired windows, missing or excluded regions, uncleared model releases, and unapproved creative. Read the complete [rights policy](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/packages/rights-policy/src/policy.ts) and its [policy tests](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/packages/rights-policy/test/policy.test.ts).

An explainable result is useful to both editors and auditors. Each reason contains a stable code, a human-readable message, and the Cloudinary field that must be corrected.

## Step 7: Read current rights evidence from Cloudinary

When an editor selects Publish, the server must not trust rights values from the browser or a stale copy stored in Strapi. It reads the selected asset through the Cloudinary Admin API with `metadata: true`:

```typescript
const asset = await cloudinary.api.resource(locator.publicId, {
  resource_type: locator.resourceType,
  type: "upload",
  metadata: true,
});

return {
  assetId: asset.asset_id,
  publicId: asset.public_id,
  metadata: asRecord(asset.metadata),
};
```

The Strapi provider supplies the Cloudinary public ID and resource type. The readback returns Cloudinary's immutable `asset_id`, which the gate keeps in its audit result.

See the complete [Cloudinary asset service](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/cms/src/rights/cloudinary-assets.ts). The Cloudinary Admin API is rate-limited, so a larger editorial system should monitor quota, cache only where the rights freshness requirement permits it, and retain the fail-closed behavior when authoritative evidence is unavailable. See the [Cloudinary Admin API documentation](https://cloudinary.com/documentation/admin_api).

## Step 8: Intercept the real Strapi publish operation

Strapi 5 Document Service middleware can run before or after a Document Service action. The project registers one middleware during Strapi's registration lifecycle and limits it to the Article content type and publish operations.

```typescript
strapi.documents.use(async (context, next) => {
  if (
    context.uid !== ARTICLE_UID ||
    !isPublishOperation(context.action, context.params)
  ) {
    return next();
  }

  const article = await strapi.documents(ARTICLE_UID).findOne({
    documentId: readDocumentId(context.params),
    status: "draft",
    populate: { hero: true },
  });

  await runMediaRightsGate({ article, readAsset, applyAccessWindow });
  return next();
});
```

The critical control is the position of `next()`. It runs only after the media gate returns an allowed result and the delivery window has been applied. Any exception becomes an editor-facing Strapi `ApplicationError`, so a missing hero, unavailable Cloudinary record, or blocked policy never silently publishes.

Read the full [publish middleware](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/cms/src/rights/register-publish-gate.ts) and [media-rights gate](https://github.com/musebe/Prevent-Expired-Media-From-Publishing-With-Strapi--Next.js--and-Cloudinary/blob/main/cms/src/rights/media-rights-gate.ts). Strapi's [Document Service middleware reference](https://docs.strapi.io/cms/api/document-service/middlewares) documents `strapi.documents.use()`, the middleware context, and the requirement to return `next()`.

## Step 9: Apply a delivery window before publication

A publish-time pass answers, "May this article go live now?" It does not stop a live page from referencing the same image after its license expires.

Before allowing Strapi to publish, the gate writes a Cloudinary access-control policy derived from the validated license dates:

```typescript
await cloudinary.uploader.explicit(locator.publicId, {
  resource_type: locator.resourceType,
  type: "upload",
  access_control: [
    { access_type: "token" },
    {
      access_type: "anonymous",
      start: window.startsAt,
      end: window.endsAt,
    },
  ],
});
```

The anonymous window keeps normal delivery public only for the licensed interval. Outside it, the token rule makes the asset restricted. Cloudinary can change this access policy without changing the asset URL.

If the access update fails, the Strapi middleware fails closed and does not call the publish operation. In a production system, also schedule unpublishing, replacement, or notification workflows so the page does not retain a broken image reference after expiry.

## Step 10: Run the demo locally

Start Strapi and Next.js with one command:

```bash
npm run dev
```

Wait for both processes, then open the Next.js application on port `3000` and the `/admin` route of the Strapi application on port `1337`.

On the first run, create a local Strapi administrator. In the Next.js demo, select **Load 4 CMS test drafts**, open the Strapi articles, and select **Publish** on each draft.

You can also choose a scenario and target region in the Next.js interface, then select **Run pre-publish check** to inspect the evidence and policy result without changing publication state.

## DRM policy decision table

The proof asset connects each business rule to seeded Cloudinary evidence and a testable CMS outcome. The verified evaluation date is August 23, 2026, and the article target region is Kenya unless stated otherwise.

| Scenario | Rights evidence | Policy rule exercised | Expected and verified decision |
| --- | --- | --- | --- |
| Active license | Aug. 1-30, 2026; `ke`; model release and creative approved | Every required rule passes | **Allow** and apply the delivery window |
| Expired license | July 1-31, 2026; otherwise approved | Evaluation date is later than `drm_license_expiration` | **Block** with `license_expired` |
| Region restricted | Active dates; only `gb` and `us`; target is `ke` | Target market is absent from `drm_allowed_regions` | **Block** with `region_not_allowed` |
| Approval pending | Active dates and allowed market; creative is `pending` | Creative status must equal `approved` | **Block** with `creative_not_approved` |

The repository verifies the reusable engine and CMS boundary with 19 automated tests: 10 policy tests and 9 CMS gate tests. It also seeds four Cloudinary assets with all seven `drm_*` fields and four matching Strapi drafts. This is a controlled proof for these policy cases, not a claim that the schema covers every licensing agreement.

Run the validation suite:

```bash
npm run check
```

That command runs the Next.js linter, all workspace tests, the shared policy build, the Strapi build, and the Next.js production build.

## Verify the security boundary

For each test draft:

1. Open its hero image in Cloudinary and inspect all seven structured metadata values.
2. Open the draft in Strapi and confirm its target region and Cloudinary hero image.
3. Select **Publish**.
4. For a blocked case, confirm Strapi remains a draft and shows the relevant policy message.
5. For the allowed case, confirm publication succeeds and the asset's access control reflects the license start and end.
6. Change one Cloudinary metadata value, retry publication, and confirm the new value controls the decision.

The final step proves that Strapi is not relying on a rights snapshot copied into its own record.

## Limitations and production hardening

| Limitation | Production control to consider |
| --- | --- |
| The schema models one reusable policy, not every contract | Add policy versions and fields for channel, campaign, purpose, exclusivity, and other terms your agreements require |
| Calendar dates use UTC boundaries | Define an explicit legal timezone when rights begin or end at local midnight |
| A previously downloaded file cannot be recalled | Combine delivery controls with consumer authorization, watermarking, and contractual controls where appropriate |
| Public pages may keep expired image references | Schedule content review, unpublishing, replacement, or a deliberate fallback asset |
| Admin API checks consume rate-limited requests | Monitor quotas and design a freshness-aware cache without allowing stale rights to bypass the gate |
| One hero field does not cover nested components or rich text | Traverse every media relation used by the document before calling `next()` |
| A CMS administrator may change configuration or code | Add role controls, change review, immutable audit logs, alerts, and separation of duties |
| Token-authenticated delivery has plan and setup requirements | Confirm Cloudinary access-control capabilities and token configuration for the target environment |

The demo does not replace legal review. It turns an agreed rights policy into an auditable technical control and makes failure visible at the point where editors publish.

## Frequently asked questions

### How do you stop a headless CMS from publishing expired licensed media?

Intercept the CMS publish operation on the server, fetch current rights metadata from the media source of truth, evaluate it with a fail-closed policy, and continue publication only when every rule passes. Apply delivery-time expiration as a second control because a valid asset can expire after the article is published.

### Why store rights metadata in Cloudinary instead of Strapi?

The license governs the asset, which may be reused by several CMS entries and channels. Keeping the authoritative record beside the asset avoids conflicting copies. Strapi retains only the Cloudinary media locator and the publication context, such as the target region.

### Does Strapi Draft & Publish provide a rights gate automatically?

No. Draft & Publish separates editable and live document states. The custom Document Service middleware adds the rights decision before the publish action continues.

### What happens if Cloudinary is unavailable?

Publication is blocked. Allowing content when the rights record cannot be verified would turn an infrastructure failure into a policy bypass.

### Is the expiration date inclusive?

Yes, in this implementation. An asset licensed through August 30 remains valid for that UTC calendar day. Its public delivery window ends at the start of August 31. Change this rule if your agreements define a different time boundary.

### Can one asset be licensed globally?

Yes. The `global` option satisfies every target region. Otherwise, the article's normalized region code must appear in `drm_allowed_regions`.

### What if the license expires after the article is published?

The Cloudinary access window stops anonymous public delivery after the validated license interval. A complete editorial workflow should also identify affected documents and replace, unpublish, or review them before that date.

## Conclusion

A media URL is not proof that an image is safe to publish. The publishing decision needs current, asset-level evidence and a policy that treats missing or invalid evidence as a block.

This Strapi and Cloudinary architecture creates that boundary at the real Publish button. Cloudinary structured metadata records ownership, license dates, territories, and approvals. Strapi Document Service middleware reads that evidence, the shared TypeScript policy returns explainable reasons, and Cloudinary access control limits delivery to the licensed interval.

The reusable value is the separation of responsibilities: Cloudinary owns the asset evidence, Strapi owns editorial intent, and the policy owns the decision. That makes the gate testable, auditable, and portable to other headless CMS workflows.
