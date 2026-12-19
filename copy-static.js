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
    if (element === 'aistudio') return;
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

function getStr(field) {
  return field && typeof field.stringValue === 'string' ? field.stringValue : '';
}

function getBool(field) {
  return !!(field && field.booleanValue);
}

function getStrArr(field) {
  if (!field || !field.arrayValue || !Array.isArray(field.arrayValue.values)) return [];
  return field.arrayValue.values
    .map(v => (v && typeof v.stringValue === 'string' ? v.stringValue : ''))
    .filter(Boolean);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(String(str || '').replace(/\s+/g, ' ').trim());
}

function isImageUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.split('?')[0].toLowerCase();
  return (
    cleanUrl.endsWith('.jpg') ||
    cleanUrl.endsWith('.jpeg') ||
    cleanUrl.endsWith('.png') ||
    cleanUrl.endsWith('.gif') ||
    cleanUrl.endsWith('.webp')
  );
}

function formatDisplayDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
    if (isNaN(dateObj.getTime())) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${dateObj.getDate()} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

function hasValidPhone(phone) {
  if (!phone) return false;
  return String(phone).replace(/\D/g, '').length >= 6;
}

function formatExternalUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function buildPrerenderedHtml(template, baseUrl, retreat) {
  const {
    slug,
    name,
    city,
    state,
    location,
    subCategories,
    hashtags,
    startDate,
    endDate,
    startTime,
    endTime,
    flexibleDates,
    description,
    contribution,
    inclusions,
    orgInfo,
    contactName,
    orgContactEmail,
    contactWhatsApp,
    contactNumber,
    externalLinks,
    moreDetailsLink,
    firstImageUrl,
  } = retreat;

  const canonicalUrl = `${baseUrl}/experience/${encodeURIComponent(slug)}`;
  const rawDesc = (description || `Discover ${name} in ${location}.`).replace(/\s+/g, ' ').trim();
  const shortDesc = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trim()}...` : rawDesc;
  const ogImage = firstImageUrl || `${baseUrl}/assets/share-image.jpg`;

  const headMetaBlock = [
    `<link rel="canonical" id="dynamic-canonical" href="${escapeAttr(canonicalUrl)}">`,
    `    <meta property="og:url" id="dynamic-og-url" content="${escapeAttr(canonicalUrl)}">`,
    `    <meta name="twitter:card" content="summary_large_image">`,
    `    <meta name="twitter:title" content="${escapeAttr(name)} | Experiential Holidays">`,
    `    <meta name="twitter:description" content="${escapeAttr(shortDesc)}">`,
    `    <meta name="twitter:image" content="${escapeAttr(ogImage)}">`,
  ].join('\n');

  const eventSchema = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    description: rawDesc,
    url: canonicalUrl,
    image: [ogImage],
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: location,
      address: {
        '@type': 'PostalAddress',
        addressLocality: city,
        addressRegion: state,
        addressCountry: 'IN',
      },
    },
  };
  if (!flexibleDates && startDate) eventSchema.startDate = startDate;
  if (!flexibleDates && endDate) eventSchema.endDate = endDate;
  if (orgInfo) {
    eventSchema.organizer = {
      '@type': 'Organization',
      name: orgInfo,
    };
  }
  const safeJsonLd = JSON.stringify(eventSchema, null, 4).replace(/<\//g, '<\\/');
  const schemaBlock = `<script type="application/ld+json">\n${safeJsonLd}\n    </script>`;

  // Build visible pre-rendered body sections
  let topHtml = '';
  if (subCategories.length > 0) {
    topHtml += `<div class="mb-3 flex flex-row flex-wrap gap-2 pr-12">${subCategories
      .map(
        c =>
          `<div><a href="/?category=${encodeURIComponent(c)}" class="cat-badge cursor-pointer hover:bg-[#ebdcd4] transition inline-block text-xs font-bold bg-[#f5ede8] text-[#a37c6b] px-3 py-1.5 rounded-full border border-[#e8dad0]">${escapeHtml(c)}</a></div>`
      )
      .join('')}</div>`;
  }
  if (hashtags.length > 0) {
    topHtml += `<div class="mb-4 pr-12"><p class="text-xl font-bold text-stone-500 mb-2">${hashtags
      .map(
        tag =>
          `<a href="/?tag=${encodeURIComponent(tag.replace(/^#/, ''))}" class="cursor-pointer hover:text-stone-700 transition">${escapeHtml(tag)}</a>`
      )
      .join(' ')}</p></div>`;
  }
  if (name) {
    topHtml += `<h2 class="text-3xl font-black text-stone-800 leading-tight mb-2">${escapeHtml(name)}</h2>`;
  }
  if (location) {
    topHtml += `<p class="text-xl font-bold text-stone-500 mb-2">📍 ${escapeHtml(location)}</p>`;
  }
  if (flexibleDates || startDate || endDate) {
    const startDisp = formatDisplayDate(startDate);
    const endDisp = formatDisplayDate(endDate);
    topHtml += `<div class="bg-white p-5 rounded-2xl border border-slate-100 mt-4 mb-6" style="border-color: var(--border-soft);">
      <p class="text-xs font-bold text-stone-400 uppercase mb-1 tracking-wider">Schedule</p>
      ${flexibleDates ? `<p class="font-bold text-[#a37c6b] text-base flex items-center gap-1.5">📅 Flexible Dates (check description for dates)</p>` : ''}
      ${!flexibleDates && startDate ? `<p class="font-bold text-stone-700">Starts: ${escapeHtml(startDisp)}${startTime ? ` at ${escapeHtml(startTime)}` : ''}</p>` : ''}
      ${!flexibleDates && endDate ? `<p class="font-bold text-stone-700">Ends: ${escapeHtml(endDisp)}${endTime ? ` at ${escapeHtml(endTime)}` : ''}</p>` : ''}
    </div>`;
  }

  let carouselHtml = '';
  if (firstImageUrl) {
    carouselHtml = `<div id="modal-carousel-main" class="carousel-main"><div class="carousel-item"><img src="${escapeAttr(firstImageUrl)}" alt="${escapeAttr(name)}" class="carousel-image" decoding="async"></div></div>`;
  }

  let bottomHtml = '';
  if (description) {
    bottomHtml += `<div class="section-label">Overview</div><p class="whitespace-pre-line text-stone-600 leading-relaxed mb-6">${escapeHtml(description.trim())}</p>`;
  }
  if (contribution || inclusions) {
    bottomHtml += `<div class="section-label">Contribution</div>`;
    if (contribution) {
      bottomHtml += `<p class="font-bold text-stone-800 text-lg whitespace-pre-wrap">${escapeHtml(contribution)}</p>`;
    }
    if (inclusions) {
      bottomHtml += `<p class="text-stone-500 italic text-base mt-2 whitespace-pre-wrap">${escapeHtml(inclusions)}</p>`;
    }
  }
  if (orgInfo || contactName || orgContactEmail || contactWhatsApp || contactNumber) {
    bottomHtml += `<div class="section-label">Host Information</div>`;
    if (orgInfo) {
      bottomHtml += `<p class="font-bold text-stone-800 whitespace-pre-wrap">${escapeHtml(orgInfo)}</p>`;
    }
    const contactDetails = [
      contactName,
      orgContactEmail,
      hasValidPhone(contactWhatsApp) ? `WA: ${contactWhatsApp}` : '',
      hasValidPhone(contactNumber) ? `Ph: ${contactNumber}` : '',
    ]
      .filter(Boolean)
      .map(escapeHtml)
      .join(' | ');
    if (contactDetails) {
      bottomHtml += `<p class="text-stone-500 text-base mt-1">${contactDetails}</p>`;
    }
  }
  if (externalLinks.length > 0) {
    bottomHtml += `<div class="section-label">Related Links</div><div class="flex flex-col gap-2 mb-6">${externalLinks
      .map(l => {
        const href = formatExternalUrl(l);
        return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline hover:text-blue-800 truncate">${escapeHtml(l)}</a>`;
      })
      .join('')}</div>`;
  }
  if (moreDetailsLink) {
    const formattedDetailsUrl = formatExternalUrl(moreDetailsLink);
    bottomHtml += `<div class="mt-8 mb-3"><a href="${escapeAttr(formattedDetailsUrl)}" target="_blank" rel="noopener noreferrer" class="btn-more-details block w-full text-center font-bold py-3.5 px-6 rounded-2xl transition shadow-md hover:opacity-90 flex items-center justify-center gap-2 text-white text-base" style="background-color: var(--accent);"><span>🌐</span><span>Check Details</span></a></div>`;
  }

  let html = template;
  html = html.replace(/<title>.*?<\/title>/, () => `<title>${escapeHtml(name)} | Experiential Holidays</title>`);
  html = html.replace(
    /<meta name="description" content=".*?">/,
    () => `<meta name="description" content="${escapeAttr(shortDesc)}">`
  );
  html = html.replace(
    /<meta property="og:title" content=".*?">/,
    () => `<meta property="og:title" content="${escapeAttr(name)} | Experiential Holidays">`
  );
  html = html.replace(
    /<meta property="og:description" content=".*?">/,
    () => `<meta property="og:description" content="${escapeAttr(shortDesc)}">`
  );
  html = html.replace(
    /<meta property="og:image" content=".*?">/,
    () => `<meta property="og:image" content="${escapeAttr(ogImage)}">`
  );
  html = html.replace(
    /<!-- PRERENDER_HEAD_META_START -->[\s\S]*?<!-- PRERENDER_HEAD_META_END -->/,
    () => headMetaBlock
  );
  html = html.replace(
    /<!-- PRERENDER_SCHEMA_START -->[\s\S]*?<!-- PRERENDER_SCHEMA_END -->/,
    () => schemaBlock
  );
  html = html.replace(
    /<!-- PRERENDER_LOADING_START -->[\s\S]*?<!-- PRERENDER_LOADING_END -->/,
    () => ''
  );
  html = html.replace('<!-- PRERENDER_TOP_INFO -->', () => topHtml);
  html = html.replace('<!-- PRERENDER_CAROUSEL -->', () => carouselHtml);
  html = html.replace('<!-- PRERENDER_CONTENT -->', () => bottomHtml);

  return html;
}

// Generate static sitemap.xml and pre-rendered experience pages in dist/ for Firebase Hosting
async function generateSeoArtifacts() {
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
  const activeRetreats = [];
  const todayStr = new Date().toISOString().split('T')[0];

  try {
    const projectId = 'submit-a';
    let pageToken = '';
    let pages = 0;

    do {
      const apiUrl =
        `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/retreats?pageSize=300` +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
      const response = await fetch(apiUrl);
      if (!response.ok) break;
      const data = await response.json();
      const docs = data.documents || [];

      for (const doc of docs) {
        const fields = doc.fields || {};
        const isHidden = getBool(fields.isHidden);
        if (isHidden) continue;

        const isFlexible = getBool(fields.flexibleDates);
        const endDate = getStr(fields.endDate) || getStr(fields.startDate);
        if (!isFlexible && endDate && endDate < todayStr) continue;

        const slug = getStr(fields.slug) || doc.name.split('/').pop();
        const updatedAt = doc.updateTime || new Date().toISOString();
        if (!slug) continue;

        dynamicUrls.push({
          url: `/experience/${encodeURIComponent(slug)}`,
          lastmod: updatedAt.split('T')[0],
          priority: '0.8',
          changefreq: 'weekly',
        });

        const name = getStr(fields.retreatName) || getStr(fields.Name) || 'Experience Details';
        const city = getStr(fields.city) || getStr(fields.City);
        const state = getStr(fields.state) || getStr(fields.State);
        let location = `${city}${city && state ? ', ' : ''}${state}`;
        location = location ? `${location}, India` : 'India';

        const fileUrls = getStrArr(fields.fileUrls);
        const firstImageUrl = fileUrls.find(isImageUrl) || '';

        activeRetreats.push({
          slug,
          name,
          city,
          state,
          location,
          subCategories: getStrArr(fields.subCategories),
          hashtags: getStrArr(fields.hashtags),
          startDate: getStr(fields.startDate),
          endDate: getStr(fields.endDate),
          startTime: getStr(fields.startTime),
          endTime: getStr(fields.endTime),
          flexibleDates: isFlexible,
          description: getStr(fields.description),
          contribution: getStr(fields.contribution),
          inclusions: getStr(fields.inclusionsExclusions),
          orgInfo: getStr(fields.orgInfo),
          contactName: getStr(fields.contactName),
          orgContactEmail: getStr(fields.orgContactEmail),
          contactWhatsApp: getStr(fields.contactWhatsApp),
          contactNumber: getStr(fields.contactNumber),
          externalLinks: getStrArr(fields.externalLinks),
          moreDetailsLink: getStr(fields.moreDetailsLink),
          firstImageUrl,
        });
      }

      pageToken = data.nextPageToken || '';
      pages++;
    } while (pageToken && pages < 20);
  } catch (err) {
    console.warn('Warning: could not fetch retreats for SEO generation:', err.message);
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

  // Pre-render individual static HTML pages for each active experience
  const expTemplatePath = path.join(destDir, 'experience.html');
  if (fs.existsSync(expTemplatePath) && activeRetreats.length > 0) {
    const expTemplate = fs.readFileSync(expTemplatePath, 'utf-8');
    const expOutDir = path.join(destDir, 'experience');
    fs.mkdirSync(expOutDir, { recursive: true });

    let prerenderedCount = 0;
    for (const retreat of activeRetreats) {
      const s = retreat.slug;
      if (!s || s.includes('/') || s.includes('\\') || s.includes('..') || s.includes('\0')) continue;
      const renderedHtml = buildPrerenderedHtml(expTemplate, baseUrl, retreat);
      fs.writeFileSync(path.join(expOutDir, `${s}.html`), renderedHtml, 'utf-8');
      prerenderedCount++;
    }
    console.log(`Pre-rendered ${prerenderedCount} experience HTML pages in dist/experience/`);
  }
}

await generateSeoArtifacts();
