export default {
  routes: [
    {
      method: 'POST',
      path: '/rights-demo/check',
      handler: 'rights-demo.check',
      config: {
        auth: false,
      },
    },
  ],
};
