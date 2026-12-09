// Web demo for dzidziquist.com: a static build served from /reelfeel-demo/.
module.exports = ({ config }) =>
  process.env.EXPO_PUBLIC_WEB_DEMO === '1'
    ? { ...config, web: { ...config.web, output: 'single' }, experiments: { ...config.experiments, baseUrl: process.env.RF_BASE || '/reelfeel-demo' } }
    : config;
