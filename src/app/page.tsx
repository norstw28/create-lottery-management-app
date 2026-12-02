'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChatPaste from '@/components/ChatPaste';
import CutBoard from '@/components/CutBoard';
import Guide from '@/components/Guide';
import KeyDock from '@/components/KeyDock';
import RulesPanel from '@/components/RulesPanel';
import SlipMaker from '@/components/SlipMaker';
import SyncCenter from '@/components/SyncCenter';
import { Logo } from '@/components/Logo';
import { Chip, Sheet, ToastProvider, useToast } from '@/components/ui';
import {
  baseRate,
  betLabel,
  buildRiskGroups,
  findRule,
  money,
  payout,
  summarize,
  thaiDate,
  uid,
  type Entry,
  type Play,
  type Pos,
} from '@/lib/lotto';
import { StoreProvider, useStore } from '@/lib/store';

type TabId = 'key' | 'chat' | 'rule' | 'cut' | 'slip';
type DockId = TabId | 'more';

const DOCK: { id: DockId; t: string; d: string }[] = [
  { id: 'key', t: 'คีย์โพย', d: 'M5 7h14M5 12h14M5 17h9' },
  { id: 'chat', t: 'ดูดแชท', d: 'M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.2-4A7.5 7.5 0 1 1 20 11.5z' },
  { id: 'cut', t: 'ตัดยอด', d: 'M5 20v-7m7 7V5m7 15v-9' },
  { id: 'rule', t: 'เลขอั้น', d: 'M12 3l8 4v5c0 4.6-3.2 7.7-8 9-4.8-1.3-8-4.4-8-9V7l8-4z' },
  { id: 'more', t: 'เพิ่มเติม', d: 'M6 12h.01M12 12h.01M18 12h.01' },
];

const MORE = [
  {
    id: 'slip',
    t: 'สลิปยืนยันยอด',
    s: 'วาดรูปสลิปแล้วแชร์กลับเข้าแชท',
    icon: 'M7 3h10v4H7zM5 7h14v14H5zM9 12h6M9 16h4',
    tone: 'bg-[#e7efe8] text-[#147d5a]',
  },
  {
    id: 'sync',
    t: 'ซิงก์ & สำรองข้อมูล',
    s: 'ดูสถานะค้างส่ง ส่งออก JSON และกู้คืนข้อมูล',
    icon: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
    tone: 'bg-[#eaf2ec] text-[#147d5a]',
  },
  {
    id: 'guide',
    t: 'ติดตั้งแอป & APK',
    s: 'เพิ่มลงหน้าจอหลัก หรือสร้างไฟล์ .apk',
    icon: 'M12 3v12m0 0l-4-4m4 4l4-4M5 20h14',
    tone: 'bg-[#fbf2df] text-[#856019]',
  },
];

function Icon({ d, size = 22, sw = 1.8 }: { d: string; size?: number; sw?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

function useCount(v: number) {
  const [d, setD] = useState(v);
  const ref = useRef(v);
  useEffect(() => {
    const from = ref.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 500);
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

function EntryEditor({
  entry,
  onClose,
  onRepeat,
}: {
  entry: Entry;
  onClose: () => void;
  onRepeat: (e: Entry) => void;
}) {
  const store = useStore();
  const { show } = useToast();
  const [number, setNumber] = useState(entry.number);
  const [play, setPlay] = useState<Play>(entry.play);
  const [pos, setPos] = useState<Pos>(entry.pos);
  const [stake, setStake] = useState(String(entry.stake));

  const digits = (number.length || 2) as 1 | 2 | 3;
  const isRun = digits === 1;
  const base = baseRate(store.rates, digits, isRun ? 'straight' : play, pos);

  const save = () => {
    const amount = parseInt(stake || '0', 10);
    if (!/^\d{1,3}$/.test(number)) {
      show('กรอกเลข 1–3 หลัก', 'warn');
      return;
    }
    if (!amount || amount <= 0) {
      show('ยอดเงินต้องมากกว่า 0', 'warn');
      return;
    }
    const rule = findRule(store.rules, number);
    if (rule?.status === 'closed') {
      show(`เลข ${number} ปิดรับ — บันทึกไม่ได้`, 'err');
      return;
    }
    const finalPlay: Play = isRun ? 'straight' : play;
    store.updateEntry(entry.id, {
      number,
      digits,
      play: finalPlay,
      pos,
      stake: amount,
      rate: rule?.rate ?? baseRate(store.rates, digits, finalPlay, pos),
      status: rule?.status === 'half' && !rule.rate ? 'half' : 'normal',
    });
    show(`บันทึกเลข ${number} · ${amount.toLocaleString('en-US')} บาทแล้ว`, 'ok');
    onClose();
  };

  const label = 'mb-1.5 block text-[11px] font-semibold text-muted';

  return (
    <Sheet
      open
      onClose={onClose}
      title={`แก้ไขโพย ${entry.number}`}
      subtitle="เปลี่ยนเลข ชนิด ยอดเงิน แล้วบันทึก หรือแตะทำซ้ำเพื่อเพิ่มโพยแบบเดียวกัน"
      footer={
        <div className="grid grid-cols-[1fr_1.4fr] gap-2">
          <button
            onClick={() => {
              onRepeat(entry);
              onClose();
            }}
            className="keycap h-[50px] text-[14px] font-semibold"
          >
            ทำซ้ำโพยนี้
          </button>
          <button onClick={save} className="keycap keycap-primary h-[50px] text-[15px] font-bold">
            บันทึกการแก้ไข
          </button>
        </div>
      }
    >
      <div className="space-y-4 pb-4">
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>เลข 1–3 หลัก</span>
            <input
              autoFocus
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 3))}
              inputMode="numeric"
              className="well tabnum h-[52px] w-full px-3.5 text-[26px] font-semibold text-ink"
            />
          </label>
          <label>
            <span className={label}>ยอดเงิน (บาท)</span>
            <input
              value={stake}
              onChange={(e) => setStake(e.target.value.replace(/\D/g, '').slice(0, 7))}
              inputMode="numeric"
              className="well tabnum h-[52px] w-full px-3.5 text-[26px] font-semibold text-cash"
            />
          </label>
        </div>

        <div>
          <span className={label}>ยอดด่วน</span>
          <div className="grid grid-cols-6 gap-1.5">
            {[10, 20, 50, 100, 500, 1000].map((q) => (
              <button
                key={q}
                onClick={() => setStake(String(q))}
                className={`keycap tabnum h-[40px] text-[12px] font-semibold ${
                  stake === String(q) ? 'keycap-selected' : ''
                }`}
              >
                {q >= 1000 ? '1k' : q}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className={label}>แบบแทง</span>
            <div className="segmented grid grid-cols-2 gap-1">
              <button
                type="button"
                data-active={play === 'straight'}
                disabled={isRun}
                onClick={() => setPlay('straight')}
              >
                เต็ง
              </button>
              <button
                type="button"
                data-active={play === 'tote'}
                disabled={isRun}
                onClick={() => setPlay('tote')}
              >
                โต๊ด
              </button>
            </div>
          </div>
          <div>
            <span className={label}>ตำแหน่ง</span>
            <div className="segmented grid grid-cols-2 gap-1">
              <button type="button" data-active={pos === 'top'} onClick={() => setPos('top')}>
                บน
              </button>
              <button
                type="button"
                data-active={pos === 'bottom'}
                onClick={() => setPos('bottom')}
              >
                ล่าง
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#e3e9e2] bg-[#f4f7f3] px-4 py-3">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted">ชนิด</span>
            <span className="font-semibold">
              {betLabel({ digits, play: isRun ? 'straight' : play, pos })}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[13px]">
            <span className="text-muted">เรทที่ใช้</span>
            <span className="tabnum font-semibold text-[#9a6d1e]">{base} บาท</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[13px]">
            <span className="text-muted">จ่ายถ้าถูก</span>
            <span className="tabnum font-semibold text-cash">
              {money((parseInt(stake || '0', 10) || 0) * base)} บาท
            </span>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function Ledger({ onSyncOpen }: { onSyncOpen: () => void }) {
  const store = useStore();
  const { show } = useToast();
  const [q, setQ] = useState('');
  const [armed, setArmed] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const undoSnapshot = useRef<Entry[] | null>(null);

  const sum = useMemo(
    () => summarize(store.entries, store.threshold),
    [store.entries, store.threshold],
  );
  const groups = useMemo(() => buildRiskGroups(store.entries), [store.entries]);
  const overKeys = useMemo(
    () => new Set(groups.filter((g) => g.risk > store.threshold).map((g) => g.key)),
    [groups, store.threshold],
  );
  const maxRisk = useMemo(() => groups.reduce((m, g) => Math.max(m, g.risk), 0), [groups]);
  const pct = store.threshold > 0 ? Math.min(1, maxRisk / store.threshold) : 0;
  const riskColor = pct < 0.6 ? '#36a078' : pct < 0.9 ? '#c18c30' : '#d92d4b';

  const stakeC = useCount(sum.totalStake);
  const payC = useCount(sum.totalPayout);

  const list = useMemo(() => {
    const needle = q.trim();
    const arr = needle ? store.entries.filter((e) => e.number.includes(needle)) : store.entries;
    return [...arr].sort((a, b) => b.at - a.at);
  }, [store.entries, q]);

  const offerUndo = useCallback(
    (text: string) => {
      show(text, 'warn', {
        label: 'เลิกทำ',
        onClick: () => {
          const snapshot = undoSnapshot.current;
          if (!snapshot) return;
          store.restoreEntries(snapshot);
          undoSnapshot.current = null;
          show('กู้คืนรายการเดิมแล้ว', 'ok');
        },
      });
    },
    [show, store],
  );

  const removeOne = (e: Entry) => {
    undoSnapshot.current = store.entries;
    store.removeEntry(e.id);
    offerUndo(`ลบเลข ${e.number} แล้ว`);
  };

  const clearAll = () => {
    undoSnapshot.current = store.entries;
    store.clearEntries();
    setArmed(false);
    offerUndo('ล้างรายการทั้งหมดแล้ว');
  };

  const repeat = useCallback(
    (e: Entry) => {
      store.addEntries([{ ...e, id: uid(), at: Date.now() }]);
      show(`ทำซ้ำเลข ${e.number} · ${money(e.stake)} บาท`, 'ok');
    },
    [show, store],
  );

  return (
    <div>
      <section className="hero overflow-hidden rounded-[24px] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-white/65">ยอดรับวันนี้</p>
            <div className="tabnum mt-1 text-[36px] font-semibold leading-none tracking-tight text-[#f4d99b]">
              {money(stakeC)}
            </div>
            <p className="mt-1.5 text-[12px] text-white/60">
              {store.entries.length} รายการ · {thaiDate()}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3.5 py-2.5 text-right">
            <div className="text-[10px] text-white/55">จ่ายสูงสุด</div>
            <div className="tabnum mt-0.5 text-[19px] font-semibold leading-none text-[#ffb3c1]">
              {money(payC)}
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-white/10 pt-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-[11px] text-white/55">ความเสี่ยงสูงสุดต่อเลข</div>
              <div className="tabnum mt-0.5 text-[20px] font-semibold leading-none">
                {money(maxRisk)} <span className="text-[12px] font-normal text-white/50">บาท</span>
              </div>
            </div>
            <div className="text-right">
              {sum.overCount ? (
                <Chip tone="red">เกินวงเงิน {sum.overCount} เลข</Chip>
              ) : pct >= 0.8 ? (
                <Chip tone="amber">ใกล้เต็มวงเงิน</Chip>
              ) : (
                <Chip tone="green">อยู่ในวงเงิน</Chip>
              )}
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-[width,background] duration-500"
              style={{ width: `${Math.max(2, pct * 100)}%`, background: riskColor }}
            />
          </div>
          <div className="tabnum mt-1.5 flex justify-between text-[10.5px] text-white/45">
            <span>ใช้ไป {Math.round(pct * 100)}%</span>
            <span>วงเงิน {money(store.threshold)} บาท/เลข</span>
          </div>
        </div>
      </section>

      {store.pendingCount > 0 && (
        <button
          onClick={onSyncOpen}
          className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-[#ecd5a2] bg-[#fdf6e7] px-3.5 py-2.5 text-left"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#f2e2bd] text-[#856019]">
            <Icon d="M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-[#7c5a17]">
              มี {store.pendingCount} รายการรอซิงก์
            </span>
            <span className="block text-[11.5px] text-[#96793c]">
              ข้อมูลอยู่ในเครื่องแล้ว · แตะเพื่อดูสถานะหรือซิงก์ใหม่
            </span>
          </span>
          <span className="text-[20px] text-[#b3924f]">›</span>
        </button>
      )}

      {store.entries.length > 0 && (
        <div className="sticky top-[70px] z-30 -mx-1 mt-4">
          <div className="glass grid grid-cols-3 rounded-2xl border border-[#dfe6df] px-2 py-2.5 shadow-[0_8px_22px_-14px_rgba(21,37,29,.3)]">
            <div className="border-r border-[#e6ebe5] px-2.5">
              <div className="text-[10px] text-muted">รับรวม</div>
              <div className="tabnum mt-0.5 truncate text-[15px] font-semibold text-cash">
                {money(sum.totalStake)}
              </div>
            </div>
            <div className="border-r border-[#e6ebe5] px-2.5">
              <div className="text-[10px] text-muted">จ่ายสูงสุด</div>
              <div className="tabnum mt-0.5 truncate text-[15px] font-semibold text-lot">
                {money(sum.totalPayout)}
              </div>
            </div>
            <div className="px-2.5">
              <div className="text-[10px] text-muted">ตัดส่ง</div>
              <div
                className={`tabnum mt-0.5 truncate text-[15px] font-semibold ${
                  sum.overCount ? 'text-lot' : 'text-ink2'
                }`}
              >
                {sum.overCount} เลข
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mb-3 mt-5 flex items-center gap-2">
        <h2 className="display text-[20px] leading-none">รายการล่าสุด</h2>
        <Chip tone="mute">{list.length}</Chip>
        <div className="ml-auto flex items-center gap-1.5">
          <label className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-1.5L21 21" size={16} />
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              placeholder="ค้นเลข"
              aria-label="ค้นหารายการ"
              className="well h-10 w-[104px] rounded-full pl-9 pr-3 text-[14px] text-ink"
            />
          </label>
          {store.entries.length > 0 && (
            <button
              onClick={() => {
                if (!armed) {
                  setArmed(true);
                  setTimeout(() => setArmed(false), 3000);
                  return;
                }
                clearAll();
              }}
              className={`h-10 shrink-0 rounded-full px-3.5 text-[12.5px] font-semibold transition ${
                armed ? 'bg-lot text-white' : 'border border-[#dfe5df] bg-white text-ink2'
              }`}
            >
              {armed ? 'ยืนยันล้าง' : 'ล้าง'}
            </button>
          )}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl bg-[#eaf2ec] text-[#147d5a]">
            <Icon d="M5 7h14M5 12h14M5 17h9" size={28} sw={1.6} />
          </span>
          <div className="display mt-4 text-[19px]">{q ? 'ไม่พบเลขนี้' : 'ยังไม่มีรายการ'}</div>
          <p className="mt-1.5 max-w-[320px] text-[13.5px] leading-relaxed text-muted">
            {q
              ? 'ลองค้นหาด้วยเลขอื่น หรือล้างช่องค้นหา'
              : 'กดปุ่ม “เปิดแป้นคีย์” ด้านล่างเพื่อคีย์โพย หรือไปที่ “ดูดแชท” เพื่อวางข้อความจาก LINE'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {list.map((e, i) => {
            const key = `${e.digits}|${e.number}`;
            const isOver = overKeys.has(key);
            const ballTone = isOver ? 'ball-red' : e.status === 'half' ? 'ball-amber' : '';
            return (
              <li
                key={e.id}
                className={`card anim-row flex items-center gap-2.5 p-3 ${
                  isOver ? '!border-[#efb6c3] !bg-[#fff7f8]' : ''
                }`}
                style={{ animationDelay: `${Math.min(i, 12) * 20}ms` }}
              >
                <div
                  className={`ball ${ballTone} tabnum grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl text-[20px] font-semibold text-white`}
                >
                  {e.number}
                </div>
                <button
                  onClick={() => setEditing(e)}
                  className="min-w-0 flex-1 text-left"
                  aria-label={`แก้ไขเลข ${e.number}`}
                >
                  <span className="flex flex-wrap items-center gap-1">
                    <span className="text-[13.5px] font-semibold">{betLabel(e)}</span>
                    {e.status === 'half' && <Chip tone="amber">จ่ายครึ่ง</Chip>}
                    {isOver && <Chip tone="red">เกินวงเงิน</Chip>}
                    {e.source === 'chat' && <Chip tone="mute">จากแชท</Chip>}
                  </span>
                  <span className="tabnum mt-1 block text-[11px] text-muted">
                    เรท {e.status === 'half' ? e.rate / 2 : e.rate} ·{' '}
                    {new Date(e.at).toLocaleTimeString('th-TH', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </button>
                <div className="shrink-0 text-right">
                  <div className="tabnum text-[18px] font-semibold leading-tight">
                    {money(e.stake)}
                  </div>
                  <div className="tabnum mt-0.5 text-[10.5px] text-cash">
                    จ่าย {money(payout(e))}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    onClick={() => repeat(e)}
                    aria-label={`ทำซ้ำเลข ${e.number}`}
                    className="grid h-[26px] w-8 place-items-center rounded-lg border border-[#dfe5df] bg-white text-[#147d5a] active:bg-[#e7efe8]"
                  >
                    <Icon d="M8 8h11v11H8zM16 8V5H5v11h3" size={14} />
                  </button>
                  <button
                    onClick={() => removeOne(e)}
                    aria-label={`ลบเลข ${e.number}`}
                    className="grid h-[26px] w-8 place-items-center rounded-lg border border-[#f0d8dd] bg-white text-[#c35b70] active:bg-[#fdeef1]"
                  >
                    <Icon d="M6 6l12 12M18 6L6 18" size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {store.entries.length > 0 && (
        <p className="mt-4 text-center text-[12px] leading-relaxed text-muted">
          แตะที่รายการเพื่อแก้ไข · วงเงินต่อเลข{' '}
          <b className="text-ink2">{money(store.threshold)}</b> บาท · ต้องตัดส่ง{' '}
          <b className="text-lot">{sum.overCount}</b> เลข
        </p>
      )}

      {editing && (
        <EntryEditor
          key={editing.id}
          entry={editing}
          onClose={() => setEditing(null)}
          onRepeat={repeat}
        />
      )}
    </div>
  );
}

function Shell() {
  const [tab, setTab] = useState<TabId>('key');
  const [guide, setGuide] = useState(false);
  const [more, setMore] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const store = useStore();

  useEffect(() => {
    if (!more) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false);
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', h);
      document.body.style.overflow = '';
    };
  }, [more]);

  const active: DockId = guide || tab === 'slip' ? 'more' : tab;

  const goDock = (id: DockId) => {
    if (id === 'more') {
      setMore(true);
      return;
    }
    setTab(id);
    setGuide(false);
    setMore(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goMore = (id: string) => {
    setMore(false);
    if (id === 'sync') setSyncOpen(true);
    else if (id === 'guide') setGuide(true);
    else {
      setTab(id as TabId);
      setGuide(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showKey = tab === 'key' && !guide;
  const pending = store.pendingCount;

  return (
    <div className="min-h-[100dvh] lg:pr-[380px]">
      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2.5">
            <span className="hidden text-[12px] text-muted sm:block">{thaiDate()}</span>
            <button onClick={() => setSyncOpen(true)} aria-label="ดูสถานะการซิงก์">
              <Chip tone={pending ? 'amber' : store.sync === 'offline' ? 'mute' : 'green'}>
                {pending ? `รอซิงก์ ${pending}` : store.sync === 'offline' ? 'ออฟไลน์' : 'ซิงก์แล้ว'}
              </Chip>
            </button>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto max-w-3xl px-4 pt-4 sm:px-6 sm:pt-6 ${
          showKey ? 'keypad-pad' : 'pb-[calc(96px+env(safe-area-inset-bottom))]'
        }`}
      >
        {guide ? (
          <Guide />
        ) : tab === 'key' ? (
          <Ledger onSyncOpen={() => setSyncOpen(true)} />
        ) : tab === 'chat' ? (
          <ChatPaste />
        ) : tab === 'rule' ? (
          <RulesPanel />
        ) : tab === 'cut' ? (
          <CutBoard />
        ) : (
          <SlipMaker />
        )}

        <footer className="mt-10 border-t border-[#e2e8e2] py-5 text-center text-[11px] leading-relaxed text-muted">
          Lotto Mobile · เครื่องมือช่วยคิดเงิน เก็บข้อมูลในเครื่องและซิงก์อัตโนมัติ
          <br className="sm:hidden" /> ตรวจสอบยอดกับลูกค้าทุกครั้งก่อนปิดบิล
        </footer>
      </main>

      {more && (
        <div
          className="anim-fade fixed inset-0 z-[80] bg-[#10251b]/45 backdrop-blur-[2px]"
          onClick={() => setMore(false)}
          role="presentation"
        >
          <div
            className="anim-sheet absolute inset-x-0 bottom-0 mx-auto max-w-lg rounded-t-[28px] bg-[#fafcf9] px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-20px_60px_-20px_rgba(16,37,27,.4)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="เมนูเพิ่มเติม"
          >
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-[#ccd6ce]" />
            <h3 className="display px-1 text-[20px]">เมนูเพิ่มเติม</h3>
            <p className="mb-4 mt-0.5 px-1 text-[12.5px] text-muted">
              เครื่องมือสำหรับปิดบิล สำรองข้อมูล และติดตั้งแอป
            </p>
            <div className="space-y-2.5">
              {MORE.map((m) => (
                <button
                  key={m.id}
                  onClick={() => goMore(m.id)}
                  className="card flex w-full items-center gap-3.5 p-3.5 text-left transition active:scale-[0.99]"
                >
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${m.tone}`}>
                    <Icon d={m.icon} size={23} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold">{m.t}</span>
                    <span className="mt-0.5 block text-[12.5px] text-muted">{m.s}</span>
                  </span>
                  <span className="text-[22px] font-light text-[#9aa89f]">›</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav
        className="dock glass fixed inset-x-0 bottom-0 z-[60] border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="เมนูหลัก"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1.5 pt-1">
          {DOCK.map((d) => {
            const isActive = active === d.id && !(d.id === 'more' && more);
            return (
              <button
                key={d.id}
                onClick={() => goDock(d.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`nav-item relative flex flex-col items-center justify-center gap-1 ${
                  isActive ? 'nav-item-active' : ''
                }`}
              >
                <span
                  className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${
                    isActive ? 'bg-[#e3efe7]' : ''
                  }`}
                >
                  <Icon d={d.d} size={21} sw={isActive ? 2.1 : 1.7} />
                </span>
                <span className={`text-[10.5px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {d.t}
                </span>
                {d.id === 'key' && store.entries.length > 0 && (
                  <span className="tabnum absolute right-[calc(50%-25px)] top-0 min-w-[17px] rounded-full border-2 border-[#fafcf9] bg-lot px-1 text-center text-[9.5px] font-bold leading-[15px] text-white">
                    {store.entries.length > 99 ? '99+' : store.entries.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {showKey && <KeyDock />}
      <SyncCenter open={syncOpen} onClose={() => setSyncOpen(false)} />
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
