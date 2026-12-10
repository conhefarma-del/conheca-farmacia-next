export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/', '/equipa']
      },
    ],
    sitemap: 'https://www.conhecafarmacia.com/sitemap.xml',
  }
}
