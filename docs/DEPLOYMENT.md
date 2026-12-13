# Static Website Deployment Guide

UNO Clash compiles to static HTML, JS, CSS, SVG, and PWA assets in `dist/` and requires **no backend, no database server, no environment secrets, and no API keys**.

## Build Locally

```bash
npm install
npm run build
npm run preview
```

### Google Search / Absolute Sitemap URLs

When deploying to your production domain, pass `VITE_SITE_URL` so `dist/robots.txt`, `dist/sitemap.xml`, and canonical/OG tags automatically use full `https://` URLs for Google Search Console:

```bash
VITE_SITE_URL=https://your-domain.com npm run build
```

## Supported Static Hosts

### 1. Vercel
- Included `vercel.json` configures SPA fallback rewrites (`/(.*) -> /index.html`), immutable `/assets/` caching, and `must-revalidate` for `sw.js`.
- Deploy: `npx vercel --prod` or connect the repository in Vercel with Build Command `npm run build` and Output Directory `dist`.

### 2. Netlify
- Included `netlify.toml` and `public/_redirects` configure `/* -> /index.html 200` SPA routing.
- Deploy with Build Command `npm run build` and Publish Directory `dist`.

### 3. Cloudflare Pages
- Build Command: `npm run build`
- Build Output Directory: `dist`
- `public/_redirects` automatically handles SPA route fallback.

### 4. GitHub Pages
- Set `VITE_BASE_PATH=/<repo-name>/` during build, or set `VITE_USE_HASH_ROUTER=true` if serving from a subpath without server rewrites:
  ```bash
  VITE_BASE_PATH=/uno-clash/ VITE_USE_HASH_ROUTER=true npm run build
  ```
- Publish `dist/`.

### 5. Hostinger Static Hosting (Apache `.htaccess`)
Create `.htaccess` in `public_html` alongside the contents of `dist/`:
```apache
RewriteEngine On
RewriteBase /
RewriteRule ^index\.html$ - [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]
```

### 6. Nginx Static Hosting
Use the included `nginx.conf` (`try_files $uri $uri/ /index.html;`) and serve over HTTPS so Service Worker & PWA installation work in all browsers.
