const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Web demo for dzidziquist.com: swap the storage and TMDB modules for
// sample-data versions, so the demo needs no account, keys or network.
if (process.env.EXPO_PUBLIC_WEB_DEMO === '1') {
  const demo = path.join(__dirname, 'lib', 'webDemo');
  const swap = {
    [path.join(__dirname, 'lib', 'oldAccount.js')]: path.join(demo, 'oldAccount.js'),
    [path.join(__dirname, 'lib', 'icloudSync.js')]: path.join(demo, 'icloudSync.js'),
    [path.join(__dirname, 'lib', 'queries.js')]: path.join(demo, 'queries.js'),
    [path.join(__dirname, 'lib', 'tmdb.js')]: path.join(demo, 'tmdb.js'),
  };
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolved = context.resolveRequest(context, moduleName, platform);
    const filePath = resolved.type === 'sourceFile' && swap[resolved.filePath];
    return filePath ? { type: 'sourceFile', filePath } : resolved;
  };
}

module.exports = config;
