/**
 * siteSummary.ts
 * One place that answers "what can guests book right now?" - how many rooms are open, for how
 * many people, from what price, and which kinds of rooms. Every advert-like text on the page
 * (hero, footer, price tags) and on the server (meta description, Google info, the HTML that
 * shows before the app loads) is built from this, so opening or closing a room in the admin
 * panel changes all of them at once and nothing is typed in by hand.
 *
 * Only rooms with isHiddenFromRental !== true count.
 */

import type { RoomItem, RoomOverride } from '../types';
import { ROOMS_DATA } from '../data/roomsData';
import { parsePriceNumber } from './pricingUtils';

/** Default room data + the admin's saved changes (same rules on the page and on the server). */
export function applyRoomOverrides(
  overrides: Record<string, RoomOverride | Record<string, unknown>> | undefined,
  rooms: RoomItem[] = ROOMS_DATA
): RoomItem[] {
  const all = overrides || {};
  return rooms.map((room) => {
    const override = all[room.id] as RoomOverride | undefined;
    if (!override) return room;
    return {
      ...room,
      ...override,
      prices: { ...room.prices, ...(override.prices || {}) },
      badges: override.badges || room.badges,
      amenities: override.amenities || room.amenities,
      isHiddenFromRental: Boolean(override.isHiddenFromRental),
    };
  });
}

/** Weekday price of a room (nights Sunday - Friday), 0 when unknown. */
export function getWeekdayPrice(room: RoomItem): number {
  return parsePriceNumber(room.prices.weekday, room.priceStart);
}

/** Most guests a room takes: the largest number in "8 - 10 ท่าน" or its capacity (here 10). */
export function getMaxGuests(room: RoomItem): number {
  const fromLabel = (room.capacityLabel || '').match(/\d+/g)?.map(Number) || [];
  return Math.max(room.capacity || 0, ...fromLabel);
}

/** Fewest guests the label talks about ("8 - 10 ท่าน" -> 8, "2 ท่าน" -> 2). */
function getMinGuests(room: RoomItem): number {
  const fromLabel = (room.capacityLabel || '').match(/\d+/g)?.map(Number).filter((n) => n > 0) || [];
  return fromLabel.length ? Math.min(...fromLabel) : getMaxGuests(room);
}

export interface RoomTypeSummary {
  key: string;
  /** e.g. "ห้องคู่", "ห้องครอบครัว 4 ท่าน" */
  label: string;
  roomCount: number;
  /** Cheapest weekday price of this kind of room. */
  minPrice: number;
  minGuests: number;
  maxGuests: number;
}

export interface SiteSummary {
  roomCount: number;
  minGuests: number;
  maxGuests: number;
  /** Weekday prices (Sunday - Friday nights). 0 when no room is open. */
  minPrice: number;
  maxPrice: number;
  /** Guests sharing the cheapest room (2) and what that comes to per person (500 / 2 = 250). */
  minPriceGuests: number;
  minPricePerPerson: number;
  /** Kinds of rooms that are open, no repeats, always in the same order. */
  roomTypes: string[];
  roomTypeDetails: RoomTypeSummary[];
  /** "2 – 10 ท่าน" ("" when nothing is open) */
  guestRangeText: string;
  /** "ห้องคู่, ห้องครอบครัว 4 ท่าน, ห้องชุด 2 ห้องนอน" */
  roomTypesText: string;
  /** A house (บ้านพักทั้งหลัง) is open. */
  hasHouse: boolean;
}

// Fixed order so the text never jumps around: special groups first by id, then by size.
const TYPE_ORDER: Record<string, number> = { seaview: 10, double: 20, family4: 30, suite: 40, house: 50 };
const TYPE_LABEL: Record<string, string> = {
  seaview: 'ห้อง Seaview วิวทะเล',
  house: 'บ้านพักทั้งหลัง',
  suite: 'ห้องชุด 2 ห้องนอน',
  family4: 'ห้องครอบครัว 4 ท่าน',
  double: 'ห้องคู่',
};

/** "ตึกสวย (ระเบียง 500.-)" -> "ตึกสวย"; "ตึก 14 (ห้องชุด 4-6 คน)" stays. */
function zoneLabel(room: RoomItem): string {
  const cleaned = (room.zoneName || '').replace(/\s*\([^)]*\d\s*\.-\s*\)/g, '').trim();
  return cleaned || room.displayName || room.roomNumber;
}

/** Which kind of room this is (special groups are checked before the number of guests). */
export function getRoomTypeKey(room: RoomItem): { key: string; label: string } {
  const id = room.id || '';
  if (id.startsWith('sea-')) return { key: 'seaview', label: TYPE_LABEL.seaview };
  if (id.startsWith('house-')) return { key: 'house', label: TYPE_LABEL.house };
  if (id.startsWith('suite-')) return { key: 'suite', label: TYPE_LABEL.suite };
  const guests = getMaxGuests(room);
  if (guests === 4) return { key: 'family4', label: TYPE_LABEL.family4 };
  if (guests === 2) return { key: 'double', label: TYPE_LABEL.double };
  const label = zoneLabel(room);
  return { key: `zone:${label}`, label };
}

export function isOpenForRent(room: RoomItem): boolean {
  return room.isHiddenFromRental !== true;
}

/**
 * Summary of the rooms guests can book.
 * @param rooms  room list (ROOMS_DATA or rooms that already have the admin's changes)
 * @param config optional saved config: its roomOverrides are applied first
 */
export function getSiteSummary(
  rooms: RoomItem[],
  config?: { roomOverrides?: Record<string, RoomOverride | Record<string, unknown>> } | null
): SiteSummary {
  const all = config?.roomOverrides ? applyRoomOverrides(config.roomOverrides, rooms) : rooms;
  const open = all.filter(isOpenForRent);

  const guests = open.map(getMaxGuests).filter((n) => n > 0);
  const prices = open.map(getWeekdayPrice).filter((n) => n > 0);
  const minGuests = guests.length ? Math.min(...guests) : 0;
  const maxGuests = guests.length ? Math.max(...guests) : 0;
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  const cheapest = open.filter((r) => minPrice > 0 && getWeekdayPrice(r) === minPrice);
  const minPriceGuests = cheapest.length ? Math.min(...cheapest.map(getMaxGuests)) : 0;
  const minPricePerPerson = minPrice && minPriceGuests ? Math.round(minPrice / minPriceGuests) : 0;

  const types = new Map<string, RoomTypeSummary>();
  for (const room of open) {
    const { key, label } = getRoomTypeKey(room);
    const price = getWeekdayPrice(room);
    const t = types.get(key) || { key, label, roomCount: 0, minPrice: 0, minGuests: Infinity, maxGuests: 0 };
    t.roomCount += 1;
    if (price > 0) t.minPrice = t.minPrice ? Math.min(t.minPrice, price) : price;
    t.minGuests = Math.min(t.minGuests, getMinGuests(room));
    t.maxGuests = Math.max(t.maxGuests, getMaxGuests(room));
    types.set(key, t);
  }
  const roomTypeDetails = [...types.values()].sort(
    (a, b) =>
      (TYPE_ORDER[a.key] ?? 100) - (TYPE_ORDER[b.key] ?? 100) ||
      a.maxGuests - b.maxGuests ||
      a.label.localeCompare(b.label, 'th')
  );
  const roomTypes = roomTypeDetails.map((t) => t.label);

  return {
    roomCount: open.length,
    minGuests,
    maxGuests,
    minPrice,
    maxPrice,
    minPriceGuests,
    minPricePerPerson,
    roomTypes,
    roomTypeDetails,
    guestRangeText: !maxGuests ? '' : minGuests === maxGuests ? `${maxGuests} ท่าน` : `${minGuests} – ${maxGuests} ท่าน`,
    roomTypesText: roomTypes.join(', '),
    hasHouse: types.has('house'),
  };
}

/** A room at the lowest weekday price on the site (the "เริ่มต้น 500.-" rooms). */
export function isCheapestRoom(room: RoomItem, summary: SiteSummary): boolean {
  return summary.minPrice > 0 && getWeekdayPrice(room) === summary.minPrice;
}

/** "500" / "3,000" */
export function formatBaht(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * "รองรับตั้งแต่ 2 ท่าน จนถึงยกก๊วน 10 ท่าน (ห้องคู่, ห้องครอบครัว 4 ท่าน, ห้องชุด 2 ห้องนอน)"
 * Empty when nothing is open (callers then leave the sentence out).
 */
export function capacitySentence(summary: SiteSummary): string {
  if (!summary.roomCount || !summary.maxGuests) return '';
  const types = summary.roomTypesText ? ` (${summary.roomTypesText})` : '';
  if (summary.minGuests === summary.maxGuests) return `รองรับ ${summary.maxGuests} ท่าน${types}`;
  return `รองรับตั้งแต่ ${summary.minGuests} ท่าน จนถึงยกก๊วน ${summary.maxGuests} ท่าน${types}`;
}
