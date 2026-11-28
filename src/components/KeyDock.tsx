'use client';

import { useEffect, useState } from 'react';
import { findRule, baseRate, uid, type Play, type Pos, type Entry } from '@/lib/lotto';
import { useStore } from '@/lib/store';
import { useToast } from './ui';

type Digits = 1 | 2 | 3;

const QUICK = [10, 20, 50, 100, 500, 1000];

function Toggle({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: { v: string; t: string }[];
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className='flex min-w-0 items-center gap-1.5'>
      <span className='shrink-0 text-[10px] uppercase tracking-[.16em] text-muted'>{label}</span>
      <div className='flex min-w-0 gap-1'>
        {options.map((o) => (
          <button
            key={o.v}
            onClick={() => onChange(o.v)}
            className={`keycap px-2.5 py-1 text-[13px] font-semibold ${
              value === o.v ? '!border-gold !bg-none !bg-[#b08d3c] !text-[#10201a]' : ''
            }`}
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
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem('kd-open') === '0') setOpen(false);
    } catch {}
  }, []);

  useEffect(() => {
    document.body.dataset.kd = open ? 'open' : 'closed';
    return () => {
      delete document.body.dataset.kd;
    };
  }, [open]);

  const toggle = () => {
    setOpen((o) => {
      try {
        localStorage.setItem('kd-open', o ? '0' : '1');
      } catch {}
      return !o;
    });
  };

  const rule = num ? findRule(store.rules, num) : null;
  const rate = baseRate(store.rates, digits, play, pos);

  const changeDigits = (d: Digits) => {
    setDigits(d);
    setNum((n) => n.slice(0, d));
    if (d !== 3) setPlay('straight');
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
      if (!open) toggle();
      return;
    }
    const stake = parseInt(amt || '0', 10);
    if (!stake) {
      setShake((s) => s + 1);
      show('กรอกยอดเงินก่อนบันทึก', 'warn');
      setFocus('amt');
      if (!open) toggle();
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
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        press(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        back();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const statusStrip = () => {
    if (rule?.status === 'closed')
      return (
        <div className='anim-toast mb-1 rounded-lg bg-lot px-3 py-1.5 text-[13px] font-bold text-white'>
          เลข {rule.number} เลขอั้น · ปิดรับ — กดบันทึกไม่ได้
        </div>
      );
    if (rule)
      return (
        <div className='anim-toast mb-1 rounded-lg bg-[#c9a24a] px-3 py-1.5 text-[13px] font-bold text-[#10201a]'>
          เลข {rule.number} เลขอั้น · {rule.rate ? `จ่ายเรท ${rule.rate}` : 'จ่ายครึ่งราคา'}
          {rule.note ? ` (${rule.note})` : ''}
        </div>
      );
    return null;
  };

  return (
    <aside className='machine fixed bottom-[84px] left-0 right-0 z-50 rounded-t-3xl border-t border-gold/40 text-ink lg:bottom-0 lg:left-auto lg:top-0 lg:h-screen lg:w-[380px] lg:rounded-none lg:border-l lg:border-t-0'>
      <button onClick={toggle} aria-label={open ? 'พับแป้นคีย์' : 'เปิดแป้นคีย์'} className='flex w-full flex-col items-center py-2 lg:hidden'>
        <span className='h-1 w-10 rounded-full bg-ink/30' />
      </button>

      {!open && (
        <div className='mx-auto flex max-w-[520px] items-center gap-2 px-3 pb-3 lg:hidden'>
          <button onClick={toggle} className='well flex-1 px-3 py-1.5 text-left'>
            <div className='text-[10px] uppercase tracking-[.16em] text-muted'>แตะเพื่อเปิดแป้น · เรท {rate}</div>
            <div className='tabnum text-[20px] font-semibold leading-tight'>
              {num || '—'} <span className='text-muted'>·</span> <span className='text-[#7ee0a8]'>{amt || '—'}</span>
            </div>
          </button>
          <button onClick={submit} className='keycap keycap-red h-[52px] px-5 text-[15px] font-bold'>
            บันทึก
          </button>
        </div>
      )}

      <div
        key={shake}
        className={`${open ? 'flex' : 'hidden lg:flex'} mx-auto max-h-[calc(100vh-210px)] w-full max-w-[520px] flex-col gap-2 overflow-y-auto px-3 pb-3 lg:h-full lg:max-h-none lg:max-w-none lg:pt-3 ${
          shake ? 'anim-shake' : ''
        }`}
      >
        <div className='flex items-center justify-between'>
          <span className='text-[11px] font-semibold uppercase tracking-[.2em] text-muted'>แป้นคีย์เร็ว</span>
          <span className='tabnum text-[12px] text-muted'>
            เรทปัจจุบัน <b className='text-gold'>{rate}</b>
          </span>
        </div>

        {statusStrip()}

        <div className='grid grid-cols-[1.1fr_1fr] gap-2'>
          <button onClick={() => setFocus('num')} className={`well px-3 py-2 text-left ${focus === 'num' ? '!border-gold' : ''}`}>
            <div className='text-[10px] uppercase tracking-[.16em] text-muted'>เลข ({digits} หลัก)</div>
            <div className={`tabnum truncate text-[30px] font-semibold leading-none ${num ? 'text-ink' : 'text-[#4d6459]'}`}>
              {num || '—'}
              {focus === 'num' && <span className='anim-blink text-gold'>_</span>}
            </div>
          </button>
          <button onClick={() => setFocus('amt')} className={`well px-3 py-2 text-left ${focus === 'amt' ? '!border-gold' : ''}`}>
            <div className='text-[10px] uppercase tracking-[.16em] text-muted'>ยอดเงิน (บาท)</div>
            <div className={`tabnum truncate text-[30px] font-semibold leading-none ${amt ? 'text-[#7ee0a8]' : 'text-[#4d6459]'}`}>
              {amt || '—'}
              {focus === 'amt' && <span className='anim-blink text-gold'>_</span>}
            </div>
          </button>
        </div>

        <div className='flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-ink/10 py-2'>
          <Toggle
            label='เลข'
            value={String(digits)}
            onChange={(v) => changeDigits(Number(v) as Digits)}
            options={[
              { v: '2', t: '2 ตัว' },
              { v: '3', t: '3 ตัว' },
              { v: '1', t: 'วิ่ง' },
            ]}
          />
          <Toggle
            label='แบบ'
            value={String(play)}
            onChange={(v) => setPlay(v as Play)}
            options={[
              { v: 'straight', t: 'เต็ง' },
              { v: 'tote', t: 'โต๊ด' },
            ]}
          />
          <Toggle
            label='ตำแหน่ง'
            value={String(pos)}
            onChange={(v) => setPos(v as Pos)}
            options={[
              { v: 'top', t: 'บน' },
              { v: 'bottom', t: 'ล่าง' },
            ]}
          />
        </div>

        <div className='grid grid-cols-[1fr_118px] gap-2'>
          <div className='grid grid-cols-3 gap-1.5'>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button key={d} onClick={() => press(d)} className='keycap tabnum h-[52px] text-[22px] font-semibold'>
                {d}
              </button>
            ))}
            <button onClick={back} className='keycap keycap-amber h-[52px] text-[18px] font-bold'>
              ⌫
            </button>
            <button onClick={() => press('0')} className='keycap tabnum h-[52px] text-[22px] font-semibold'>
              0
            </button>
            <button onClick={clearAll} className='keycap h-[52px] text-[14px] font-bold'>
              C
            </button>
          </div>
          <div className='grid grid-cols-2 gap-1.5'>
            {QUICK.map((q) => (
              <button
                key={q}
                onClick={() => {
                  setAmt(String(q));
                  setFocus('amt');
                }}
                className='keycap tabnum h-[34px] text-[13px] font-semibold'
              >
                {q >= 1000 ? `${q / 1000}k` : q}
              </button>
            ))}
            <button onClick={() => setAmt('')} className='keycap col-span-2 h-[34px] text-[12px] font-semibold'>
              ล้างยอด
            </button>
          </div>
        </div>

        <button onClick={submit} className='keycap keycap-red mt-0.5 flex h-[52px] items-center justify-center gap-3 text-[17px] font-bold'>
          บันทึกรายการ
          <span className='tabnum rounded-sm bg-black/25 px-1.5 text-[12px]'>ENTER</span>
        </button>

        <p className='text-center text-[11px] leading-tight text-muted'>
          พิมพ์เลขครบ {digits} หลักแล้วระบบจะกระโดดไปช่องยอดเอง · ลากแถบด้านบนหรือแตะเพื่อพับแป้น
        </p>
      </div>
    </aside>
  );
}
