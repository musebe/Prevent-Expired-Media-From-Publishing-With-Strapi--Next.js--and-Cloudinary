export const POLICY_VERSION = "2026-08-23.1";

export const RIGHTS_FIELD_IDS = {
  owner: "drm_rights_owner",
  reference: "drm_license_reference",
  startsOn: "drm_license_start",
  expiresOn: "drm_license_expiration",
  regions: "drm_allowed_regions",
  modelRelease: "drm_model_release_status",
  creativeApproval: "drm_creative_approval_status",
} as const;

const approvalValues = [
  { external_id: "approved", value: "Approved" },
  { external_id: "pending", value: "Pending" },
  { external_id: "rejected", value: "Rejected" },
  { external_id: "not_required", value: "Not required" },
] as const;

export const rightsMetadataFields = [
  {
    external_id: RIGHTS_FIELD_IDS.owner,
    label: "Rights owner",
    type: "string",
    mandatory: false,
  },
  {
    external_id: RIGHTS_FIELD_IDS.reference,
    label: "License reference",
    type: "string",
    mandatory: false,
  },
  {
    external_id: RIGHTS_FIELD_IDS.startsOn,
    label: "License starts",
    type: "date",
    mandatory: false,
  },
  {
    external_id: RIGHTS_FIELD_IDS.expiresOn,
    label: "License expires",
    type: "date",
    mandatory: false,
  },
  {
    external_id: RIGHTS_FIELD_IDS.regions,
    label: "Allowed regions",
    type: "set",
    mandatory: false,
    allow_dynamic_list_values: false,
    datasource: {
      values: [
        { external_id: "global", value: "Global" },
        { external_id: "au", value: "Australia" },
        { external_id: "ca", value: "Canada" },
        { external_id: "de", value: "Germany" },
        { external_id: "fr", value: "France" },
        { external_id: "gb", value: "United Kingdom" },
        { external_id: "jp", value: "Japan" },
        { external_id: "ke", value: "Kenya" },
        { external_id: "us", value: "United States" },
        { external_id: "za", value: "South Africa" },
      ],
    },
  },
  {
    external_id: RIGHTS_FIELD_IDS.modelRelease,
    label: "Model release status",
    type: "enum",
    mandatory: false,
    allow_dynamic_list_values: false,
    datasource: { values: approvalValues },
  },
  {
    external_id: RIGHTS_FIELD_IDS.creativeApproval,
    label: "Creative approval status",
    type: "enum",
    mandatory: false,
    allow_dynamic_list_values: false,
    datasource: { values: approvalValues },
  },
] as const;
