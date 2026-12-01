/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@peoplecore/shared'],
  async rewrites() {
    return [
      {
        source: '/api/backend/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/:path*`
      },
      {
        source: '/api/payroll/:path*',
        destination: `${process.env.NEXT_PUBLIC_PAYROLL_URL || 'http://localhost:8001'}/api/:path*`
      },
      {
        source: '/api/analytics/:path*',
        destination: `${process.env.NEXT_PUBLIC_ANALYTICS_URL || 'http://localhost:8002'}/api/:path*`
      }
    ];
  }
};

module.exports = nextConfig;