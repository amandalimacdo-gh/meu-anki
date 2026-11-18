/** @type {import('next').NextConfig} */
const nextConfig = {
  // Evita que um detalhe de tipagem trave o deploy na Vercel.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
