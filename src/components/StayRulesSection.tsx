import React from 'react';
import { ScrollText, Clock, Wallet, CalendarX, Car, Navigation } from 'lucide-react';
import { useAppData, useGuesthouse } from '../context/AppDataContext';
import { GUESTHOUSE_CONFIG, phoneDisplayNumber } from '../data/config';
import { GuesthouseConfig } from '../types';
import { CreativeWrapper } from './CreativeWrapper';

/**
 * "กติกาการเข้าพัก & การชำระเงิน" - every line comes from the admin settings (ตั้งค่าที่พัก).
 * A line is only shown when the owner filled it in: nothing is guessed, no empty placeholders.
 * The anti-scam notice is always shown.
 */

/** A value the owner saved (not the built-in default text, not blank). */
export function savedValue(saved: Partial<GuesthouseConfig> | undefined, key: keyof GuesthouseConfig): string {
  const v = saved?.[key];
  if (typeof v !== 'string') return '';
  const text = v.trim();
  return text && text !== String(GUESTHOUSE_CONFIG[key] ?? '').trim() ? text : '';
}

interface RuleLine {
  icon: React.ReactNode;
  label: string;
  text: string;
}

export const StayRulesSection: React.FC = () => {
  const { config } = useAppData();
  const gh = useGuesthouse();
  const saved = config.guesthouseConfig;

  const checkIn = savedValue(saved, 'checkInTime');
  const checkOut = savedValue(saved, 'checkOutTime');
  const bankName = savedValue(saved, 'bankName');
  const accountName = savedValue(saved, 'accountName');

  const icon = 'w-4 h-4 text-sky-600 shrink-0 mt-0.5';
  const lines: RuleLine[] = [];
  if (checkIn && checkIn === checkOut) {
    lines.push({ icon: <Clock className={icon} />, label: 'เวลาเช็คอิน-เช็คเอาท์', text: checkIn });
  } else {
    if (checkIn) lines.push({ icon: <Clock className={icon} />, label: 'เวลาเช็คอิน', text: checkIn });
    if (checkOut) lines.push({ icon: <Clock className={icon} />, label: 'เวลาเช็คเอาท์', text: checkOut });
  }
  const notes: [keyof GuesthouseConfig, string, React.ReactNode][] = [
    ['depositNote', 'มัดจำ', <Wallet className={icon} />],
    ['cancellationPolicy', 'ยกเลิก / เลื่อนวัน', <CalendarX className={icon} />],
    ['parkingInfo', 'ที่จอดรถ', <Car className={icon} />],
    ['accessNote', 'การเดินทาง / เข้าที่พัก', <Navigation className={icon} />],
  ];
  for (const [key, label, lineIcon] of notes) {
    const text = savedValue(saved, key);
    if (text) lines.push({ icon: lineIcon, label, text });
  }

  const lineId = gh.lineId;
  const scamNotice = accountName
    ? `🔒 โอนมัดจำเฉพาะบัญชี${bankName ? ` ${bankName}` : ''} ชื่อ ${accountName} ที่แอดมินส่งให้ทาง LINE ${lineId} เท่านั้น ระวังเพจปลอม`
    : `🔒 จองและโอนมัดจำผ่าน LINE ${lineId} หรือโทร ${phoneDisplayNumber(gh)} เท่านั้น ระวังเพจปลอม`;

  return (
    <section id="stay-rules-section" className="my-8 scroll-mt-16">
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <ScrollText className="w-5 h-5" />
          </div>
          <CreativeWrapper
            id="stay_rules_title"
            tag="h2"
            defaultText="กติกาการเข้าพัก & การชำระเงิน"
            className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight"
          />
        </div>

        {lines.length > 0 && (
          <ul className="space-y-2.5">
            {lines.map((l) => (
              <li key={l.label} className="flex items-start gap-2.5 text-sm text-slate-700">
                {l.icon}
                <div className="min-w-0">
                  <span className="font-bold text-slate-900">{l.label}: </span>
                  <span className="whitespace-pre-line break-words">{l.text}</span>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm font-semibold leading-relaxed break-words">
          {scamNotice}
        </p>
      </div>
    </section>
  );
};
