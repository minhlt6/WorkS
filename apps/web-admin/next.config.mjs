/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.NEXT_OUTPUT_STANDALONE === '1' ? 'standalone' : undefined,
  transpilePackages: ['@crewlink/maritime-constants', '@crewlink/shared-types'],
};

export default nextConfig;
