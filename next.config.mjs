/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ""
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/plan.html", destination: "/plan", permanent: true },
      { source: "/scanner.html", destination: "/scanner", permanent: true },
      { source: "/progress.html", destination: "/progress", permanent: true },
      { source: "/nutrition.html", destination: "/nutrition", permanent: true },
      { source: "/calculator.html", destination: "/calculator", permanent: true },
      { source: "/demos.html", destination: "/demos", permanent: true },
      { source: "/experts.html", destination: "/experts", permanent: true },
      { source: "/pricing.html", destination: "/pricing", permanent: true },
      { source: "/admin.html", destination: "/admin", permanent: true }
    ];
  }
};

export default nextConfig;
