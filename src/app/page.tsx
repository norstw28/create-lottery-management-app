'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ChatPaste from '@/components/ChatPaste';
import CutBoard from '@/components/CutBoard';
import Guide from '@/components/Guide';
import KeyDock from '@/components/KeyDock';
import RulesPanel from '@/components/RulesPanel';
import SlipMaker from '@/components/SlipMaker';
import { Logo } from '@/components/Logo';
import { Chip, ToastProvider, useToast } from '@/components/ui';
import { betLabel, buildRiskGroups, money, payout, summarize, thaiDate } from '@/lib/lotto';
import { StoreProvider, useStore } from '@/lib/store';

type TabId = 'key' | 'chat' | 'rule' | 'cut' | 'slip';

const DOCK = [
  { id: 'key', t: 'คีย์โพย', d: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'chat', t: 'ดูดแชท', d: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z' },
  { id: 'cut', t: 'ตัดยอด', d: 'M4 20V10m6 10V4m6 16v-7m4 7H2' },
  { id: 'more', t: 'เพิ่มเติม', d: 'M5 12h.01M12 12h.01M19 12h.01' },
] as const;

const MORE = [
  { id: 'rule', t: 'เลขอั้น', s: 'ปิดรับ / จ่ายครึ่ง / เรทพิเศษ' },
  { id: 'slip', t: 'สลิป', s: 'สร้างสลิปยืนยันยอด' },
  { id: 'guide', t: 'ติดตั้ง / .apk', s: 'วิธีติดตั้งเป็นแอป' },
] as const;

function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' aria-hidden>
      <path d={d} />
    </svg>
  );
}

function SyncBadge() {
  const { sync } = useStore();
  const map = {
    saving: { t: 'กำลังบันทึก…', tone: 'amber' as const },
    saved: { t: 'ซิงก์แล้ว', tone: 'green' as const },
    offline: { t: 'ออฟไลน์ · เก็บในเครื่อง', tone: 'mute' as const },
    idle: { t: 'เตรียมพร้อม', tone: 'mute' as const },
  };
  const m = map[sync];
  return <Chip tone={m.tone}>{m.t}</Chip>;
}

function useCount(v: number) {
  const [d, setD] = useState(v);
  const ref = useRef(v);
  useEffect(() => {
    const from = ref.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 550);
      const e = 1 - Math.pow(1 - p, 3);
      const cur = Math.round(from + (v - from) * e);
      ref.current = cur;
      setD(cur);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [v]);
  return d;
}

function Gauge({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(1, pct));
  const color = p < 0.6 ? '#5fd596' : p < 0.9 ? '#c9a24a' : '#e23a55';
  const arc = 'M10 50 A40 40 0 0 1 90 50';
  return (
    <svg viewBox='0 0 100 58' className='w-full' aria-label='ความเสี่ยงเทียบวงเงิน'>
      <path d={arc} pathLength={100} fill='none' stroke='rgba(236,230,212,.12)' strokeWidth='9' strokeLinecap='round' />
      <path
        d={arc}
        pathLength={100}
        fill='none'
        stroke={color}
        strokeWidth='9'
        strokeLinecap='round'
        strokeDasharray={`${p * 100} 100`}
        style={{ transition: 'stroke-dasharray 600ms ease, stroke 300ms ease' }}
      />
      <text x='50' y='47' textAnchor='middle' fontSize='15' fontWeight='700' fill='#ece6d4' fontFamily='monospace'>
        {Math.round(p * 100)}%
      </text>
    </svg>
  );
}

function Ledger() {
  const store = useStore();
  const { show } = useToast();
  const [q, setQ] = useState('');
  const [armed, setArmed] = useState(false);

  const sum = useMemo(() => summarize(store.entries, store.threshold), [store.entries, store.threshold]);
  const groups = useMemo(() => buildRiskGroups(store.entries), [store.entries]);
  const overKeys = useMemo(
    () => new Set(groups.filter((g) => g.risk > store.threshold).map((g) => g.key)),
    [groups, store.threshold],
  );
  const maxRisk = useMemo(() => groups.reduce((m, g) => Math.max(m, g.risk), 0), [groups]);
  const pct = store.threshold > 0 ? maxRisk / store.threshold : 0;

  const stakeC = useCount(sum.totalStake);
  const payC = useCount(sum.totalPayout);

  const list = useMemo(() => {
    const needle = q.trim();
    const arr = needle ? store.entries.filter((e) => e.number.includes(needle)) : store.entries;
    return [...arr].sort((a, b) => b.at - a.at);
  }, [store.entries, q]);

  return (
    <div>
      <div className='grid grid-cols-2 gap-2.5'>
        <div className='card px-4 py-3'>
          <div className='text-[10px] uppercase tracking-[.16em] text-muted'>เงินรับ</div>
          <div className='tabnum text-[26px] font-semibold leading-tight text-cash'>{money(stakeC)}</div>
          <div className='text-[11px] text-muted'>{store.entries.length} รายการ</div>
        </div>
        <div className='card px-4 py-3'>
          <div className='text-[10px] uppercase tracking-[.16em] text-muted'>จ่ายสูงสุด</div>
          <div className='tabnum text-[26px] font-semibold leading-tight text-lot'>{money(payC)}</div>
          <div className='text-[11px] text-muted'>ถ้าถูกทั้งหมด</div>
        </div>
        <div className='card col-span-2 flex items-center gap-4 px-4 py-3'>
          <div className='w-[120px] shrink-0'>
            <Gauge pct={pct} />
          </div>
          <div className='min-w-0 flex-1'>
            <div className='text-[10px] uppercase tracking-[.16em] text-muted'>ความเสี่ยงสูงสุดต่อเลข</div>
            <div className='tabnum text-[22px] font-semibold leading-tight'>{money(maxRisk)}</div>
            <div className='tabnum text-[11px] text-muted'>วงเงิน {money(store.threshold)} บาท/เลข</div>
            <div className='mt-1.5'>
              {sum.overCount ? (
                <Chip tone='red'>เกินวงเงิน {sum.overCount} เลข · ต้องตัดส่ง</Chip>
              ) : pct >= 0.8 ? (
                <Chip tone='amber'>ใกล้เต็มวงเงิน</Chip>
              ) : (
                <Chip tone='green'>อยู่ในวงเงิน</Chip>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className='gold-line mt-5' />
      <div className='mt-3 flex flex-wrap items-center gap-2'>
        <h2 className='display text-[20px] leading-none'>รายการวันนี้</h2>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value.replace(/\D/g, ''))}
          inputMode='numeric'
          placeholder='ค้นเลข…'
          className='ml-auto w-[120px] rounded-full border px-3 py-1.5 text-[14px] outline-none focus:border-gold'
        />
        <button
          onClick={() => {
            if (!armed) {
              setArmed(true);
              setTimeout(() => setArmed(false), 3000);
              return;
            }
            store.clearEntries();
            setArmed(false);
            show('ล้างรายการทั้งหมดแล้ว', 'warn');
          }}
          className={`rounded-full px-3 py-1.5 text-[13px] font-bold transition ${
            armed ? 'bg-lot text-white' : 'border border-ink/30 text-ink2 hover:bg-ink hover:text-paper'
          }`}
        >
          {armed ? 'กดอีกครั้งเพื่อล้าง' : 'ล้างทั้งหมด'}
        </button>
      </div>

      {list.length === 0 ? (
        <div className='card mt-3 px-5 py-10 text-center'>
          <div className='display text-[20px]'>{q ? 'ไม่พบเลขนี้' : 'ยังไม่มีรายการ'}</div>
          <p className='mx-auto mt-2 max-w-[420px] text-[14px] leading-relaxed text-muted'>
            {q
              ? 'ลองค้นหาด้วยเลขอื่น หรือล้างช่องค้นหา'
              : 'พิมพ์เลขที่แป้นด้านล่างแล้วกดบันทึก หรือไปที่แท็บ ดูดแชท เพื่อวางข้อความจาก LINE ให้ระบบแยกเลขกับราคาให้เอง'}
          </p>
        </div>
      ) : (
        <ul className='mt-3 space-y-2'>
          {list.map((e, i) => {
            const key = `${e.digits}|${e.number}`;
            const isOver = overKeys.has(key);
            const ballTone = isOver ? 'ball-red' : e.status === 'half' ? 'ball-amber' : '';
            return (
              <li
                key={e.id}
                className={`card anim-row flex items-center gap-3 px-3 py-2.5 ${isOver ? '!border-lot/60' : ''}`}
                style={{ animationDelay: `${Math.min(i, 14) * 20}ms` }}
              >
                <div className={`ball ${ballTone} tabnum grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full text-[20px] font-semibold text-white`}>
                  {e.number}
                </div>
                <div className='min-w-0 flex-1'>
                  <div className='flex flex-wrap items-center gap-1.5'>
                    <span className='text-[14px] font-semibold'>{betLabel(e)}</span>
                    {e.status === 'half' && <Chip tone='amber'>จ่ายครึ่ง</Chip>}
                    {isOver && <Chip tone='red'>เกินวงเงิน</Chip>}
                    {e.source === 'chat' && <Chip tone='mute'>จากแชท</Chip>}
                  </div>
                  <div className='tabnum text-[11px] text-muted'>
                    เรท {e.status === 'half' ? e.rate / 2 : e.rate} ·{' '}
                    {new Date(e.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <div className='shrink-0 text-right'>
                  <div className='tabnum text-[19px] font-semibold leading-tight'>{money(e.stake)}</div>
                  <div className='tabnum text-[11px] text-gold'>จ่าย {money(payout(e))}</div>
                </div>
                <button
                  onClick={() => store.removeEntry(e.id)}
                  aria-label='ลบรายการ'
                  className='grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink2 transition hover:bg-lot hover:text-white'
                >
                  <Icon d='M6 6l12 12M18 6L6 18' size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className='mt-3 text-[12px] leading-relaxed text-muted'>
        วงเงินต่อเลข <b className='text-ink2'>{money(store.threshold)}</b> บาท · จำนวนเลขที่ต้องตัดส่ง{' '}
        <b className='text-lot'>{sum.overCount}</b> เลข
      </p>
    </div>
  );
}

function Shell() {
  const [tab, setTab] = useState<TabId>('key');
  const [guide, setGuide] = useState(false);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const store = useStore();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const idx = guide || tab === 'rule' || tab === 'slip' ? 3 : DOCK.findIndex((x) => x.id === tab);

  const goDock = (id: string) => {
    if (id === 'more') {
      setMore((m) => !m);
      return;
    }
    setTab(id as TabId);
    setGuide(false);
    setMore(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goMore = (id: string) => {
    if (id === 'guide') setGuide(true);
    else {
      setTab(id as TabId);
      setGuide(false);
    }
    setMore(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showKey = tab === 'key' && !guide;

  return (
    <div className='min-h-screen lg:pr-[380px]'>
      <header className='glass sticky top-0 z-40 border-x-0 border-t-0'>
        <div className='flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6'>
          <Logo compact={scrolled} />
          <div className='flex flex-col items-end gap-1'>
            <SyncBadge />
            <span className={`tabnum text-[11px] text-muted transition-all duration-300 ${scrolled ? 'max-h-0 overflow-hidden opacity-0' : 'max-h-4 opacity-100'}`}>
              {thaiDate()}
            </span>
          </div>
        </div>
        <div className='gold-line opacity-60' />
      </header>

      <main
        className={`px-4 pt-4 sm:px-6 ${
          showKey
            ? 'pb-[270px] [[data-kd=open]_&]:pb-[min(680px,94vh)] lg:pb-[120px] lg:[[data-kd=open]_&]:pb-[120px]'
            : 'pb-40'
        }`}
      >
        {guide ? (
          <Guide />
        ) : tab === 'key' ? (
          <Ledger />
        ) : tab === 'chat' ? (
          <ChatPaste />
        ) : tab === 'rule' ? (
          <RulesPanel />
        ) : tab === 'cut' ? (
          <CutBoard />
        ) : (
          <SlipMaker />
        )}

        <footer className='mt-10 border-t border-ink/15 pt-3 text-[11px] leading-relaxed text-muted'>
          Lotto Mobile · ข้อมูลเก็บในเครื่องและเซิร์ฟเวอร์อัตโนมัติ · ใช้เป็นเครื่องมือช่วยคิดเงิน
          ตรวจสอบยอดกับลูกค้าทุกครั้งก่อนปิดบิล
        </footer>
      </main>

      {more && (
        <div className='anim-fade fixed inset-0 z-[55] bg-black/60 lg:right-[380px]' onClick={() => setMore(false)}>
          <div
            className='anim-sheet glass absolute inset-x-0 bottom-0 mx-auto max-w-[520px] rounded-t-3xl px-4 pb-28 pt-3'
            onClick={(e) => e.stopPropagation()}
          >
            <div className='mx-auto mb-3 h-1 w-10 rounded-full bg-ink/30' />
            <div className='space-y-2'>
              {MORE.map((m) => (
                <button
                  key={m.id}
                  onClick={() => goMore(m.id)}
                  className='card flex w-full items-center justify-between px-4 py-3 text-left transition active:scale-[0.99]'
                >
                  <span>
                    <span className='block text-[16px] font-semibold'>{m.t}</span>
                    <span className='block text-[12px] text-muted'>{m.s}</span>
                  </span>
                  <span className='text-gold'>›</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav className='fixed bottom-3 left-1/2 z-[60] -translate-x-1/2 lg:left-[calc(50%-190px)]' aria-label='เมนูหลัก'>
        <div className='dock glass relative flex rounded-full p-1.5'>
          <span
            className='dock-pill absolute left-1.5 top-1.5 h-[56px] w-[80px] rounded-full'
            style={{ transform: `translateX(${idx * 80}px)` }}
            aria-hidden
          />
          {DOCK.map((d, i) => {
            const active = i === idx;
            return (
              <button
                key={d.id}
                onClick={() => goDock(d.id)}
                className={`relative z-10 flex h-[56px] w-[80px] flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
                  active ? 'text-[#10201a]' : 'text-ink2'
                }`}
              >
                <Icon d={d.d} />
                <span className='text-[11px] font-semibold leading-none'>{d.t}</span>
                {d.id === 'key' && store.entries.length > 0 && (
                  <span className='tabnum absolute right-3 top-1 min-w-[16px] rounded-full bg-lot px-1 text-center text-[10px] font-bold text-white'>
                    {store.entries.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {showKey && <KeyDock />}
    </div>
  );
}

export default function Page() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  );
}
