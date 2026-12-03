import fs from 'fs';
import path from 'path';

const srcDir = path.join(process.cwd(), 'public');
const destDir = path.join(process.cwd(), 'dist');

const filesToCopy = ['config.js', 'navbar.js', 'footer.js', 'search-tracker.js', 'robots.txt'];

for (const file of filesToCopy) {
  const src = path.join(srcDir, file);
  const dest = path.join(destDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`Copied ${file} to dist/`);
  } else {
    console.warn(`File ${file} does not exist in public/`);
  }
}

// Copy assets directory recursively
const srcAssets = path.join(srcDir, 'assets');
const destAssets = path.join(destDir, 'assets');

function copyFolderSync(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from).forEach(element => {
    const srcPath = path.join(from, element);
    const destPath = path.join(to, element);
    if (fs.lstatSync(srcPath).isDirectory()) {
      copyFolderSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  });
}

copyFolderSync(srcAssets, destAssets);
const distIndex = path.join(destDir, 'index.html');
if (fs.existsSync(distIndex)) {
  const ts = new Date().toISOString();
  fs.appendFileSync(distIndex, `\n<!-- Build TS: ${ts} -->\n`);
}

console.log('Static assets folder copied to dist/');

// Generate static sitemap.xml in dist/ for Firebase Hosting
async function generateSitemap() {
  const baseUrl = 'https://experientialholidays.info';
  const staticPages = [
    { url: '/', priority: '1.0', changefreq: 'daily' },
    { url: '/about', priority: '0.8', changefreq: 'monthly' },
    { url: '/contact', priority: '0.8', changefreq: 'monthly' },
    { url: '/submit', priority: '0.9', changefreq: 'weekly' },
    { url: '/privacy', priority: '0.3', changefreq: 'yearly' },
    { url: '/terms', priority: '0.3', changefreq: 'yearly' },
  ];

  const dynamicUrls = [];
  const todayStr = new Date().toISOString().split('T')[0];

  try {
    const projectId = 'submit-a';
    let pageToken = '';
    let pages = 0;

    do {
      const apiUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/retreats?pageSize=300` +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
      const response = await fetch(apiUrl);
      if (!response.ok) break;
      const data = await response.json();
      const docs = data.documents || [];

      for (const doc of docs) {
        const fields = doc.fields || {};
        const isHidden = !!(fields.isHidden && fields.isHidden.booleanValue);
        if (isHidden) continue;

        const isFlexible = !!(fields.flexibleDates && fields.flexibleDates.booleanValue);
        const endDate = (fields.endDate && fields.endDate.stringValue) || (fields.startDate && fields.startDate.stringValue) || '';
        if (!isFlexible && endDate && endDate < todayStr) continue;

        const slug = (fields.slug && fields.slug.stringValue) || doc.name.split('/').pop();
        const updatedAt = doc.updateTime || new Date().toISOString();
        if (slug) {
          dynamicUrls.push({
            url: `/experience/${encodeURIComponent(slug)}`,
            lastmod: updatedAt.split('T')[0],
            priority: '0.8',
            changefreq: 'weekly',
          });
        }
      }

      pageToken = data.nextPageToken || '';
      pages++;
    } while (pageToken && pages < 20);
  } catch (err) {
    console.warn('Warning: could not fetch retreats for sitemap.xml:', err.message);
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  for (const p of staticPages) {
    xml += `  <url>\n    <loc>${baseUrl}${p.url}</loc>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>\n`;
  }
  for (const p of dynamicUrls) {
    xml += `  <url>\n    <loc>${baseUrl}${p.url}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>\n`;
  }

  xml += `</urlset>\n`;
  fs.writeFileSync(path.join(destDir, 'sitemap.xml'), xml, 'utf-8');
  console.log(`Generated dist/sitemap.xml (${staticPages.length} static + ${dynamicUrls.length} experience URLs)`);
}

await generateSitemap();

