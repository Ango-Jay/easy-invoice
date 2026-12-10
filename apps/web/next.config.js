//@ts-check

const apiUrl = process.env.API_URL ?? 'http://localhost:3333';
const isDev = process.env.NODE_ENV !== 'production';

// The pay page reads the chain from the browser, so its RPC must be reachable.
// Narrow this to your RPC origin(s) in production, e.g. "https://rpc.example.org".
const rpcConnectSrc = process.env.CSP_CONNECT_SRC ?? 'https: http://127.0.0.1:* http://localhost:*';

const csp = [
  "default-src 'self'",
  // Next injects inline bootstrap scripts; dev also needs eval for fast refresh.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${rpcConnectSrc}${isDev ? ' ws:' : ''}`,
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Proxy /api/* to the Nest backend so the browser talks to one origin
  // (session cookies stay first-party and SameSite=Strict works).
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          // Pay links carry a secret token in the path: never leak it via Referer.
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
