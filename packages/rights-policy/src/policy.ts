import { POLICY_VERSION, RIGHTS_FIELD_IDS } from "./schema.js";

export type RightsMetadata = {
  rightsOwner?: string;
  licenseReference?: string;
  licenseStart?: string;
  licenseExpiration?: string;
  allowedRegions: string[];
  modelReleaseStatus?: string;
  creativeApprovalStatus?: string;
};

export type RightsPolicyContext = {
  targetRegion: string;
  evaluatedAt?: Date;
};

export type RightsReasonCode =
  | "missing_rights_owner"
  | "missing_license_reference"
  | "missing_license_start"
  | "missing_license_expiration"
  | "invalid_license_start"
  | "invalid_license_expiration"
  | "invalid_license_window"
  | "license_not_started"
  | "license_expired"
  | "missing_allowed_regions"
  | "region_not_allowed"
  | "model_release_not_cleared"
  | "creative_not_approved";

export type RightsPolicyReason = {
  code: RightsReasonCode;
  message: string;
  field: string;
};

export type RightsPolicyResult = {
  decision: "allow" | "block";
  policyVersion: string;
  evaluatedOn: string;
  targetRegion: string;
  licenseValidFrom: string | null;
  licenseValidUntil: string | null;
  reasons: RightsPolicyReason[];
};

type CloudinaryMetadata = Record<string, unknown> | null | undefined;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function readString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : undefined;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

function isCalendarDate(value: string | undefined): value is string {
  if (!value || !ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day));
  return date.toISOString().slice(0, 10) === value;
}

function dayAfter(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + 1)).toISOString();
}

function reason(
  code: RightsReasonCode,
  field: string,
  message: string,
): RightsPolicyReason {
  return { code, field, message };
}

export function parseCloudinaryRightsMetadata(
  metadata: CloudinaryMetadata,
): RightsMetadata {
  const source = metadata ?? {};

  return {
    rightsOwner: readString(source[RIGHTS_FIELD_IDS.owner]),
    licenseReference: readString(source[RIGHTS_FIELD_IDS.reference]),
    licenseStart: readString(source[RIGHTS_FIELD_IDS.startsOn]),
    licenseExpiration: readString(source[RIGHTS_FIELD_IDS.expiresOn]),
    allowedRegions: readStringArray(source[RIGHTS_FIELD_IDS.regions]),
    modelReleaseStatus: readString(source[RIGHTS_FIELD_IDS.modelRelease])?.toLowerCase(),
    creativeApprovalStatus: readString(
      source[RIGHTS_FIELD_IDS.creativeApproval],
    )?.toLowerCase(),
  };
}

export function evaluateRightsPolicy(
  metadata: RightsMetadata,
  context: RightsPolicyContext,
): RightsPolicyResult {
  const evaluatedAt = context.evaluatedAt ?? new Date();
  const evaluatedOn = evaluatedAt.toISOString().slice(0, 10);
  const targetRegion = context.targetRegion.trim().toLowerCase();
  const reasons: RightsPolicyReason[] = [];

  if (!metadata.rightsOwner) {
    reasons.push(reason("missing_rights_owner", RIGHTS_FIELD_IDS.owner, "Add the rights owner."));
  }
  if (!metadata.licenseReference) {
    reasons.push(
      reason("missing_license_reference", RIGHTS_FIELD_IDS.reference, "Add the license reference."),
    );
  }

  const validStart = isCalendarDate(metadata.licenseStart);
  const validExpiration = isCalendarDate(metadata.licenseExpiration);

  if (!metadata.licenseStart) {
    reasons.push(reason("missing_license_start", RIGHTS_FIELD_IDS.startsOn, "Add the license start date."));
  } else if (!validStart) {
    reasons.push(reason("invalid_license_start", RIGHTS_FIELD_IDS.startsOn, "Use a valid YYYY-MM-DD start date."));
  }

  if (!metadata.licenseExpiration) {
    reasons.push(
      reason("missing_license_expiration", RIGHTS_FIELD_IDS.expiresOn, "Add the license expiration date."),
    );
  } else if (!validExpiration) {
    reasons.push(
      reason("invalid_license_expiration", RIGHTS_FIELD_IDS.expiresOn, "Use a valid YYYY-MM-DD expiration date."),
    );
  }

  if (validStart && validExpiration) {
    const licenseStart = metadata.licenseStart!;
    const licenseExpiration = metadata.licenseExpiration!;

    if (licenseStart > licenseExpiration) {
      reasons.push(
        reason("invalid_license_window", RIGHTS_FIELD_IDS.expiresOn, "The license cannot expire before it starts."),
      );
    } else if (evaluatedOn < licenseStart) {
      reasons.push(reason("license_not_started", RIGHTS_FIELD_IDS.startsOn, "The license is not active yet."));
    } else if (evaluatedOn > licenseExpiration) {
      reasons.push(reason("license_expired", RIGHTS_FIELD_IDS.expiresOn, "The media license has expired."));
    }
  }

  if (metadata.allowedRegions.length === 0) {
    reasons.push(
      reason("missing_allowed_regions", RIGHTS_FIELD_IDS.regions, "Choose at least one allowed region."),
    );
  } else if (
    !metadata.allowedRegions.includes("global") &&
    !metadata.allowedRegions.includes(targetRegion)
  ) {
    reasons.push(
      reason("region_not_allowed", RIGHTS_FIELD_IDS.regions, `The asset is not licensed for ${targetRegion.toUpperCase()}.`),
    );
  }

  if (!["approved", "not_required"].includes(metadata.modelReleaseStatus ?? "")) {
    reasons.push(
      reason("model_release_not_cleared", RIGHTS_FIELD_IDS.modelRelease, "Approve the model release or mark it not required."),
    );
  }

  if (metadata.creativeApprovalStatus !== "approved") {
    reasons.push(
      reason("creative_not_approved", RIGHTS_FIELD_IDS.creativeApproval, "Creative approval must be approved."),
    );
  }

  return {
    decision: reasons.length === 0 ? "allow" : "block",
    policyVersion: POLICY_VERSION,
    evaluatedOn,
    targetRegion: targetRegion.toUpperCase(),
    licenseValidFrom: validStart ? `${metadata.licenseStart!}T00:00:00.000Z` : null,
    licenseValidUntil: validExpiration ? dayAfter(metadata.licenseExpiration!) : null,
    reasons,
  };
}
