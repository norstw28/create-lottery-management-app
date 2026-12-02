'use client';

import { useEffect, useState } from 'react';
import { findRule, baseRate, uid, type Play, type Pos, type Entry } from '@/lib/lotto';
import { useStore } from '@/lib/store';
import { useToast } from './ui';

type Digits = 1 | 2 | 3;

const QUICK = [10, 20, 50, 100, 500, 1000];

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { v: string; t: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[.14em] text-muted">
        {label}
      </div>
      <div className="segmented flex gap-1">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            data-active={value === o.v}
            onClick={() => onChange(o.v)}
            className="min-w-0 flex-1 whitespace-nowrap px-2"
          >
            {o.t}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function KeyDock() {
  const store = useStore();
  const { show } = useToast();
  const [digits, setDigits] = useState<Digits>(2);
  const [play, setPlay] = useState<Play>('straight');
  const [pos, setPos] = useState<Pos>('top');
  const [num, setNum] = useState('');
  const [amt, setAmt] = useState('');
  const [focus, setFocus] = useState<'num' | 'amt'>('num');
  const [shake, setShake] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('kd-open');
      if (saved === '1') setOpen(true);
    } catch {}
  }, []);

  useEffect(() => {
    document.body.dataset.kd = open ? 'open' : 'closed';
    const syncOverflow = () => {
      document.body.style.overflow =
        open && window.matchMedia('(max-width: 1023px)').matches ? 'hidden' : '';
    };
    syncOverflow();
    window.addEventListener('resize', syncOverflow);
    return () => {
      window.removeEventListener('resize', syncOverflow);
      document.body.style.overflow = '';
      delete document.body.dataset.kd;
    };
  }, [open]);

  const toggle = (next?: boolean) => {
    setOpen((o) => {
      const value = next ?? !o;
      try {
        localStorage.setItem('kd-open', value ? '1' : '0');
      } catch {}
      return value;
    });
  };

  const rule = num ? findRule(store.rules, num) : null;
  const rate = baseRate(store.rates, digits, play, pos);

  const changeDigits = (d: Digits) => {
    setDigits(d);
    setNum((n) => n.slice(0, d));
    if (d === 1) setPlay('straight');
  };

  const press = (d: string) => {
    if (focus === 'num') {
      const next = (num + d).slice(0, digits);
      setNum(next);
      if (next.length >= digits) setFocus('amt');
    } else {
      const next = (amt + d).slice(0, 7);
      setAmt(next);
    }
  };

  const back = () => {
    if (focus === 'amt' && amt) setAmt((a) => a.slice(0, -1));
    else {
      setFocus('num');
      setNum((n) => n.slice(0, -1));
    }
  };

  const clearAll = () => {
    setNum('');
    setAmt('');
    setFocus('num');
  };

  const submit = () => {
    if (num.length !== digits) {
      setShake((s) => s + 1);
      show(`กรอกเลขให้ครบ ${digits} หลัก`, 'warn');
      setFocus('num');
      if (!open) toggle(true);
      return;
    }
    const stake = parseInt(amt || '0', 10);
    if (!stake) {
      setShake((s) => s + 1);
      show('กรอกยอดเงินก่อนบันทึก', 'warn');
      setFocus('amt');
      if (!open) toggle(true);
      return;
    }
    const found = findRule(store.rules, num);
    if (found?.status === 'closed') {
      setShake((s) => s + 1);
      show(`เลข ${num} ปิดรับ — ระบบปฏิเสธ`, 'err');
      setNum('');
      setFocus('num');
      return;
    }
    const entry: Entry = {
      id: uid(),
      number: num,
      digits,
      play,
      pos,
      stake,
      rate: found?.rate ?? rate,
      status: found?.status === 'half' && !found.rate ? 'half' : 'normal',
      source: 'manual',
      at: Date.now(),
    };
    store.addEntries([entry]);
    if (found?.status === 'half') {
      show(`เลข ${num} จ่ายครึ่ง — ได้ ${entry.rate / 2} บาท/1 บาท`, 'warn');
    } else if (found?.rate) {
      show(`เลข ${num} ใช้เรทพิเศษ ${found.rate}`, 'warn');
    } else {
      show(`เพิ่ม ${num} · ${digits} ตัว · ${pos === 'top' ? 'บน' : 'ล่าง'} · ${stake} บาท`, 'ok');
    }
    setNum('');
    setFocus('num');
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        press(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        back();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Escape' && open) {
        toggle(false);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const statusStrip = () => {
    if (rule?.status === 'closed')
      return (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-[#f0c2cd] bg-[#fdeef1] px-3 py-2.5 text-[13px] font-semibold text-[#b41f3a]">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#d92d4b] text-[11px] text-white">
            !
          </span>
          เลข {rule.number} ปิดรับ — บันทึกรายการนี้ไม่ได้
        </div>
      );
    if (rule)
      return (
        <div className="mb-2.5 rounded-xl border border-[#ecd5a2] bg-[#fbf2df] px-3 py-2.5 text-[13px] font-semibold text-[#7c5a17]">
          เลขอั้น {rule.number} · {rule.rate ? `จ่ายเรท ${rule.rate}` : 'จ่ายครึ่งราคา'}
          {rule.note ? ` · ${rule.note}` : ''}
        </div>
      );
    return null;
  };

  return (
    <>
      {/* ปุ่มลอยเมื่อพับแป้น — อยู่เหนือ bottom nav */}
      {!open && (
        <div className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom))] z-40 px-4 lg:hidden">
          <button
            onClick={() => toggle(true)}
            className="keycap keycap-primary mx-auto flex h-[58px] w-full max-w-lg items-center gap-3 rounded-2xl px-4 shadow-[0_14px_30px_-12px_rgba(17,99,70,.65)]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/15">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <rect x="4" y="3" width="16" height="18" rx="3" />
                <path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01" />
              </svg>
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-[15px] font-bold leading-tight">เปิดแป้นคีย์โพย</span>
              <span className="tabnum mt-0.5 block truncate text-[11px] font-normal text-white/70">
                {num || 'กรอกเลข'} · {amt || '0'} บาท · เรท {rate}
              </span>
            </span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
        </div>
      )}

      {/* ฉากหลังบนมือถือ */}
      {open && (
        <button
          aria-label="ปิดแป้นคีย์"
          onClick={() => toggle(false)}
          className="anim-fade fixed inset-0 z-[70] bg-[#10251b]/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={`machine fixed inset-x-0 bottom-0 z-[75] mx-auto flex max-h-[93dvh] w-full max-w-lg flex-col rounded-t-[28px] border-t border-[#e2e8e2] transition-transform duration-300 lg:inset-x-auto lg:bottom-0 lg:right-0 lg:top-0 lg:z-40 lg:h-[100dvh] lg:max-h-none lg:w-[380px] lg:max-w-none lg:translate-y-0 lg:rounded-none lg:border-l lg:border-t-0 ${
          open ? 'translate-y-0' : 'invisible translate-y-full lg:visible'
        }`}
        aria-label="แป้นคีย์โพย"
      >
        <div className="flex shrink-0 flex-col items-center pt-2.5 lg:hidden">
          <button
            onClick={() => toggle(false)}
            aria-label="พับแป้นคีย์"
            className="flex w-full flex-col items-center pb-1.5"
          >
            <span className="h-1.5 w-11 rounded-full bg-[#ccd6ce]" />
          </button>
        </div>

        <div
          key={shake}
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-1 lg:px-5 lg:pb-5 lg:pt-5 ${
            shake ? 'anim-shake' : ''
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="display text-[19px] leading-none">คีย์โพย</h2>
              <p className="mt-1 text-[11px] text-muted">เรทปัจจุบัน <b className="tabnum text-[#9a6d1e]">{rate}</b> บาท</p>
            </div>
            <button
              onClick={() => toggle(false)}
              className="hidden h-9 w-9 place-items-center rounded-full bg-[#eef2ed] text-[18px] text-ink2 lg:grid"
              aria-label="พับแป้นคีย์"
            >
              ×
            </button>
            <span className="rounded-full bg-[#e7efe8] px-3 py-1.5 text-[11px] font-semibold text-[#147d5a] lg:hidden">
              {digits === 1 ? 'เลขวิ่ง' : `${digits} ตัว`} · {pos === 'top' ? 'บน' : 'ล่าง'}
            </span>
          </div>

          {statusStrip()}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setFocus('num')}
              className={`well px-3.5 py-2.5 text-left ${
                focus === 'num' ? '!border-[#147d5a] !bg-white shadow-[0_0_0_3px_rgba(20,125,90,.09)]' : ''
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[.12em] text-muted">
                เลข {digits} หลัก
              </span>
              <span
                className={`tabnum mt-0.5 block truncate text-[30px] font-semibold leading-tight ${
                  num ? 'text-ink' : 'text-[#b3bdb5]'
                }`}
              >
                {num || '—'}
                {focus === 'num' && <span className="anim-blink text-[#147d5a]">|</span>}
              </span>
            </button>
            <button
              onClick={() => setFocus('amt')}
              className={`well px-3.5 py-2.5 text-left ${
                focus === 'amt' ? '!border-[#147d5a] !bg-white shadow-[0_0_0_3px_rgba(20,125,90,.09)]' : ''
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[.12em] text-muted">
                ยอดเงิน · บาท
              </span>
              <span
                className={`tabnum mt-0.5 block truncate text-[30px] font-semibold leading-tight ${
                  amt ? 'text-cash' : 'text-[#b3bdb5]'
                }`}
              >
                {amt || '—'}
                {focus === 'amt' && <span className="anim-blink text-[#147d5a]">|</span>}
              </span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <Segmented
              label="ชนิด"
              value={String(digits)}
              onChange={(v) => changeDigits(Number(v) as Digits)}
              options={[
                { v: '2', t: '2 ตัว' },
                { v: '3', t: '3 ตัว' },
                { v: '1', t: 'วิ่ง' },
              ]}
            />
            <Segmented
              label="แบบ"
              value={String(play)}
              onChange={(v) => setPlay(v as Play)}
              options={[
                { v: 'straight', t: 'เต็ง' },
                { v: 'tote', t: 'โต๊ด' },
              ]}
            />
            <Segmented
              label="ตำแหน่ง"
              value={String(pos)}
              onChange={(v) => setPos(v as Pos)}
              options={[
                { v: 'top', t: 'บน' },
                { v: 'bottom', t: 'ล่าง' },
              ]}
            />
          </div>

          <div className="mt-3 grid grid-cols-[1fr_104px] gap-2">
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  onClick={() => press(d)}
                  className="keycap tabnum h-[48px] text-[21px] font-semibold"
                >
                  {d}
                </button>
              ))}
              <button onClick={back} aria-label="ลบตัวเลข" className="keycap keycap-accent h-[48px] text-[19px] font-bold">
                ⌫
              </button>
              <button onClick={() => press('0')} className="keycap tabnum h-[48px] text-[21px] font-semibold">
                0
              </button>
              <button onClick={clearAll} className="keycap h-[48px] text-[14px] font-bold text-lot">
                C
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    setAmt(String(q));
                    setFocus('amt');
                  }}
                  className={`keycap tabnum h-[48px] text-[12.5px] font-semibold ${
                    amt === String(q) ? 'keycap-selected' : ''
                  }`}
                >
                  {q >= 1000 ? `${q / 1000}k` : q}
                </button>
              ))}
              <button
                onClick={() => setAmt('')}
                className="keycap col-span-2 h-[48px] text-[12px] font-semibold text-muted"
              >
                ล้างยอด
              </button>
            </div>
          </div>

          <button
            onClick={submit}
            className="keycap keycap-primary mt-3 flex h-[54px] w-full items-center justify-center gap-2.5 text-[16px] font-bold"
          >
            บันทึกรายการ
            <span className="hidden rounded-md bg-black/15 px-2 py-0.5 text-[10px] font-medium sm:inline">
              ENTER
            </span>
          </button>

          <p className="mt-2.5 text-center text-[11px] leading-relaxed text-muted">
            ครบ {digits} หลักแล้วจะไปช่องยอดอัตโนมัติ · แตะพื้นที่ว่างเพื่อพับแป้น
          </p>
        </div>
      </aside>
    </>
  );
}
