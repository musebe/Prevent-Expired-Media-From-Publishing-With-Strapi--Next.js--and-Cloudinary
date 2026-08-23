import {
  evaluateRightsPolicy,
  parseCloudinaryRightsMetadata,
  type RightsPolicyReason,
} from '@media-rights/rights-policy';
import { errors } from '@strapi/utils';

import { readCloudinaryRightsAsset } from '../../../rights/cloudinary-assets';
import { listRightsTestDrafts, seedRightsTestDrafts } from '../../../rights/test-data';

const DEMO_PUBLIC_ID =
  process.env.DEMO_CLOUDINARY_PUBLIC_ID ?? 'media-rights-gate/licensed-campaign';
const SUPPORTED_REGIONS = new Set(['au', 'ca', 'de', 'fr', 'gb', 'jp', 'ke', 'us', 'za']);

type Scenario = 'current' | 'expired';

type CheckRow = {
  rule: string;
  evidence: string;
  status: 'pass' | 'block';
};

type DemoContext = {
  request: { body?: unknown };
  body?: unknown;
};

function isConfigured(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasReason(reasons: RightsPolicyReason[], codes: RightsPolicyReason['code'][]): boolean {
  return reasons.some(({ code }) => codes.includes(code));
}

function checkRows(
  metadata: ReturnType<typeof parseCloudinaryRightsMetadata>,
  reasons: RightsPolicyReason[],
): CheckRow[] {
  return [
    {
      rule: 'Rights record',
      evidence: metadata.rightsOwner && metadata.licenseReference
        ? `${metadata.rightsOwner} · ${metadata.licenseReference}`
        : 'Owner or license reference is missing',
      status: hasReason(reasons, ['missing_rights_owner', 'missing_license_reference']) ? 'block' : 'pass',
    },
    {
      rule: 'License window',
      evidence: metadata.licenseStart && metadata.licenseExpiration
        ? `${metadata.licenseStart} through ${metadata.licenseExpiration}`
        : 'License dates are incomplete',
      status: hasReason(reasons, [
        'missing_license_start',
        'missing_license_expiration',
        'invalid_license_start',
        'invalid_license_expiration',
        'invalid_license_window',
        'license_not_started',
        'license_expired',
      ]) ? 'block' : 'pass',
    },
    {
      rule: 'Territory',
      evidence: metadata.allowedRegions.length > 0
        ? metadata.allowedRegions.map((region) => region.toUpperCase()).join(', ')
        : 'No allowed regions',
      status: hasReason(reasons, ['missing_allowed_regions', 'region_not_allowed']) ? 'block' : 'pass',
    },
    {
      rule: 'Model release',
      evidence: (metadata.modelReleaseStatus ?? 'missing').replace(/_/g, ' '),
      status: hasReason(reasons, ['model_release_not_cleared']) ? 'block' : 'pass',
    },
    {
      rule: 'Creative approval',
      evidence: (metadata.creativeApprovalStatus ?? 'missing').replace(/_/g, ' '),
      status: hasReason(reasons, ['creative_not_approved']) ? 'block' : 'pass',
    },
  ];
}

function readBody(body: unknown): { region: string; scenario: Scenario } {
  const source = typeof body === 'object' && body !== null ? body as Record<string, unknown> : {};
  const region = typeof source.region === 'string' ? source.region.trim().toLowerCase() : '';
  const scenario = source.scenario === 'expired' ? 'expired' : 'current';

  if (!SUPPORTED_REGIONS.has(region)) {
    throw new errors.ValidationError('Choose a supported target region.');
  }

  return { region, scenario };
}

export default {
  async health(ctx: DemoContext) {
    ctx.body = {
      status: 'ok',
      service: 'Cloudinary media rights gate',
      environment: process.env.NODE_ENV ?? 'development',
      timestamp: new Date().toISOString(),
      dependencies: {
        database: 'connected',
        cloudinary: isConfigured(process.env.CLOUDINARY_CLOUD_NAME)
          && isConfigured(process.env.CLOUDINARY_API_KEY)
          && isConfigured(process.env.CLOUDINARY_API_SECRET)
          ? 'configured'
          : 'not_configured',
      },
    };
  },

  async check(ctx: DemoContext) {
    const { region, scenario } = readBody(ctx.request.body);
    const evaluatedAt = scenario === 'expired'
      ? new Date('2026-08-31T12:00:00.000Z')
      : new Date();

    try {
      const asset = await readCloudinaryRightsAsset({
        publicId: DEMO_PUBLIC_ID,
        resourceType: 'image',
      });
      const metadata = parseCloudinaryRightsMetadata(asset.metadata);
      const result = evaluateRightsPolicy(metadata, { evaluatedAt, targetRegion: region });

      ctx.body = {
        asset: {
          assetId: asset.assetId,
          publicId: asset.publicId,
          previewUrl: asset.previewUrl,
        },
        metadata,
        result,
        checks: checkRows(metadata, result.reasons),
        scenario,
      };
    } catch (error) {
      if (error instanceof errors.ValidationError) throw error;
      strapi.log.error('[rights-demo] Cloudinary rights check failed', error);
      throw new errors.ApplicationError(
        'The rights record could not be verified. Publishing remains blocked.',
      );
    }
  },

  async seed(ctx: DemoContext) {
    try {
      const drafts = process.env.NODE_ENV === 'development'
        ? await seedRightsTestDrafts(strapi)
        : await listRightsTestDrafts(strapi);

      if (drafts.length === 0) {
        throw new errors.NotFoundError('No CMS test drafts are available.');
      }

      ctx.body = { drafts, created: drafts.length };
    } catch (error) {
      if (error instanceof errors.NotFoundError) throw error;
      strapi.log.error('[rights-demo] Test-data loading failed', error);
      throw new errors.ApplicationError('The CMS test drafts could not be loaded.');
    }
  },
};
