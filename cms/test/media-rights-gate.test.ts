import { describe, expect, it, vi } from 'vitest';

import {
  getCloudinaryLocator,
  isPublishOperation,
  MediaRightsGateError,
  runMediaRightsGate,
  type RightsManagedArticle,
} from '../src/rights/media-rights-gate';
import { listRightsTestDrafts } from '../src/rights/test-data';

const article: RightsManagedArticle = {
  documentId: 'article-1',
  targetRegion: 'ke',
  hero: {
    provider: 'cloudinary',
    provider_metadata: {
      public_id: 'media-rights-gate/demo',
      resource_type: 'image',
    },
  },
};

const validMetadata = {
  drm_rights_owner: 'Example Studios',
  drm_license_reference: 'LIC-2026-0042',
  drm_license_start: '2026-08-01',
  drm_license_expiration: '2026-08-30',
  drm_allowed_regions: ['ke'],
  drm_model_release_status: 'approved',
  drm_creative_approval_status: 'approved',
};

function asset(metadata: Record<string, unknown>) {
  return {
    assetId: 'immutable-asset-id',
    publicId: 'media-rights-gate/demo',
    resourceType: 'image',
    metadata,
  };
}

describe('isPublishOperation', () => {
  it('covers explicit publish and status-based publish operations', () => {
    expect(isPublishOperation('publish', {})).toBe(true);
    expect(isPublishOperation('update', { status: 'published' })).toBe(true);
    expect(isPublishOperation('create', { status: 'publish' })).toBe(true);
  });

  it('ignores draft writes and reads', () => {
    expect(isPublishOperation('update', { status: 'draft' })).toBe(false);
    expect(isPublishOperation('findOne', {})).toBe(false);
  });
});

describe('getCloudinaryLocator', () => {
  it('reads the official provider metadata shape', () => {
    expect(getCloudinaryLocator(article.hero!)).toEqual({
      publicId: 'media-rights-gate/demo',
      resourceType: 'image',
    });
  });

  it('fails closed for non-Cloudinary media', () => {
    expect(() => getCloudinaryLocator({ provider: 'local' })).toThrow(MediaRightsGateError);
  });
});

describe('runMediaRightsGate', () => {
  it('allows a valid asset and returns an auditable asset ID', async () => {
    const readAsset = vi.fn().mockResolvedValue(asset(validMetadata));
    const applyAccessWindow = vi.fn().mockResolvedValue(undefined);
    await expect(
      runMediaRightsGate({
        article,
        evaluatedAt: new Date('2026-08-23T12:00:00.000Z'),
        readAsset,
        applyAccessWindow,
      }),
    ).resolves.toMatchObject({
      assetId: 'immutable-asset-id',
      result: { decision: 'allow' },
    });
    expect(readAsset).toHaveBeenCalledOnce();
    expect(applyAccessWindow).toHaveBeenCalledWith(
      { publicId: 'media-rights-gate/demo', resourceType: 'image' },
      {
        startsAt: '2026-08-01T00:00:00.000Z',
        endsAt: '2026-08-31T00:00:00.000Z',
      },
    );
  });

  it('blocks expired media before publication', async () => {
    await expect(
      runMediaRightsGate({
        article,
        evaluatedAt: new Date('2026-09-01T12:00:00.000Z'),
        readAsset: vi.fn().mockResolvedValue(asset(validMetadata)),
        applyAccessWindow: vi.fn(),
      }),
    ).rejects.toMatchObject({
      code: 'MEDIA_RIGHTS_BLOCKED',
      audit: { result: { decision: 'block' } },
    });
  });

  it('blocks an unavailable or malformed hero relationship', async () => {
    await expect(
      runMediaRightsGate({
        article: { ...article, hero: null },
        readAsset: vi.fn(),
        applyAccessWindow: vi.fn(),
      }),
    ).rejects.toMatchObject({ code: 'MISSING_HERO_MEDIA' });
  });

  it('fails closed when Cloudinary cannot enforce the access window', async () => {
    await expect(
      runMediaRightsGate({
        article,
        evaluatedAt: new Date('2026-08-23T12:00:00.000Z'),
        readAsset: vi.fn().mockResolvedValue(asset(validMetadata)),
        applyAccessWindow: vi.fn().mockRejectedValue(new Error('Cloudinary unavailable')),
      }),
    ).rejects.toThrow('Cloudinary unavailable');
  });
});

describe('listRightsTestDrafts', () => {
  it('returns only the known production fixtures in their documented order', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        documentId: 'pending-document',
        slug: 'test-approval-pending-should-block',
        title: '[Test] Approval pending — should block',
      },
      {
        documentId: 'active-document',
        slug: 'test-active-license-should-publish',
        title: '[Test] Active license — should publish',
      },
    ]);
    const strapi = {
      documents: vi.fn(() => ({ findMany })),
    };

    await expect(listRightsTestDrafts(strapi as never)).resolves.toEqual([
      expect.objectContaining({ documentId: 'active-document', expected: 'allow' }),
      expect.objectContaining({ documentId: 'pending-document', expected: 'block' }),
    ]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      status: 'draft',
      fields: ['title', 'slug'],
    }));
  });
});
