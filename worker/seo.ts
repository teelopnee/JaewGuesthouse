/**
 * seo.ts
 * Fills index.html before it is sent, from the same room summary the page uses
 * (src/utils/siteSummary.ts), so search engines and link previews (Facebook / LINE) always
 * describe the rooms that are open right now:
 *  - meta description, og:description, twitter:description
 *  - canonical / og:url / og:image and Google "LodgingBusiness" info (JSON-LD)
 *  - readable content inside <div id="root"> (name, room types + starting prices, LINE / phone)
 *    that shows instantly on slow mobile data and is replaced by the app when it starts
 *  - the public state (same as GET /api/state for a guest), so the app starts with the real
 *    open rooms instead of showing every room for a moment
 * Also serves robots.txt and sitemap.xml for search engines.
 */

import { GUESTHOUSE_CONFIG, phoneDisplayNumber } from '../src/data/config';
import { ROOMS_DATA } from '../src/data/roomsData';
import { getRentals } from '../src/utils/rentalUtils';
import { applyRoomOverrides, formatBaht, getSiteSummary, SiteSummary } from '../src/utils/siteSummary';
import type { GuesthouseConfig } from '../src/types';
import type { Settings } from './store';

const SHARE_IMAGE = '/images/room_33_interior_1791728201467.jpg';
/** Same pin as the map on the page (LocationGuideSection). */
const GEO = { latitude: 13.2998882, longitude: 100.9008211 };
const ADDRESS = {
  streetAddress: 'แหลมแท่น ถนนเลียบหาดบางแสน',
  addressLocality: 'ตำบลแสนสุข',
  addressRegion: 'ชลบุรี',
  postalCode: '20130',
  addressCountry: 'TH',
};
const AMENITIES = ['Air conditioning', 'TV', 'Refrigerator', 'Water heater'];
/** Used when no room is open (or before anything is known): no numbers that could be wrong. */
export const FALLBACK_DESCRIPTION =
  'ที่พักแหลมแท่น ข้ามถนนถึงทะเล ห่างหาดบางแสน 300 ม. มีห้องคู่ ห้องครอบครัว และห้องสำหรับก๊วนใหญ่ จองง่ายผ่าน LINE';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** JSON that is safe inside a <script> tag: "<" is written as its JSON escape, so "</script>" can never appear. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\' + 'u003c');
}

/** https://host of this request. */
export function siteBase(request: Request): string {
  return new URL(request.url).origin;
}

/** Default guesthouse info + what the admin saved (blank values keep the default). */
export function activeGuesthouse(settings: Pick<Settings, 'guesthouseConfig'>): GuesthouseConfig {
  const merged = { ...GUESTHOUSE_CONFIG };
  for (const [k, v] of Object.entries(settings.guesthouseConfig || {})) {
    if (k in merged && typeof v === 'string' && v.trim() !== '') {
      (merged as Record<string, string>)[k] = v.trim();
    }
  }
  return merged;
}

export function siteSummaryFor(settings: Pick<Settings, 'roomOverrides'>): SiteSummary {
  return getSiteSummary(applyRoomOverrides(settings.roomOverrides, ROOMS_DATA));
}

/** "0641455635" -> "+66-64-145-5635" */
export function internationalPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('66') ? digits.slice(2) : digits.replace(/^0/, '');
  if (local.length === 9) return `+66-${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}`;
  return `+66-${local}`;
}

/** "14:00 น." / "14.00" / "2 pm"(no) -> "14:00"; anything that isn't a clock time -> undefined. */
export function clockTime(text: unknown): string | undefined {
  const m = /(^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/.exec(String(text ?? ''));
  return m ? `${m[2].padStart(2, '0')}:${m[3]}` : undefined;
}

/** A check-in / check-out time the owner actually saved (not the built-in default text). */
function savedTime(settings: Pick<Settings, 'guesthouseConfig'>, key: 'checkInTime' | 'checkOutTime') {
  const v = settings.guesthouseConfig?.[key];
  if (typeof v !== 'string' || !v.trim() || v.trim() === GUESTHOUSE_CONFIG[key].trim()) return undefined;
  return clockTime(v);
}

export interface SeoText {
  description: string;
  shareDescription: string;
}

export function seoText(gh: GuesthouseConfig, s: SiteSummary): SeoText {
  if (!s.roomCount || !s.minPrice) return { description: FALLBACK_DESCRIPTION, shareDescription: FALLBACK_DESCRIPTION };
  const phone = phoneDisplayNumber(gh);
  return {
    description:
      `${gh.name} ที่พักแหลมแท่น ข้ามถนนถึงทะเล ห่างหาดบางแสนประมาณ 300 เมตร ใกล้วอคกิ้งสตรีท ` +
      `มี${s.roomTypesText} พักได้ ${s.guestRangeText} ราคาวันธรรมดาเริ่มต้น ${formatBaht(s.minPrice)} บาท/คืน ` +
      `จองง่ายผ่าน LINE ${gh.lineId} หรือโทร ${phone}`,
    shareDescription:
      `ข้ามถนนถึงทะเล ห่างหาดบางแสน 300 ม. • ${s.roomTypesText} • พัก ${s.guestRangeText} • ` +
      `เริ่มต้น ${formatBaht(s.minPrice)}.-/คืน • จองผ่าน LINE ${gh.lineId}`,
  };
}

export function buildJsonLd(base: string, settings: Pick<Settings, 'guesthouseConfig'>, s: SiteSummary) {
  const gh = activeGuesthouse(settings);
  const checkinTime = savedTime(settings, 'checkInTime');
  const checkoutTime = savedTime(settings, 'checkOutTime');
  return {
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    name: gh.name,
    alternateName: gh.nameEn,
    description: seoText(gh, s).description,
    url: `${base}/`,
    image: `${base}${SHARE_IMAGE}`,
    telephone: internationalPhone(gh.phonePrimary),
    ...(s.minPrice ? { priceRange: `฿${formatBaht(s.minPrice)} - ฿${formatBaht(s.maxPrice)}` } : {}),
    currenciesAccepted: 'THB',
    address: { '@type': 'PostalAddress', ...ADDRESS },
    geo: { '@type': 'GeoCoordinates', ...GEO },
    hasMap: gh.googleMapsUrl,
    sameAs: [gh.lineOaUrl],
    ...(s.roomCount ? { numberOfRooms: s.roomCount } : {}),
    amenityFeature: AMENITIES.map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
    // Only once the owner has saved real times in the admin settings
    ...(checkinTime ? { checkinTime } : {}),
    ...(checkoutTime ? { checkoutTime } : {}),
  };
}

function headTags(base: string, settings: Settings, s: SiteSummary): string {
  const gh = activeGuesthouse(settings);
  return [
    `<link rel="canonical" href="${escapeHtml(base)}/" />`,
    `<meta property="og:url" content="${escapeHtml(base)}/" />`,
    `<meta property="og:image" content="${escapeHtml(base + SHARE_IMAGE)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(`ห้องพัก ${gh.name}`)}" />`,
    `<script type="application/ld+json">${scriptJson(buildJsonLd(base, settings, s))}</script>`,
  ].join('\n    ');
}

/**
 * Plain HTML + inline styles (no Tailwind / React needed): what search engines and slow phones
 * see first. React replaces it when the app starts.
 */
export function staticContent(settings: Pick<Settings, 'guesthouseConfig'>, s: SiteSummary): string {
  const gh = activeGuesthouse(settings);
  const phone = escapeHtml(phoneDisplayNumber(gh));
  const rentals = getRentals(gh).available;
  const btn =
    'display:flex;align-items:center;justify-content:center;gap:8px;padding:14px 16px;border-radius:16px;font-weight:800;font-size:15px;text-decoration:none;';
  const types = s.roomTypeDetails
    .map((t) => {
      const guests =
        /ท่าน/.test(t.label) || !t.maxGuests
          ? ''
          : ` · ${t.minGuests < t.maxGuests ? `${t.minGuests}–${t.maxGuests}` : t.maxGuests} ท่าน`;
      const price = t.minPrice ? `เริ่มต้น ${formatBaht(t.minPrice)}.-/คืน` : 'ติดต่อสอบถาม';
      return (
        `<li style="display:flex;justify-content:space-between;gap:12px;padding:10px 12px;border-bottom:1px solid #e0f2fe;">` +
        `<span>${escapeHtml(t.label + guests)}</span><b style="color:#0284c7;white-space:nowrap;">${price}</b></li>`
      );
    })
    .join('');
  const rentalLine = rentals.length
    ? `<p style="margin:0 0 6px;">🛵 เช่า${rentals
        .map((r) => `${r.key === 'electric' ? 'มอไซค์ไฟฟ้า' : 'มอไซค์'} ${formatBaht(r.price)}.-/วัน`)
        .join(' · ')}</p>`
    : '';

  return `
      <div style="min-height:100vh;background:#f8fafc;font-family:Prompt,system-ui,sans-serif;color:#0f172a;">
        <main style="max-width:28rem;margin:0 auto;padding:20px 16px 28px;">
          <div style="display:flex;align-items:center;gap:12px;margin:0 0 16px;">
            <div style="flex:none;width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,#0ea5e9,#0d9488);display:flex;align-items:center;justify-content:center;color:#fff;font-size:22px;">🌊</div>
            <div>
              <h1 style="font-size:20px;line-height:1.3;font-weight:800;margin:0;">${escapeHtml(gh.name)}</h1>
              <p style="margin:2px 0 0;color:#0284c7;font-weight:700;font-size:14px;">ข้ามถนนถึงทะเล ห่างหาดบางแสน ~300 ม.</p>
            </div>
          </div>
          ${
            types
              ? `<h2 style="font-size:15px;font-weight:800;margin:0 0 6px;">ห้องพักที่เปิดให้จอง (${s.roomCount} ห้อง)</h2>
          <ul style="list-style:none;margin:0 0 4px;padding:0;background:#fff;border:1px solid #e0f2fe;border-radius:16px;font-size:14px;">${types}</ul>
          <p style="margin:0 0 14px;font-size:12px;color:#64748b;">ราคาวันธรรมดา (คืนวันอาทิตย์–ศุกร์) • พักได้ ${escapeHtml(s.guestRangeText)}</p>`
              : ''
          }
          <div style="font-size:13px;color:#334155;margin:0 0 18px;">
            <p style="margin:0 0 6px;">❄️ ทุกห้องมี แอร์ ทีวี ตู้เย็น เครื่องทำน้ำอุ่น</p>
            ${rentalLine}
          </div>
          <a href="${escapeHtml(gh.lineOaUrl)}" style="${btn}background:#06C755;color:#fff;margin-bottom:10px;">💬 ทัก LINE จองที่พัก ${escapeHtml(gh.lineId)}</a>
          <a href="tel:${escapeHtml(gh.phonePrimary.replace(/[^\d+]/g, ''))}" style="${btn}background:#f0f9ff;color:#0c4a6e;border:1px solid #bae6fd;">📞 โทร ${phone}</a>
          <p style="margin:18px 0 0;text-align:center;font-size:12px;color:#64748b;"><span style="display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-2px;border:2px solid #bae6fd;border-top-color:#0284c7;border-radius:50%;animation:jaew-spin 0.8s linear infinite;"></span>กำลังโหลดห้องว่างล่าสุด...</p>
        </main>
        <style>@keyframes jaew-spin{to{transform:rotate(360deg)}}</style>
      </div>
    `;
}

/** index.html filled in for this request (Cloudflare HTMLRewriter). */
export async function renderIndexHtml(
  template: string,
  base: string,
  settings: Settings,
  publicState?: unknown
): Promise<string> {
  const summary = siteSummaryFor(settings);
  const gh = activeGuesthouse(settings);
  const text = seoText(gh, summary);
  const setContent = (content: string) => ({
    element(el: Element) {
      el.setAttribute('content', content);
    },
  });
  const rewriter = new HTMLRewriter()
    .on('meta[name="description"]', setContent(text.description))
    .on('meta[property="og:description"]', setContent(text.shareDescription))
    .on('meta[name="twitter:description"]', setContent(text.shareDescription))
    .on('head', {
      element(el) {
        el.append(`    ${headTags(base, settings, summary)}\n  `, { html: true });
      },
    })
    .on('div#root', {
      element(el) {
        el.setInnerContent(staticContent(settings, summary), { html: true });
      },
    })
    .on('body', {
      element(el) {
        if (publicState !== undefined) {
          el.prepend(`<script id="jaew-state" type="application/json">${scriptJson(publicState)}</script>`, {
            html: true,
          });
        }
      },
    });
  return rewriter.transform(new Response(template, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })).text();
}

export function robotsTxt(base: string): string {
  return ['User-agent: *', 'Allow: /', 'Disallow: /api/', '', `Sitemap: ${base}/sitemap.xml`, ''].join('\n');
}

export function sitemapXml(base: string, settings: Settings): string {
  const lastmod = (Date.parse(settings.updatedAt) > 0 ? settings.updatedAt : new Date().toISOString()).slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${escapeHtml(base)}/</loc><lastmod>${lastmod}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>
</urlset>
`;
}
