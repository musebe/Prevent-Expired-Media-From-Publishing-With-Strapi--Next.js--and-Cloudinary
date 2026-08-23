export const drmDecisionTable = [
  {
    rule: "Required metadata",
    condition: "Owner, reference, dates, or regions are missing or invalid",
    disposition: "block",
    control: "Cloudinary structured metadata + fail-closed validation",
  },
  {
    rule: "License window",
    condition: "Today is before the start date or after the expiration date",
    disposition: "block",
    control: "UTC calendar-date comparison",
  },
  {
    rule: "Territory",
    condition: "Target region is absent and the license is not global",
    disposition: "block",
    control: "Region allowlist",
  },
  {
    rule: "Model release",
    condition: "Status is pending, rejected, missing, or unknown",
    disposition: "block",
    control: "Release-status gate",
  },
  {
    rule: "Creative approval",
    condition: "Status is anything except approved",
    disposition: "block",
    control: "Creative approval gate",
  },
  {
    rule: "Publish",
    condition: "Every required rule passes",
    disposition: "allow",
    control: "Strapi Document Service middleware",
  },
] as const;
