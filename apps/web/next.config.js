//@ts-check

const apiUrl = process.env.API_URL ?? 'http://localhost:3333';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Proxy /api/* to the Nest backend so the browser talks to one origin.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

module.exports = nextConfig;
