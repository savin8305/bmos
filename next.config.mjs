/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Type errors still fail the build; we only skip ESLint-as-error here so a
  // stylistic lint rule can't block a production build. Run `next lint`
  // separately if you add an ESLint config.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
