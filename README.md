# Prevent Expired Media From Publishing With Strapi, Next.js, and Cloudinary

A focused proof-of-concept for stopping a Strapi article from publishing when its Cloudinary media license is expired, not active yet, restricted in the target region, or missing required approvals.

The publishing decision is made from Cloudinary structured metadata at publish time. The browser and Strapi media record are not treated as the source of truth. An allowed asset also receives a Cloudinary delivery access window derived from its license dates.

## What the demo proves

- Strapi checks the current Cloudinary asset record before publishing an article.
- Missing or unavailable rights evidence fails closed.
- License dates, regions, model release status, and creative approval are evaluated by one reusable policy package.
- A blocked decision prevents Strapi's publish operation.
- An allowed decision applies a time-limited Cloudinary access window before publication continues.
- Four Cloudinary-backed drafts can be loaded from the Next.js demo and tested with Strapi's real **Publish** button.

## Architecture

```text
Next.js demo
  -> Strapi rights-check endpoint
  -> Cloudinary Admin API
  -> rights policy
  -> allow or block result

Strapi Content Manager: Publish
  -> Document Service middleware
  -> load draft and Cloudinary hero image
  -> read current Cloudinary structured metadata
  -> evaluate the same rights policy
       -> block: cancel publication with the exact reasons
       -> allow: apply the Cloudinary license access window
  -> continue Strapi publication
```

## Stack

- Strapi 5 with Draft & Publish and the Cloudinary upload provider
- Next.js 16 and React 19
- Cloudinary structured metadata and time-based access control
- A shared TypeScript media-rights policy with Vitest coverage
- SQLite for the local Strapi demo

## Prerequisites

- Node.js 22–24; Node.js 24 is recommended for this repository
- npm
- A Cloudinary account and product environment

## Set up the project

### 1. Install dependencies

From the repository root:

```bash
npm install
```

### 2. Configure Strapi and Cloudinary

Create the local CMS environment file:

```bash
cp cms/.env.example cms/.env
```

Generate a different random value for each Strapi secret:

```bash
openssl rand -base64 32
```

Run that command several times and update these values in `cms/.env`:

```dotenv
HOST=0.0.0.0
PORT=1337
APP_KEYS="first_random_value,second_random_value"
API_TOKEN_SALT=another_random_value
ADMIN_JWT_SECRET=another_random_value
TRANSFER_TOKEN_SALT=another_random_value
JWT_SECRET=another_random_value
ENCRYPTION_KEY=another_random_value

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
DEMO_CLOUDINARY_PUBLIC_ID=media-rights-gate/licensed-campaign
```

Keep the API secret server-side. Do not add `NEXT_PUBLIC_` to it or commit `cms/.env`.

### 3. Create the Cloudinary rights fields

Run the idempotent setup command once for each Cloudinary product environment:

```bash
npm run cloudinary:setup
```

The command reads Cloudinary credentials from `cms/.env`, creates any missing structured metadata fields, and leaves existing fields unchanged.

### 4. Start Strapi and Next.js

One command starts both applications:

```bash
npm run dev
```

Wait until the terminal reports that Strapi has started, then open:

- Demo: [http://localhost:3000](http://localhost:3000)
- Strapi admin: [http://localhost:1337/admin](http://localhost:1337/admin)

On the first run, create the local Strapi administrator account. These credentials belong only to your local CMS database.

## Test the rights gate

### Test the policy from Next.js

Open the demo at `http://localhost:3000`, choose a target region and scenario, then select **Run pre-publish check**. The result shows the Cloudinary evidence used for each policy rule and whether publishing would be allowed.

Useful checks include:

- Current date plus an allowed region: allow when all other metadata is approved.
- Current date plus a region outside `drm_allowed_regions`: block.
- Expired-date scenario: block because the license window has ended.

### Test Strapi's real Publish button

1. In the Next.js demo, select **Load 4 CMS test drafts**.
2. Wait for the four draft names and expected results to appear.
3. Select **Open drafts in Strapi** and sign in if required.
4. Open each `[Test]` article and select **Publish**.
5. Compare Strapi's result with the expected result below.

| Test draft | Cloudinary evidence | Expected result |
| --- | --- | --- |
| Active license | Active dates, Kenya allowed, approvals cleared | Publish |
| Expired license | Expiration date is before the evaluation date | Block |
| Region restricted | Article targets Kenya; asset allows GB and US | Block |
| Approval pending | Creative approval is `pending` | Block |

Loading test data is idempotent: it updates the same four Cloudinary assets and Strapi drafts instead of intentionally creating duplicates. The mutation endpoint is available only when Strapi runs in local development mode.

## Cloudinary digital-rights metadata schema

The setup script provisions these reusable fields:

| External ID | Meaning | Example |
| --- | --- | --- |
| `drm_rights_owner` | Person or organization that controls the rights | `Example Studio` |
| `drm_license_reference` | Contract or license identifier | `LIC-2026-1042` |
| `drm_license_start` | First licensed calendar date | `2026-08-01` |
| `drm_license_expiration` | Final licensed calendar date | `2026-08-30` |
| `drm_allowed_regions` | Allowed market codes | `ke`, `gb`, `us` |
| `drm_model_release_status` | Model-release decision | `approved` or `not_required` |
| `drm_creative_approval_status` | Creative approval decision | `approved` |

Dates use `YYYY-MM-DD`. Regions are normalized to lowercase in the policy. The expiration date is inclusive; the delivery window ends at the start of the following UTC day.

## Policy decisions

The policy allows publication only when every required rule passes.

| Condition | Decision |
| --- | --- |
| Rights owner or license reference is missing | Block |
| Start or expiration date is missing or invalid | Block |
| License has not started | Block |
| License has expired | Block |
| Target region is not licensed | Block |
| Model release is neither `approved` nor `not_required` | Block |
| Creative approval is not `approved` | Block |
| All checks pass | Allow and apply the Cloudinary access window |
| Cloudinary cannot be reached or verified | Block |

## Main implementation files

- `packages/rights-policy/src/policy.ts` parses metadata and returns an explainable allow/block decision.
- `packages/rights-policy/src/schema.ts` defines the shared Cloudinary field IDs.
- `cms/src/rights/register-publish-gate.ts` intercepts Strapi article publication.
- `cms/src/rights/media-rights-gate.ts` loads evidence, runs the policy, and applies the delivery gate.
- `cms/src/rights/cloudinary-assets.ts` reads Cloudinary assets and writes access windows.
- `cms/src/rights/test-data.ts` creates the four local test fixtures.
- `web/components/rights-gate-demo.tsx` renders the focused interactive demo.
- `scripts/provision-cloudinary-metadata.mjs` provisions structured metadata.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build shared code and start Strapi plus Next.js |
| `npm run dev:cms:watch` | Run Strapi in watch mode while changing CMS code |
| `npm run dev:web` | Run only the Next.js application |
| `npm run cloudinary:setup` | Provision the Cloudinary metadata schema from `cms/.env` |
| `npm run test` | Run workspace tests |
| `npm run check` | Run linting, tests, and production builds |

## Project structure

```text
.
├── cms/                    Strapi CMS, publish middleware, and local fixtures
├── packages/rights-policy Shared metadata schema and pure policy engine
├── scripts/                Cloudinary metadata provisioning
└── web/                    Next.js interactive demo
```

## Security boundaries and limitations

- Cloudinary API credentials stay in Strapi and the setup script; the browser never receives them.
- The publish middleware reads current Cloudinary metadata instead of trusting values submitted by the browser.
- A Cloudinary or policy failure blocks publication rather than silently allowing it.
- The fixture route creates data only in development; production can read only the four known test drafts.
- Time-based delivery controls reduce post-expiration exposure, but a previously downloaded file cannot be recalled.
- This project demonstrates a technical governance control. It is not legal advice and does not replace contract review, identity and role permissions, audit retention, or a complete digital rights management program.

## Deploy Strapi to Railway

The repository includes dedicated `build:cms` and `start:cms` scripts so Railway can build the shared rights-policy package before Strapi and start only the CMS workspace.

The verified production deployment is available at:

- Strapi admin: [https://strapi-production-a045.up.railway.app/admin](https://strapi-production-a045.up.railway.app/admin)
- Readable health page: [https://strapi-production-a045.up.railway.app/api/health](https://strapi-production-a045.up.railway.app/api/health)

It deploys automatically from the GitHub `main` branch, uses Railway PostgreSQL for CMS records, and keeps media in Cloudinary. The Railway domain targets port `1337`, matching the service's production `PORT` value.

1. Create a Railway project and add a PostgreSQL service.
2. Add this GitHub repository as a service and keep its root directory at `/` because the CMS imports `packages/rights-policy`.
3. Set the build command to `npm run build:cms`, the start command to `npm run start:cms`, and the healthcheck path to `/_health`.
4. Generate a public domain for the Strapi service.
5. Add the production values from `cms/.env.production.example` to Railway. Set `DATABASE_URL` to the PostgreSQL reference variable and `PUBLIC_URL` to the generated HTTPS origin.
6. Add the Cloudinary variables and new production-only Strapi secrets. Do not reuse development secrets.
7. Deploy, then verify `https://your-domain/_health` returns HTTP 204 before opening `https://your-domain/admin`.

Cloudinary remains the media store, so the Strapi service does not require a persistent uploads volume. PostgreSQL is required for durable CMS records; the local SQLite database is not deployed.

The public **Load 4 CMS test drafts** endpoint creates or refreshes fixtures only in local development. In production it performs a read-only lookup of the four known test slugs. An operator can provision the idempotent production fixtures from a Railway shell with `npm run seed:cms`.

Strapi's built-in `/_health` endpoint is a machine probe and intentionally returns HTTP 204 with an empty body. Use `/api/health` when you want a readable JSON status response.

## Troubleshooting

### Strapi admin cannot be reached

Keep `npm run dev` running and wait for the CMS startup confirmation. Strapi takes longer to start than Next.js because the combined command builds the CMS first.

### “The CMS test drafts could not be loaded”

Confirm that all three Cloudinary variables are present in `cms/.env`, run `npm run cloudinary:setup`, then restart `npm run dev`. If the seed endpoint responds with HTTP 405 after code changes, an older compiled Strapi process is probably still running; stop the command with `Ctrl+C` and start it again.

### The Next.js page says the CMS is unavailable

Confirm that Strapi is listening on port `1337`. For a remote CMS, create `web/.env.local` from `web/.env.example` and set `STRAPI_URL` to that server's origin.

### Publishing is blocked unexpectedly

Open the selected asset in Cloudinary and check every `drm_*` field. The policy intentionally blocks missing values, malformed dates, inactive license windows, unlicensed regions, and uncleared approvals.

## Remove the local test data

Delete the four `[Test]` articles from Strapi Content Manager. The matching Cloudinary assets are under `media-rights-gate/cms-tests` and carry the `cms-test-data` tag; remove them from the Cloudinary Console when you no longer need the fixtures.

## Reference documentation

- [Cloudinary structured metadata](https://cloudinary.com/documentation/structured_metadata)
- [Cloudinary media access control](https://cloudinary.com/documentation/control_access_to_media)
- [Strapi Document Service middleware](https://docs.strapi.io/cms/api/document-service/middlewares)
- [Strapi Cloudinary upload provider](https://docs.strapi.io/cms/configurations/media-library-providers)
