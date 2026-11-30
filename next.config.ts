import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const nextConfig: NextConfig = {
  images:{
    remotePatterns:[
      {
        protocol: "https",
        hostname: "res.cloudinary.com"
      },
      {
        protocol: "https",
        hostname: "img.clerk.com"
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com"
      },
      {
        protocol: "https",
        hostname: "i.pravatar.cc"
      }
    ]
  },

  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000"]
    }
  },

  turbopack: {
    root: process.cwd(),
  },
};

export default withNextIntl(nextConfig);
