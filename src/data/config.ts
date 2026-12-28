import { GuesthouseConfig } from '../types';
import { withRefNote } from '../utils/refTracking';

/** Default guesthouse info. The admin can override any field in "ตั้งค่าที่พัก & ติดต่อ". */
export const GUESTHOUSE_CONFIG: GuesthouseConfig = {
  name: 'แจ๋วเกสต์เฮ้าส์ บางแสน',
  nameEn: 'Jaew Guesthouse Bangsaen',
  slogan: 'ที่พักแหลมแท่น ข้ามถนนถึงทะเล (ห่างจากหาดบางแสนประมาณ 300 เมตร)',
  subSlogan: 'เดินเล่นรับลมทะเลชิลๆ ใกล้ร้านอาหารและวอคกิ้งสตรีท',
  locationTitle: 'แหลมแท่น ต.แสนสุข อ.เมืองชลบุรี จ.ชลบุรี (ห่างหาดบางแสนประมาณ 300 เมตร)',
  address: 'แหลมแท่น ถนนเลียบหาดบางแสน ตำบลแสนสุข อำเภอเมืองชลบุรี จังหวัดชลบุรี 20130',
  // Plain pin (no business page): the Google Maps page made by the previous manager still shows a phone number
  // that is no longer used. Switch back to the page's own link once the owner can edit that page.
  googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=13.2998882,100.9008211',
  lineId: '@914wtbbq',
  lineOaUrl: 'https://line.me/R/ti/p/@914wtbbq',
  phonePrimary: '0641455635',
  phonePrimaryDisplay: '064-145-5635 (คุณจูน)',
  phoneSecondary: '0641455635',
  phoneSecondaryDisplay: '064-145-5635 (คุณจูน)',
  checkInTime: 'คุยกับแอดมินได้เลย (ไม่มีกำหนด)',
  checkOutTime: 'คุยกับแอดมินได้เลย (ไม่มีกำหนด)',
  scooterPrice: '200 - 350 บาท / วัน',
  electricScooterPrice: '200 บาท / วัน',
  motorcyclePrice: '350 บาท / วัน',
  electricScooterEnabled: 'on',
  motorcycleEnabled: 'on',
  parkingInfo: '',
  // "กติกาการเข้าพัก & การชำระเงิน": left empty until the owner fills them in (admin settings).
  depositNote: '',
  cancellationPolicy: '',
  bankName: '',
  accountName: '',
  accessNote: '',
};

/**
 * Link that opens a chat with the LINE OA. When a message is given, LINE pre-fills it
 * (https://line.me/R/oaMessage/{LINE ID}/?{text}), so the guest only has to press send.
 * Guests who came from a tagged link (?ref=fb1) get " (มาจาก: fb1)" added to the message.
 */
export function buildLineChatUrl(config: Pick<GuesthouseConfig, 'lineId' | 'lineOaUrl'>, message?: string): string {
  const lineId = (config.lineId || '').trim();
  if (message && lineId.startsWith('@')) {
    return `https://line.me/R/oaMessage/${lineId}/?${encodeURIComponent(withRefNote(message))}`;
  }
  return config.lineOaUrl;
}

/** "064-145-5635 (คุณจูน)" -> "064-145-5635" */
export function phoneDisplayNumber(config: Pick<GuesthouseConfig, 'phonePrimaryDisplay' | 'phonePrimary'>): string {
  const display = (config.phonePrimaryDisplay || '').replace(/\(.*?\)/g, '').trim();
  return display || config.phonePrimary;
}
