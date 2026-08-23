import {
  evaluateRightsPolicy,
  parseCloudinaryRightsMetadata,
  type RightsPolicyResult,
} from '@media-rights/rights-policy';

import type {
  CloudinaryAccessWindow,
  CloudinaryLocator,
  CloudinaryRightsAsset,
} from './cloudinary-assets';

export type StrapiMediaFile = {
  provider?: string | null;
  provider_metadata?: Record<string, unknown> | null;
};

export type RightsManagedArticle = {
  documentId?: string;
  targetRegion?: string | null;
  hero?: StrapiMediaFile | null;
};

export type RightsGateAudit = {
  assetId: string;
  publicId: string;
  result: RightsPolicyResult;
};

export class MediaRightsGateError extends Error {
  readonly code: string;
  readonly audit?: RightsGateAudit;

  constructor(message: string, code: string, audit?: RightsGateAudit) {
    super(message);
    this.name = 'MediaRightsGateError';
    this.code = code;
    this.audit = audit;
  }
}

export function isPublishOperation(action: string, params: Record<string, unknown>): boolean {
  if (action === 'publish') return true;
  if (action !== 'create' && action !== 'update') return false;
  return params.status === 'published' || params.status === 'publish';
}

export function getCloudinaryLocator(file: StrapiMediaFile): CloudinaryLocator {
  if (file.provider !== 'cloudinary') {
    throw new MediaRightsGateError(
      'The selected media is not managed by the Cloudinary provider.',
      'UNSUPPORTED_MEDIA_PROVIDER',
    );
  }

  const metadata = file.provider_metadata ?? {};
  const publicId = metadata.public_id;
  const resourceType = metadata.resource_type;

  if (typeof publicId !== 'string' || publicId.length === 0) {
    throw new MediaRightsGateError(
      'The selected media is missing its Cloudinary public ID.',
      'MISSING_CLOUDINARY_PUBLIC_ID',
    );
  }

  if (!['image', 'video', 'raw'].includes(String(resourceType))) {
    throw new MediaRightsGateError(
      'The selected media has an unsupported Cloudinary resource type.',
      'INVALID_CLOUDINARY_RESOURCE_TYPE',
    );
  }

  return {
    publicId,
    resourceType: resourceType as CloudinaryLocator['resourceType'],
  };
}

export async function runMediaRightsGate(options: {
  article: RightsManagedArticle;
  evaluatedAt?: Date;
  readAsset: (locator: CloudinaryLocator) => Promise<CloudinaryRightsAsset>;
  applyAccessWindow: (
    locator: CloudinaryLocator,
    window: CloudinaryAccessWindow,
  ) => Promise<void>;
}): Promise<RightsGateAudit> {
  const { article, readAsset, applyAccessWindow, evaluatedAt } = options;

  if (!article.hero) {
    throw new MediaRightsGateError(
      'Choose a Cloudinary hero image before publishing.',
      'MISSING_HERO_MEDIA',
    );
  }

  const targetRegion = article.targetRegion?.trim();
  if (!targetRegion) {
    throw new MediaRightsGateError(
      'Choose the publication target region before publishing.',
      'MISSING_TARGET_REGION',
    );
  }

  const locator = getCloudinaryLocator(article.hero);
  const asset = await readAsset(locator);
  const result = evaluateRightsPolicy(
    parseCloudinaryRightsMetadata(asset.metadata),
    { evaluatedAt, targetRegion },
  );
  const audit = { assetId: asset.assetId, publicId: asset.publicId, result };

  if (result.decision === 'block') {
    throw new MediaRightsGateError(
      `Publishing blocked: ${result.reasons.map(({ message }) => message).join(' ')}`,
      'MEDIA_RIGHTS_BLOCKED',
      audit,
    );
  }

  if (!result.licenseValidFrom || !result.licenseValidUntil) {
    throw new MediaRightsGateError(
      'Publishing blocked: the license window could not be converted to delivery access controls.',
      'INVALID_DELIVERY_WINDOW',
      audit,
    );
  }

  await applyAccessWindow(locator, {
    startsAt: result.licenseValidFrom,
    endsAt: result.licenseValidUntil,
  });

  return audit;
}
