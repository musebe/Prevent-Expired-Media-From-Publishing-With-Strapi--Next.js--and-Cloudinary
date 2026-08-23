import { describe, expect, it } from "vitest";

import {
  evaluateRightsPolicy,
  parseCloudinaryRightsMetadata,
  RIGHTS_FIELD_IDS,
  type RightsMetadata,
} from "../src/index.js";

const today = new Date("2026-08-23T12:00:00.000Z");

const validMetadata: RightsMetadata = {
  rightsOwner: "Example Studios",
  licenseReference: "LIC-2026-0042",
  licenseStart: "2026-08-01",
  licenseExpiration: "2026-08-30",
  allowedRegions: ["ke", "gb"],
  modelReleaseStatus: "approved",
  creativeApprovalStatus: "approved",
};

function evaluate(overrides: Partial<RightsMetadata> = {}, targetRegion = "KE") {
  return evaluateRightsPolicy(
    { ...validMetadata, ...overrides },
    { evaluatedAt: today, targetRegion },
  );
}

describe("evaluateRightsPolicy", () => {
  it("allows a fully cleared asset for an allowed region", () => {
    expect(evaluate()).toMatchObject({
      decision: "allow",
      targetRegion: "KE",
      reasons: [],
      licenseValidFrom: "2026-08-01T00:00:00.000Z",
      licenseValidUntil: "2026-08-31T00:00:00.000Z",
    });
  });

  it("treats the expiration date as inclusive", () => {
    const result = evaluateRightsPolicy(validMetadata, {
      evaluatedAt: new Date("2026-08-30T23:59:59.000Z"),
      targetRegion: "KE",
    });
    expect(result.decision).toBe("allow");
  });

  it("blocks an expired license", () => {
    const result = evaluateRightsPolicy(validMetadata, {
      evaluatedAt: new Date("2026-08-31T00:00:00.000Z"),
      targetRegion: "KE",
    });
    expect(result.reasons.map(({ code }) => code)).toContain("license_expired");
  });

  it("blocks a license that has not started", () => {
    expect(
      evaluate({ licenseStart: "2026-09-01", licenseExpiration: "2026-09-30" }).reasons.map(
        ({ code }) => code,
      ),
    ).toContain("license_not_started");
  });

  it("blocks an invalid license window", () => {
    expect(
      evaluate({ licenseStart: "2026-09-01", licenseExpiration: "2026-08-30" }).reasons.map(
        ({ code }) => code,
      ),
    ).toContain("invalid_license_window");
  });

  it("blocks a region outside the allowlist", () => {
    expect(evaluate({}, "US").reasons.map(({ code }) => code)).toContain("region_not_allowed");
  });

  it("allows any region when the license is global", () => {
    expect(evaluate({ allowedRegions: ["global"] }, "US").decision).toBe("allow");
  });

  it("blocks uncleared model and creative approvals", () => {
    const codes = evaluate({ modelReleaseStatus: "pending", creativeApprovalStatus: "rejected" }).reasons.map(
      ({ code }) => code,
    );
    expect(codes).toEqual(expect.arrayContaining(["model_release_not_cleared", "creative_not_approved"]));
  });

  it("fails closed when required values are absent", () => {
    const result = evaluate({
      rightsOwner: undefined,
      licenseReference: undefined,
      licenseStart: undefined,
      licenseExpiration: undefined,
      allowedRegions: [],
    });
    expect(result.decision).toBe("block");
    expect(result.reasons).toHaveLength(5);
  });
});

describe("parseCloudinaryRightsMetadata", () => {
  it("maps external IDs and normalizes set values", () => {
    expect(
      parseCloudinaryRightsMetadata({
        [RIGHTS_FIELD_IDS.owner]: " Example Studios ",
        [RIGHTS_FIELD_IDS.reference]: "LIC-42",
        [RIGHTS_FIELD_IDS.startsOn]: "2026-08-01",
        [RIGHTS_FIELD_IDS.expiresOn]: "2026-08-30",
        [RIGHTS_FIELD_IDS.regions]: ["KE", "GB"],
        [RIGHTS_FIELD_IDS.modelRelease]: "APPROVED",
        [RIGHTS_FIELD_IDS.creativeApproval]: "approved",
      }),
    ).toEqual({
      rightsOwner: "Example Studios",
      licenseReference: "LIC-42",
      licenseStart: "2026-08-01",
      licenseExpiration: "2026-08-30",
      allowedRegions: ["ke", "gb"],
      modelReleaseStatus: "approved",
      creativeApprovalStatus: "approved",
    });
  });
});
