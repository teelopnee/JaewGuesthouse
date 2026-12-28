/**
 * Unit tests for the shared room summary (src/utils/siteSummary.ts) and the small helpers built
 * on it. Uses mock data only (a copy of the room settings as they were on 23 Nov 2026) - nothing
 * is read from or written to the live site.
 *
 * Run with: npm run test:unit   (also part of npm test)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS_DATA } from '../src/data/roomsData';
import { buildLineChatUrl, GUESTHOUSE_CONFIG } from '../src/data/config';
import {
  applyRoomOverrides,
  capacitySentence,
  getSiteSummary,
  isCheapestRoom,
} from '../src/utils/siteSummary';
import {
  calculateStayTotalPrice,
  findPriceProblems,
  formatPriceText,
  normalizePriceValue,
} from '../src/utils/pricingUtils';
import { getUpcomingHolidays } from '../src/utils/holidayUtils';
import { captureRefFromUrl, sanitizeRef, withRefNote } from '../src/utils/refTracking';
import { buildJsonLd, clockTime, internationalPhone, seoText, siteSummaryFor, staticContent } from '../worker/seo';

// ---------------------------------------------------------------------------
// Mock data: the saved room settings as they are today (19 rooms open)
// ---------------------------------------------------------------------------

const HIDDEN = [
  'sea-1', 'sea-2', 'sea-3', 'sea-4', 'sea-5', 'sea-6', 'sea-7',
  'water-3', 'water-4', 'water-5', 'water-6', 'water-7', 'water-8', 'water-9',
  'off-102', 'off-203',
  'b14-suite14', 'b14-15', 'b14-17', 'b14-18', 'b14-19', 'b14-20',
  'house-5', 'house-7', 'house-10', 'house-11', 'house-12', 'house-18',
];
const OPEN = [
  'off-201', 'off-202', 'off-204', 'off-205', 'off-206',
  'b300-301', 'b300-302', 'b300-303', 'b300-304', 'b300-305', 'b300-306',
  'b16-33', 'b16-55', 'b16-66', 'b16-77', 'b16-88',
];

function currentOverrides(): Record<string, Record<string, unknown>> {
  const o: Record<string, Record<string, unknown>> = {};
  for (const id of HIDDEN) o[id] = { isHiddenFromRental: true };
  for (const id of OPEN) o[id] = { isHiddenFromRental: false };
  // the suites as saved today (weekday 3000, Saturday etc. lower: see the price checks below)
  for (const id of ['suite-1', 'suite-2']) {
    o[id] = {
      isHiddenFromRental: false,
      priceStart: 3000,
      prices: { weekday: '3000', saturday: '800', specialSaturday: '1,000', festival: '1,200' },
    };
  }
  return o; // b16-44 has no saved change: open by default
}

const withOpened = (...ids: string[]) => {
  const o = currentOverrides();
  for (const id of ids) o[id] = { ...o[id], isHiddenFromRental: false };
  return o;
};

const heroLine = (s: ReturnType<typeof getSiteSummary>) => `${s.guestRangeText} (${s.roomTypesText})`;

// ---------------------------------------------------------------------------
// 1. getSiteSummary
// ---------------------------------------------------------------------------

test('current data (19 rooms): 2 – 10 guests, three room types, from 500', () => {
  const s = getSiteSummary(ROOMS_DATA, { roomOverrides: currentOverrides() });
  assert.equal(s.roomCount, 19);
  assert.equal(heroLine(s), '2 – 10 ท่าน (ห้องคู่, ห้องครอบครัว 4 ท่าน, ห้องชุด 2 ห้องนอน)');
  assert.equal(s.minGuests, 2);
  assert.equal(s.maxGuests, 10);
  assert.equal(s.minPrice, 500);
  assert.equal(s.maxPrice, 3000);
  assert.equal(s.minPricePerPerson, 250);
  assert.deepEqual(s.roomTypes, ['ห้องคู่', 'ห้องครอบครัว 4 ท่าน', 'ห้องชุด 2 ห้องนอน']);
  assert.equal(s.hasHouse, false);
  assert.equal(
    capacitySentence(s),
    'รองรับตั้งแต่ 2 ท่าน จนถึงยกก๊วน 10 ท่าน (ห้องคู่, ห้องครอบครัว 4 ท่าน, ห้องชุด 2 ห้องนอน)'
  );
  // nothing that is closed is mentioned
  assert.doesNotMatch(capacitySentence(s), /Seaview|บ้านพัก|15/);
});

test('opening sea-1 adds "ห้อง Seaview วิวทะเล" by itself', () => {
  const s = getSiteSummary(ROOMS_DATA, { roomOverrides: withOpened('sea-1') });
  assert.equal(s.roomCount, 20);
  assert.deepEqual(s.roomTypes, ['ห้อง Seaview วิวทะเล', 'ห้องคู่', 'ห้องครอบครัว 4 ท่าน', 'ห้องชุด 2 ห้องนอน']);
  assert.equal(s.maxGuests, 10);
  assert.equal(s.minPrice, 500);
});

test('opening house-5 raises the guest count and adds "บ้านพักทั้งหลัง"', () => {
  const s = getSiteSummary(ROOMS_DATA, { roomOverrides: withOpened('house-5') });
  assert.equal(s.roomCount, 20);
  assert.equal(s.maxGuests, 15);
  assert.equal(heroLine(s), '2 – 15 ท่าน (ห้องคู่, ห้องครอบครัว 4 ท่าน, ห้องชุด 2 ห้องนอน, บ้านพักทั้งหลัง)');
  assert.equal(s.hasHouse, true);
});

test('a kind of room that fits no group uses its building name; order never changes', () => {
  const s = getSiteSummary(ROOMS_DATA, { roomOverrides: withOpened('b14-suite14', 'house-5', 'sea-2') });
  assert.deepEqual(s.roomTypes, [
    'ห้อง Seaview วิวทะเล',
    'ห้องคู่',
    'ห้องครอบครัว 4 ท่าน',
    'ห้องชุด 2 ห้องนอน',
    'บ้านพักทั้งหลัง',
    'ตึก 14 (ห้องชุด 4-6 คน)',
  ]);
  // same result whatever order the rooms come in
  const reversed = getSiteSummary([...ROOMS_DATA].reverse(), { roomOverrides: withOpened('house-5', 'b14-suite14', 'sea-2') });
  assert.deepEqual(reversed.roomTypes, s.roomTypes);
});

test('closed rooms never count, even the cheapest; nothing open = no numbers', () => {
  const o = currentOverrides();
  for (const id of OPEN.concat('b16-44')) o[id] = { isHiddenFromRental: true };
  const s = getSiteSummary(ROOMS_DATA, { roomOverrides: o });
  assert.equal(s.roomCount, 2); // only the suites
  assert.equal(s.minPrice, 3000);
  assert.equal(heroLine(s), '10 ท่าน (ห้องชุด 2 ห้องนอน)');

  const none = getSiteSummary([]);
  assert.equal(none.roomCount, 0);
  assert.equal(none.minPrice, 0);
  assert.equal(capacitySentence(none), '');
});

test('room list with the changes already applied gives the same summary', () => {
  const rooms = applyRoomOverrides(currentOverrides());
  assert.deepEqual(getSiteSummary(rooms), getSiteSummary(ROOMS_DATA, { roomOverrides: currentOverrides() }));
  const s = getSiteSummary(rooms);
  // the "ห้อง 500.-" rooms guests see are the open ตึกสวย rooms
  const cheapest = rooms.filter((r) => !r.isHiddenFromRental && isCheapestRoom(r, s)).map((r) => r.id);
  assert.deepEqual(cheapest, ['b16-33', 'b16-44', 'b16-55', 'b16-66', 'b16-77', 'b16-88']);
});

// ---------------------------------------------------------------------------
// 2. Prices
// ---------------------------------------------------------------------------

test('prices are saved as numbers, ranges and notes stay text', () => {
  assert.equal(normalizePriceValue('1,000'), 1000);
  assert.equal(normalizePriceValue(' 3000 '), 3000);
  assert.equal(normalizePriceValue('฿1,200.-'), 1200);
  assert.equal(normalizePriceValue('800 บาท'), 800);
  assert.equal(normalizePriceValue(1500), 1500);
  assert.equal(normalizePriceValue('700 - 800'), '700 - 800');
  assert.equal(normalizePriceValue('ติดต่อสอบถาม'), 'ติดต่อสอบถาม');
  assert.equal(normalizePriceValue(''), '');
  assert.equal(normalizePriceValue(undefined), '');
  assert.equal(formatPriceText(3000), '3,000');
  assert.equal(formatPriceText(''), 'ติดต่อสอบถาม');
});

test('Saturday / holiday prices lower than the weekday price are flagged', () => {
  const suite = applyRoomOverrides(currentOverrides()).find((r) => r.id === 'suite-1')!;
  assert.deepEqual(findPriceProblems(suite.prices), ['วันเสาร์', 'เสาร์พิเศษ/หยุดยาว', 'วันหยุดเทศกาล']);
  assert.deepEqual(findPriceProblems({ weekday: 500, saturday: 800, specialSaturday: '', festival: 'ติดต่อสอบถาม' }), []);
});

test('an empty Saturday price is shown as "ask", never a made-up price', () => {
  const prices = { weekday: 500, saturday: '', specialSaturday: '', festival: '' };
  // 2030-01-05 is a Saturday
  const sat = calculateStayTotalPrice({ checkin: '2030-01-05', checkout: '2030-01-06' }, prices, 'full');
  assert.equal(sat.hasInquiryNights, true);
  const weekday = calculateStayTotalPrice({ checkin: '2030-01-08', checkout: '2030-01-09' }, prices, 'full');
  assert.equal(weekday.hasInquiryNights, false);
  assert.equal(weekday.total, 500);
});

// ---------------------------------------------------------------------------
// 3. Server side (SEO) uses the same summary
// ---------------------------------------------------------------------------

const settings = { roomOverrides: currentOverrides(), guesthouseConfig: {} as Record<string, unknown> };

test('meta description, Google info and the static page follow the open rooms', () => {
  const s = siteSummaryFor(settings);
  assert.equal(s.roomCount, 19);
  const text = seoText(GUESTHOUSE_CONFIG, s);
  assert.match(text.description, /ห้องคู่, ห้องครอบครัว 4 ท่าน, ห้องชุด 2 ห้องนอน/);
  assert.match(text.description, /2 – 10 ท่าน/);
  assert.match(text.description, /เริ่มต้น 500 บาท/);
  assert.doesNotMatch(text.description + text.shareDescription, /15|Seaview|บ้านพัก/);

  const ld = buildJsonLd('https://jaew-guesthouse.com', settings, s);
  assert.equal(ld['@type'], 'LodgingBusiness');
  assert.equal(ld.priceRange, '฿500 - ฿3,000');
  assert.equal(ld.telephone, '+66-64-145-5635');
  assert.equal(ld.image, 'https://jaew-guesthouse.com/images/room_33_interior_1791728201467.jpg');
  assert.deepEqual(ld.address, {
    '@type': 'PostalAddress',
    streetAddress: 'แหลมแท่น ถนนเลียบหาดบางแสน',
    addressLocality: 'ตำบลแสนสุข',
    addressRegion: 'ชลบุรี',
    postalCode: '20130',
    addressCountry: 'TH',
  });
  assert.deepEqual(ld.geo, { '@type': 'GeoCoordinates', latitude: 13.2998882, longitude: 100.9008211 });
  assert.equal(ld.hasMap, 'https://www.google.com/maps/search/?api=1&query=13.2998882,100.9008211');
  assert.deepEqual(ld.sameAs, ['https://line.me/R/ti/p/@914wtbbq']);
  assert.deepEqual(ld.amenityFeature.map((a) => a.name), ['Air conditioning', 'TV', 'Refrigerator', 'Water heater']);
  assert.equal('checkinTime' in ld, false, 'no check-in time until the owner saves one');

  const html = staticContent(settings, s);
  assert.match(html, /<h1[^>]*>แจ๋วเกสต์เฮ้าส์ บางแสน<\/h1>/);
  assert.match(html, /ห้องคู่ · 2 ท่าน<\/span><b[^>]*>เริ่มต้น 500\.-\/คืน/);
  assert.match(html, /ห้องชุด 2 ห้องนอน · 8–10 ท่าน<\/span><b[^>]*>เริ่มต้น 3,000\.-\/คืน/);
  assert.match(html, /ทุกห้องมี แอร์ ทีวี ตู้เย็น เครื่องทำน้ำอุ่น/);
  assert.match(html, /เช่ามอไซค์ไฟฟ้า 200\.-\/วัน · มอไซค์ 350\.-\/วัน/);
  assert.match(html, /href="https:\/\/line\.me\/R\/ti\/p\/@914wtbbq"/);
  assert.match(html, /href="tel:0641455635"/);
});

test('check-in / check-out times go into Google info only once the owner saves real times', () => {
  const s = siteSummaryFor(settings);
  const defaults = { ...settings, guesthouseConfig: { checkInTime: GUESTHOUSE_CONFIG.checkInTime } };
  assert.equal('checkinTime' in buildJsonLd('https://x', defaults, s), false);
  const saved = { ...settings, guesthouseConfig: { checkInTime: '14:00 น.', checkOutTime: '11.30' } };
  const ld = buildJsonLd('https://x', saved, s);
  assert.equal(ld.checkinTime, '14:00');
  assert.equal(ld.checkoutTime, '11:30');
  assert.equal(clockTime('ตามตกลง'), undefined);
  assert.equal(internationalPhone('064-145-5635'), '+66-64-145-5635');
});

// ---------------------------------------------------------------------------
// 5. ?ref= tracking
// ---------------------------------------------------------------------------

test('?ref= only accepts a-z 0-9 - _ up to 30 characters', () => {
  assert.equal(sanitizeRef('fb1'), 'fb1');
  assert.equal(sanitizeRef(' FB_group-2 '), 'fb_group-2');
  assert.equal(sanitizeRef('a'.repeat(30)), 'a'.repeat(30));
  assert.equal(sanitizeRef('a'.repeat(31)), null);
  assert.equal(sanitizeRef('fb1&x=<script>'), null);
  assert.equal(sanitizeRef('กลุ่ม1'), null);
  assert.equal(sanitizeRef(''), null);
  assert.equal(sanitizeRef(null), null);
});

test('LINE messages end with "(มาจาก: ...)" and the link is encoded correctly', () => {
  assert.equal(withRefNote('สวัสดี', null), 'สวัสดี');
  assert.equal(withRefNote('สวัสดี', 'fb1'), 'สวัสดี (มาจาก: fb1)');

  assert.equal(captureRefFromUrl('?utm=x&ref=bad%20value'), null, 'invalid code ignored');
  assert.equal(captureRefFromUrl('?ref=fb1'), 'fb1');
  const url = buildLineChatUrl(GUESTHOUSE_CONFIG, 'สนใจห้อง 204 & ห้อง 301?\nขอบคุณครับ');
  assert.ok(url.startsWith('https://line.me/R/oaMessage/@914wtbbq/?'));
  const message = decodeURIComponent(url.split('/?')[1]);
  assert.equal(message, 'สนใจห้อง 204 & ห้อง 301?\nขอบคุณครับ (มาจาก: fb1)');
  assert.doesNotMatch(url.split('/?')[1], /[ &?\n]/, 'special characters are encoded');
  // a later visit without ?ref keeps the code of this visit
  assert.equal(captureRefFromUrl(''), 'fb1');
  // links without a message (add friend) are unchanged
  assert.equal(buildLineChatUrl(GUESTHOUSE_CONFIG), 'https://line.me/R/ti/p/@914wtbbq');
});

test('holiday shortcuts: next holidays only, one button per name, no substitute days', () => {
  assert.deepEqual(getUpcomingHolidays('2026-12-28', 3), [
    { date: '2026-12-31', name: 'วันสิ้นปี' },
    { date: '2027-01-01', name: 'วันขึ้นปีใหม่' },
    { date: '2027-02-21', name: 'วันมาฆบูชา' },
  ]);
  assert.deepEqual(getUpcomingHolidays('2027-04-06', 2), [
    { date: '2027-04-13', name: 'วันสงกรานต์' },
    { date: '2027-05-01', name: 'วันแรงงานแห่งชาติ' },
  ]);
});

test('suite names carry the same weekday price the owner saved (3,000)', () => {
  const suites = ROOMS_DATA.filter((r) => r.id === 'suite-1' || r.id === 'suite-2');
  assert.equal(suites.length, 2);
  for (const r of suites) assert.ok(r.displayName.includes('3,000.-'));
});

test('2-guest rooms in ตึก Office have the bed size the owner gave (6 ft)', () => {
  for (const id of ['off-201', 'off-202', 'off-203', 'b300-301', 'b300-302', 'b300-303', 'b300-306']) {
    const r = ROOMS_DATA.find((x) => x.id === id)!;
    assert.equal(r.bedSize, 6, id);
    assert.ok(r.bedType.includes('6 ฟุต') && r.badges.some((b) => b.includes('6 ฟุต')), id);
  }
});
