const { NxAppWebpackPlugin } = require('@nx/webpack/app-plugin');
const { join } = require('path');
const { dependencies = {} } = require('./package.json');

// With pnpm, this app's dependencies live in apps/api/node_modules, which Nx's
// default externals (root node_modules only) don't see. Keep every third-party
// dependency external (TypeORM/pg load drivers dynamically and must not be bundled);
// workspace libraries ship TypeScript source, so they stay bundled.
const externalPackages = Object.keys(dependencies).filter((name) => !name.startsWith('@easyfast-invoice/'));
const isExternal = (request) =>
  externalPackages.some((name) => request === name || request.startsWith(`${name}/`));

module.exports = {
  output: {
    path: join(__dirname, 'dist'),
    clean: true,
    ...(process.env.NODE_ENV !== 'production' && {
      devtoolModuleFilenameTemplate: '[absolute-resource-path]',
    }),
  },
  externals: [
    ({ request }, callback) => (request && isExternal(request) ? callback(null, `commonjs ${request}`) : callback()),
  ],
  plugins: [
    new NxAppWebpackPlugin({
      target: 'node',
      compiler: 'tsc',
      main: './src/main.ts',
      tsConfig: './tsconfig.app.json',
      assets: ['./src/assets'],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: false,
      sourceMap: true,
      mergeExternals: true,
    }),
  ],
};
