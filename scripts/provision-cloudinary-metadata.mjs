import { v2 as cloudinary } from "cloudinary";

import { rightsMetadataFields } from "@media-rights/rights-policy";

const required = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(`Missing Cloudinary environment variables: ${missing.join(", ")}`);
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const response = await cloudinary.api.list_metadata_fields();
const existingIds = new Set(
  response.metadata_fields.map((field) => field.external_id),
);

for (const field of rightsMetadataFields) {
  if (existingIds.has(field.external_id)) {
    console.log(`exists  ${field.external_id}`);
    continue;
  }

  await cloudinary.api.add_metadata_field(field);
  console.log(`created ${field.external_id}`);
}
