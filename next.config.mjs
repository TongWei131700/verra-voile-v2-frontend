export default {
  serverExternalPackages: ["@mastra/core"],
  devIndicators: false,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? '',
  ...(process.env.VERRA_STANDALONE_BUILD === '1' ? { output: 'standalone' } : {}),
};
