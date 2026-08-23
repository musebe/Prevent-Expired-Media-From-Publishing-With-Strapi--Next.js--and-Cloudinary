'use strict';

const { compileStrapi, createStrapi } = require('@strapi/strapi');

async function seedRightsDemo() {
  const appContext = await compileStrapi({ ignoreDiagnostics: true });
  const app = await createStrapi(appContext).load();

  try {
    const { seedRightsTestDrafts } = require('../dist/src/rights/test-data.js');
    const drafts = await seedRightsTestDrafts(app);

    console.log(JSON.stringify({
      success: true,
      created: drafts.length,
      drafts,
    }, null, 2));
  } finally {
    await app.destroy();
  }
}

seedRightsDemo().catch((error) => {
  console.error('The production CMS demo data could not be seeded.');
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
