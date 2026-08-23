import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

import type { Core } from '@strapi/strapi';

import { configureCloudinary } from './cloudinary-assets';

const ARTICLE_UID = 'api::article.article' as const;
const FILE_UID = 'plugin::upload.file' as const;
const SOURCE_IMAGE = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';

type TestAssetSpec = {
  key: string;
  title: string;
  slug: string;
  summary: string;
  targetRegion: 'au' | 'ca' | 'de' | 'fr' | 'gb' | 'jp' | 'ke' | 'us' | 'za';
  publicId: string;
  licenseReference: string;
  licenseStart: string;
  licenseExpiration: string;
  allowedRegions: string[];
  creativeApproval: 'approved' | 'pending';
  expected: 'allow' | 'block';
  expectedReason: string;
};

export type SeededDraft = {
  documentId: string;
  title: string;
  targetRegion: string;
  expected: 'allow' | 'block';
  expectedReason: string;
};

type StoredTestDraft = {
  documentId: string;
  slug?: string | null;
  title?: string | null;
};

const testAssets: TestAssetSpec[] = [
  {
    key: 'allowed',
    title: '[Test] Active license — should publish',
    slug: 'test-active-license-should-publish',
    summary: 'Control case: active license, Kenya territory, and all approvals cleared.',
    targetRegion: 'ke',
    publicId: 'media-rights-gate/cms-tests/active-license',
    licenseReference: 'TEST-ACTIVE-2026',
    licenseStart: '2026-08-01',
    licenseExpiration: '2026-08-30',
    allowedRegions: ['ke', 'gb', 'us'],
    creativeApproval: 'approved',
    expected: 'allow',
    expectedReason: 'All rights checks pass',
  },
  {
    key: 'expired',
    title: '[Test] Expired license — should block',
    slug: 'test-expired-license-should-block',
    summary: 'Failure case: the license expired before the publication date.',
    targetRegion: 'ke',
    publicId: 'media-rights-gate/cms-tests/expired-license',
    licenseReference: 'TEST-EXPIRED-2026',
    licenseStart: '2026-07-01',
    licenseExpiration: '2026-07-31',
    allowedRegions: ['ke'],
    creativeApproval: 'approved',
    expected: 'block',
    expectedReason: 'License expired',
  },
  {
    key: 'restricted',
    title: '[Test] Region restricted — should block',
    slug: 'test-region-restricted-should-block',
    summary: 'Failure case: the article targets Kenya but the asset is licensed only for GB and US.',
    targetRegion: 'ke',
    publicId: 'media-rights-gate/cms-tests/region-restricted',
    licenseReference: 'TEST-REGION-2026',
    licenseStart: '2026-08-01',
    licenseExpiration: '2026-08-30',
    allowedRegions: ['gb', 'us'],
    creativeApproval: 'approved',
    expected: 'block',
    expectedReason: 'Kenya is outside the license territory',
  },
  {
    key: 'pending',
    title: '[Test] Approval pending — should block',
    slug: 'test-approval-pending-should-block',
    summary: 'Failure case: creative approval is still pending.',
    targetRegion: 'ke',
    publicId: 'media-rights-gate/cms-tests/approval-pending',
    licenseReference: 'TEST-PENDING-2026',
    licenseStart: '2026-08-01',
    licenseExpiration: '2026-08-30',
    allowedRegions: ['ke'],
    creativeApproval: 'pending',
    expected: 'block',
    expectedReason: 'Creative approval is pending',
  },
];

function metadataString(spec: TestAssetSpec): string {
  return [
    'drm_rights_owner=Cloudinary demo',
    `drm_license_reference=${spec.licenseReference}`,
    `drm_license_start=${spec.licenseStart}`,
    `drm_license_expiration=${spec.licenseExpiration}`,
    `drm_allowed_regions=${JSON.stringify(spec.allowedRegions)}`,
    'drm_model_release_status=not_required',
    `drm_creative_approval_status=${spec.creativeApproval}`,
  ].join('|');
}

async function uploadTestAsset(spec: TestAssetSpec): Promise<UploadApiResponse> {
  return cloudinary.uploader.upload(SOURCE_IMAGE, {
    resource_type: 'image',
    public_id: spec.publicId,
    overwrite: true,
    invalidate: true,
    tags: ['media-rights-gate', 'cms-test-data', spec.key],
    context: {
      test_case: spec.key,
      expected_disposition: spec.expected,
    },
    metadata: metadataString(spec),
    headers: 'X-Robots-Tag: noindex, nofollow',
  });
}

async function upsertMediaFile(strapi: Core.Strapi, spec: TestAssetSpec, asset: UploadApiResponse) {
  const repository = strapi.db.query(FILE_UID);
  const existing = await repository.findOne({
    where: { hash: `rights_gate_${spec.key}` },
  });
  const data = {
    name: `${spec.key}-rights-test.jpg`,
    alternativeText: `${spec.title} Cloudinary test asset`,
    caption: spec.expectedReason,
    width: asset.width,
    height: asset.height,
    formats: null,
    hash: `rights_gate_${spec.key}`,
    ext: '.jpg',
    mime: 'image/jpeg',
    size: Number((asset.bytes / 1000).toFixed(2)),
    url: asset.secure_url,
    previewUrl: asset.secure_url,
    provider: 'cloudinary',
    provider_metadata: {
      public_id: asset.public_id,
      resource_type: asset.resource_type,
    },
    folderPath: '/',
  };

  if (existing) {
    return repository.update({ where: { id: existing.id }, data });
  }

  return repository.create({ data });
}

async function upsertDraft(strapi: Core.Strapi, spec: TestAssetSpec, heroId: number) {
  const documents = strapi.documents(ARTICLE_UID);
  const existing = await documents.findFirst({
    status: 'draft',
    filters: { slug: spec.slug },
  });
  const data = {
    title: spec.title,
    slug: spec.slug,
    summary: spec.summary,
    targetRegion: spec.targetRegion,
    hero: heroId,
  };

  if (existing) {
    return documents.update({ documentId: existing.documentId, status: 'draft', data });
  }

  return documents.create({ status: 'draft', data });
}

export async function seedRightsTestDrafts(strapi: Core.Strapi): Promise<SeededDraft[]> {
  configureCloudinary();
  const results: SeededDraft[] = [];

  for (const spec of testAssets) {
    const asset = await uploadTestAsset(spec);
    const file = await upsertMediaFile(strapi, spec, asset);
    const draft = await upsertDraft(strapi, spec, Number(file.id));

    if (!draft) {
      throw new Error(`Strapi did not return the ${spec.key} test draft.`);
    }

    results.push({
      documentId: draft.documentId,
      title: spec.title,
      targetRegion: spec.targetRegion.toUpperCase(),
      expected: spec.expected,
      expectedReason: spec.expectedReason,
    });
  }

  return results;
}

export async function listRightsTestDrafts(strapi: Core.Strapi): Promise<SeededDraft[]> {
  const documents = await strapi.documents(ARTICLE_UID).findMany({
    status: 'draft',
    filters: {
      slug: {
        $in: testAssets.map(({ slug }) => slug),
      },
    },
    fields: ['title', 'slug'],
  }) as StoredTestDraft[];
  const documentsBySlug = new Map(
    documents.map((document) => [document.slug, document]),
  );

  return testAssets.flatMap((spec) => {
    const document = documentsBySlug.get(spec.slug);
    if (!document) return [];

    return [{
      documentId: document.documentId,
      title: document.title ?? spec.title,
      targetRegion: spec.targetRegion.toUpperCase(),
      expected: spec.expected,
      expectedReason: spec.expectedReason,
    }];
  });
}
