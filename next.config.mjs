/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: process.env.BASEPATH,

  // External packages to exclude from server bundling (fixes PDFKit missing font assets)
  serverExternalPackages: ['pdfkit'],

  // Prevent a browser holding an older deployment from invoking a Server Action
  // that no longer exists after a Hostinger release. Set DEPLOYMENT_VERSION to a
  // new, unique value for every production deployment.
  deploymentId: process.env.DEPLOYMENT_VERSION,
  env: {
    NEXT_PUBLIC_BASE_PATH: process.env.BASEPATH || ''
  },
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    // Shared hosts may report many CPU cores while enforcing a much lower
    // process/thread limit. Keep static generation within that limit.
    cpus: 2,
    serverActions: {
      bodySizeLimit: '5mb'
    },
    optimizePackageImports: [
      '@mui/material',
      '@mui/icons-material',
      '@mui/lab',
      'lucide-react',
      '@iconify/react',
      'apexcharts',
      'recharts',
      'date-fns',
      '@fullcalendar/react',
      '@tiptap/react'
    ]
  },
  redirects: async () => {
    return [
      {
        source: '/:lang(en|ps|fa)',
        destination: '/:lang/dashboard',
        permanent: true,
        locale: false
      },
      {
        source: '/:lang(en|ps|fa)/dashboards/analytics',
        destination: '/:lang/dashboard',
        permanent: true,
        locale: false
      },
      {
        source: '/:lang(en|ps|fa)/dashboards',
        destination: '/:lang/dashboard',
        permanent: true,
        locale: false
      }
    ]
  }
}

export default nextConfig
