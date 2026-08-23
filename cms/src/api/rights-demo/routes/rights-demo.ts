export default {
  routes: [
    {
      method: 'GET',
      path: '/health',
      handler: 'rights-demo.health',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/rights-demo/check',
      handler: 'rights-demo.check',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/rights-demo/seed',
      handler: 'rights-demo.seed',
      config: {
        auth: false,
      },
    },
  ],
};
