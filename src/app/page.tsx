"use client";

import { useMemo, useState } from "react";
import ChatPaste from "@/components/ChatPaste";
import CutBoard from "@/components/CutBoard";
import Guide from "@/components/Guide";
import KeyDock from "@/components/KeyDock";
import RulesPanel from "@/components/RulesPanel";
import SlipMaker from "@/components/SlipMaker";
import { Chip, ToastProvider, useToast } from "@/components/ui";
import { betLabel, buildRiskGroups, money, payout, summarize, thaiDate } from "@/lib/lotto";
import { StoreProvider, useStore } from "@/lib/store";

const TABS = [
  { id: "key", t: "คีย์โพย" },
  { id: "chat", t: "ดูดแชท" },
  { id: "rule", t: "เลขอั้น" },
  { id: "cut", t: "ตัดยอด" },
  { id: "slip", t: "สลิป" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function SyncBadge() {
  const { sync } = useStore();
  const map = {
    saving: { t: "กำลังบันทึก…", tone: "amber" as const },
    saved: { t: "ซิงก์แล้ว", tone: "green" as const },
    offline: { t: "ออฟไลน์ · เก็บในเครื่อง", tone: "mute" as const },
    idle: { t: "เตรียมพร้อม", tone: "mute" as const },
  };
  const m = map[sync];
  return <Chip tone={m.tone}>{m.t}</Chip>;
}

function Ledger() {
  const store = useStore();
  const { show } = useToast();
  const [q, setQ] = useState("");
  const [armed, setArmed] = useState(false);

  const sum = useMemo(
    () => summarize(store.entries, store.threshold),
    [store.entries, store.threshold],
  );
  const groups = useMemo(() => buildRiskGroups(store.entries), [store.entries]);
  const overKeys = useMemo(
    () => new Set(groups.filter((g) => g.risk > store.threshold).map((g) => g.key)),
    [groups, store.threshold],
  );

  const list = useMemo(() => {
    const needle = q.trim();
    const arr = needle
      ? store.entries.filter((e) => e.number.includes(needle))
      : store.entries;
    return [...arr].sort((a, b) => b.at - a.at);
  }, [store.entries, q]);

  return (
    <div>
      {/* แถบสรุป */}
      <div className="grid grid-cols-3 gap-px border-2 border-ink bg-ink">
        <div className="bg-paper px-3 py-2">
          <div className="text-[10px] uppercase tracking-[.14em] text-muted">เงินรับ</div>
          <div className="tabnum text-[22px] font-semibold leading-tight text-cash">
            {money(sum.totalStake)}
          </div>
        </div>
        <div className="bg-paper px-3 py-2">
          <div className="text-[10px] uppercase tracking-[.14em] text-muted">จ่ายสูงสุด</div>
          <div className="tabnum text-[22px] font-semibold leading-tight text-lot">
            {money(sum.totalPayout)}
          </div>
        </div>
        <div className={`${sum.overCount ? "bg-lot text-white" : "bg-paper"} px-3 py-2`}>
          <div className={`text-[10px] uppercase tracking-[.14em] ${sum.overCount ? "text-white/80" : "text-muted"}`}>
            เกินวงเงิน
          </div>
          <div className="tabnum text-[22px] font-semibold leading-tight">{sum.overCount} เลข</div>
        </div>
      </div>

      {/* หัวเทป */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-b-2 border-ink pb-2">
        <h2 className="display text-[22px] leading-none">เทปรายการวันนี้</h2>
        <span className="tabnum text-[13px] text-muted">{store.entries.length} รายการ</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          placeholder="ค้นเลข…"
          className="ml-auto w-[130px] border border-ink bg-white/70 px-2 py-1.5 text-[14px] outline-none focus:border-lot"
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
            show("ล้างรายการทั้งหมดแล้ว", "warn");
          }}
          className={`px-3 py-1.5 text-[13px] font-bold transition ${
            armed ? "bg-lot text-white" : "border border-ink/50 text-ink2 hover:bg-ink hover:text-paper"
          }`}
        >
          {armed ? "กดอีกครั้งเพื่อล้าง" : "ล้างทั้งหมด"}
        </button>
      </div>

      {list.length === 0 ? (
        <div className="mt-4 border-2 border-dashed border-ink/40 px-5 py-10 text-center">
          <div className="display text-[20px]">{q ? "ไม่พบเลขนี้" : "ยังไม่มีรายการ"}</div>
          <p className="mx-auto mt-2 max-w-[420px] text-[14px] leading-relaxed text-muted">
            {q
              ? "ลองค้นหาด้วยเลขอื่น หรือล้างช่องค้นหา"
              : "พิมพ์เลขที่แป้นด้านล่างแล้วกดบันทึก หรือไปที่แท็บ “ดูดแชท” เพื่อวางข้อความจาก LINE ให้ระบบแยกเลขกับราคาให้เอง"}
          </p>
        </div>
      ) : (
        <ul className="mt-3 border-x border-t border-ink/25 bg-white/45">
          {list.map((e, i) => {
            const key = `${e.digits}|${e.number}`;
            const isOver = overKeys.has(key);
            return (
              <li
                key={e.id}
                className={`anim-row flex items-stretch border-b border-dashed border-ink/30 ${
                  i % 2 ? "bg-paper2/45" : ""
                } ${isOver ? "bg-lot/10" : ""}`}
                style={{ animationDelay: `${Math.min(i, 14) * 16}ms` }}
              >
                <div className="perf w-4 shrink-0 border-r border-ink/15 bg-paper2" aria-hidden />
                <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2">
                  <span
                    className={`tabnum w-[64px] shrink-0 text-[27px] font-semibold leading-none ${
                      e.status === "half" ? "text-[#9a7b12]" : ""
                    }`}
                  >
                    {e.number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-semibold">{betLabel(e)}</span>
                      {e.status === "half" && <Chip tone="amber">จ่ายครึ่ง</Chip>}
                      {isOver && <Chip tone="red">เกินวงเงิน</Chip>}
                      {e.source === "chat" && <Chip tone="mute">จากแชท</Chip>}
                    </div>
                    <div className="tabnum text-[11px] text-muted">
                      เรท {e.status === "half" ? e.rate / 2 : e.rate} ·{" "}
                      {new Date(e.at).toLocaleTimeString("th-TH", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabnum text-[19px] font-semibold leading-tight">
                      {money(e.stake)}
                    </div>
                    <div className="tabnum text-[11px] text-lot">จ่าย {money(payout(e))}</div>
                  </div>
                  <button
                    onClick={() => store.removeEntry(e.id)}
                    aria-label="ลบรายการ"
                    className="ml-1 h-8 w-8 shrink-0 border border-ink/35 text-[14px] font-bold text-ink2 transition hover:bg-lot hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-[12px] leading-relaxed text-muted">
        รวมความเสี่ยงทุกเลข {money(sum.totalPayout)} บาท · วงเงินต่อเลข{" "}
        <b className="text-ink2">{money(store.threshold)}</b> บาท · จำนวนเลขที่ต้องตัดส่ง{" "}
        <b className="text-lot">{sum.overCount}</b> เลข
      </p>
    </div>
  );
}

function Shell() {
  const [tab, setTab] = useState<TabId>("key");
  const [guide, setGuide] = useState(false);
  const store = useStore();

  return (
    <div className="min-h-screen lg:pr-[380px]">
      {/* หัวแอป */}
      <header className="relative overflow-hidden border-b-2 border-ink bg-[#17140f]">
        <img
          src="/images/desk.jpg"
          alt=""
          aria-hidden
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#17140f]/95 via-[#17140f]/80 to-[#17140f]/40" />
        <div className="relative flex items-start gap-4 px-4 py-6 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[.24em] text-[#e8b93c]">
              โปรแกรมตัดหวย · เจ้ามือยุคใหม่
            </div>
            <h1 className="display text-[44px] leading-[0.92] text-paper sm:text-[56px]">
              ตัดหวย
            </h1>
            <div className="mt-2 h-[3px] w-[120px] bg-lot" />
            <p className="mt-2 max-w-[520px] text-[13px] leading-relaxed text-[#d8d1c2] sm:text-[14px]">
              คีย์เร็วด้วยแป้นเฉพาะตัว · ดูดเลข-ราคาจากแชท · เลขอั้นปฏิเสธทันที · ตัดยอดส่งเจ้ามือใหญ่ ·
              สร้างสลิปยืนยันยอด
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <SyncBadge />
              <span className="tabnum text-[12px] text-[#a49b8a]">{thaiDate()}</span>
            </div>
          </div>
          <div className="hidden shrink-0 sm:block">
            <div className="anim-stamp">
              <div className="flex h-[112px] w-[112px] rotate-[-12deg] flex-col items-center justify-center rounded-full border-[3px] border-lot/90 text-lot opacity-90">
                <div className="flex h-[96px] w-[96px] flex-col items-center justify-center rounded-full border border-lot/70 text-center">
                  <span className="text-[12px] font-bold leading-tight">โพยประจำวัน</span>
                  <span className="tabnum text-[15px] font-bold leading-tight">{thaiDate()}</span>
                  <span className="text-[10px] tracking-[.1em]">ยืนยันยอด</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* แท็บ */}
      <nav className="sticky top-0 z-40 border-b-2 border-ink bg-paper/95 backdrop-blur">
        <div className="flex items-stretch gap-px overflow-x-auto px-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setGuide(false);
              }}
              className={`relative shrink-0 px-4 py-3 text-[15px] font-semibold transition ${
                tab === t.id && !guide
                  ? "bg-ink text-paper"
                  : "text-ink2 hover:bg-paper2"
              }`}
            >
              {t.t}
              {t.id === "key" && store.entries.length > 0 && (
                <span
                  className={`tabnum ml-1.5 px-1 text-[11px] ${
                    tab === t.id && !guide ? "bg-lot text-white" : "bg-lot/20 text-lot"
                  }`}
                >
                  {store.entries.length}
                </span>
              )}
            </button>
          ))}
          <button
            onClick={() => setGuide((g) => !g)}
            className={`ml-auto shrink-0 px-4 py-3 text-[14px] font-bold transition ${
              guide ? "bg-lot text-white" : "text-lot hover:bg-lot/10"
            }`}
          >
            ⬇ ติดตั้ง / .apk
          </button>
        </div>
      </nav>

      <main className={`px-4 py-5 sm:px-6 ${tab === "key" && !guide ? "keypad-pad" : ""}`}>
        {guide ? (
          <Guide />
        ) : tab === "key" ? (
          <Ledger />
        ) : tab === "chat" ? (
          <ChatPaste />
        ) : tab === "rule" ? (
          <RulesPanel />
        ) : tab === "cut" ? (
          <CutBoard />
        ) : (
          <SlipMaker />
        )}

        <footer className="mt-10 border-t-2 border-ink pt-3 text-[11px] leading-relaxed text-muted">
          โปรแกรมตัดหวย · ข้อมูลเก็บในเครื่องและเซิร์ฟเวอร์อัตโนมัติ · ใช้เป็นเครื่องมือช่วยคิดเงิน
          ตรวจสอบยอดกับลูกค้าทุกครั้งก่อนปิดบิล
        </footer>
      </main>

      {tab === "key" && !guide && <KeyDock />}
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
