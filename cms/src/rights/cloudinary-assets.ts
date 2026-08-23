import { v2 as cloudinary } from 'cloudinary';

export type CloudinaryLocator = {
  publicId: string;
  resourceType: 'image' | 'video' | 'raw';
};

export type CloudinaryRightsAsset = {
  assetId: string;
  publicId: string;
  resourceType: string;
  previewUrl: string;
  metadata: Record<string, unknown>;
};

export type CloudinaryAccessWindow = {
  startsAt: string;
  endsAt: string;
};

let configured = false;

export function configureCloudinary() {
  if (configured) return;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary credentials are not configured.');
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  configured = true;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

export async function readCloudinaryRightsAsset(
  locator: CloudinaryLocator,
): Promise<CloudinaryRightsAsset> {
  configureCloudinary();

  const asset = await cloudinary.api.resource(locator.publicId, {
    resource_type: locator.resourceType,
    type: 'upload',
    metadata: true,
  });

  if (typeof asset.asset_id !== 'string' || typeof asset.public_id !== 'string') {
    throw new Error('Cloudinary returned an incomplete asset record.');
  }

  return {
    assetId: asset.asset_id,
    publicId: asset.public_id,
    resourceType: String(asset.resource_type ?? locator.resourceType),
    previewUrl: String(asset.secure_url ?? ''),
    metadata: asRecord(asset.metadata),
  };
}

export async function applyCloudinaryAccessWindow(
  locator: CloudinaryLocator,
  window: CloudinaryAccessWindow,
): Promise<void> {
  configureCloudinary();

  await cloudinary.uploader.explicit(locator.publicId, {
    resource_type: locator.resourceType,
    type: 'upload',
    access_control: [
      { access_type: 'token' },
      {
        access_type: 'anonymous',
        start: window.startsAt,
        end: window.endsAt,
      },
    ],
  });
}
