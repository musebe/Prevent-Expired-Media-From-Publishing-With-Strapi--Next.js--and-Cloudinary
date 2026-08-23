export type RightsCheckStatus = "pass" | "block";

export type RightsDemoResponse = {
  asset: {
    assetId: string;
    publicId: string;
    previewUrl: string;
  };
  metadata: {
    rightsOwner?: string;
    licenseReference?: string;
    licenseStart?: string;
    licenseExpiration?: string;
    allowedRegions: string[];
    modelReleaseStatus?: string;
    creativeApprovalStatus?: string;
  };
  result: {
    decision: "allow" | "block";
    policyVersion: string;
    evaluatedOn: string;
    targetRegion: string;
    licenseValidFrom: string | null;
    licenseValidUntil: string | null;
    reasons: Array<{
      code: string;
      message: string;
      field: string;
    }>;
  };
  checks: Array<{
    rule: string;
    evidence: string;
    status: RightsCheckStatus;
  }>;
  scenario: "current" | "expired";
};
