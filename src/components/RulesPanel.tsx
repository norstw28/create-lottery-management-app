"use client";

import { useState } from "react";
import { RATE_LABELS, type RuleStatus } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { SectionHead, useToast } from "./ui";

export default function RulesPanel() {
  const store = useStore();
  const { show } = useToast();
  const [number, setNumber] = useState("");
  const [status, setStatus] = useState<RuleStatus>("closed");
  const [rate, setRate] = useState("");
  const [note, setNote] = useState("");

  const submit = () => {
    const res = store.addRule({
      number,
      status,
      rate: rate.trim() ? Number(rate) : null,
      note: note.trim(),
    });
    show(res.message, res.ok ? "ok" : "warn");
    if (res.ok) {
      setNumber("");
      setRate("");
      setNote("");
    }
  };

  return (
    <div>
      <SectionHead
        no="๓"
        title="เลขอั้น · เลขเต็ม · เรทราคา"
        sub="คีย์เลขนี้เข้ามาระบบจะปฏิเสธหรือจ่ายครึ่งทันที"
      />

      {/* ฟอร์มเพิ่มกฎ */}
      <div className="border-2 border-ink bg-white/60 p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[110px_1fr_110px_1fr_auto]">
          <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span className="text-[11px] uppercase tracking-[.14em] text-muted">เลข</span>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="456"
              className="tabnum border border-ink bg-paper px-2 py-2 text-[22px] font-semibold outline-none focus:border-lot"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase tracking-[.14em] text-muted">สถานะ</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RuleStatus)}
              className="border border-ink bg-paper px-2 py-2 text-[15px] font-semibold outline-none focus:border-lot"
            >
              <option value="closed">ปิดรับ (อั้น)</option>
              <option value="half">จ่ายครึ่งราคา</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase tracking-[.14em] text-muted">เรทเฉพาะ (ถ้ามี)</span>
            <input
              value={rate}
              onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
              inputMode="decimal"
              placeholder="เช่น 45"
              className="tabnum border border-ink bg-paper px-2 py-2 text-[16px] outline-none focus:border-lot"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase tracking-[.14em] text-muted">หมายเหตุ</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 30))}
              placeholder="เลขดัง / ตามสื่อ"
              className="border border-ink bg-paper px-2 py-2 text-[15px] outline-none focus:border-lot"
            />
          </label>
          <button
            onClick={submit}
            className="self-end bg-lot px-4 py-2.5 text-[15px] font-bold text-white transition hover:bg-lotdark"
          >
            เพิ่มกฎ
          </button>
        </div>
        <p className="mt-2 text-[12px] text-muted">
          เว้นเรทว่าง = ใช้ “จ่ายครึ่งของเรทปกติ” · ระบุเรท = ใช้เรทนี้เป็นตัวสุดท้าย
        </p>
      </div>

      {/* รายการกฎ */}
      <div className="mt-5">
        <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
          เลขที่ประกาศแล้ว ({store.rules.length})
        </h3>
        {store.rules.length === 0 ? (
          <div className="border border-dashed border-ink/40 px-4 py-6 text-center text-[14px] text-muted">
            ยังไม่มีเลขอั้น — เพิ่มเลขที่ต้องการปิดรับ เช่น <b className="text-ink">456</b>
          </div>
        ) : (
          <ul className="border border-ink/30 bg-white/50">
            {store.rules.map((r) => (
              <li
                key={r.id}
                className="anim-row flex items-center gap-3 border-b border-dashed border-ink/20 px-3 py-2 last:border-b-0"
              >
                <span className="tabnum w-[58px] text-[24px] font-semibold">{r.number}</span>
                <span
                  className={`px-2 py-0.5 text-[12px] font-bold ${
                    r.status === "closed" ? "bg-lot text-white" : "bg-[#e8b93c] text-ink"
                  }`}
                >
                  {r.status === "closed" ? "ปิดรับ" : "จ่ายครึ่ง"}
                </span>
                <span className="tabnum text-[14px] font-semibold text-cash">
                  {r.rate ? `เรท ${r.rate}` : "ครึ่งของเรทปกติ"}
                </span>
                {r.note && <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{r.note}</span>}
                <span className="flex-1" />
                <button
                  onClick={() => store.removeRule(r.id)}
                  aria-label={`ลบเลข ${r.number}`}
                  className="border border-ink/40 px-2 py-1 text-[13px] font-bold transition hover:bg-lot hover:text-white"
                >
                  ลบ
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* เรทราคา */}
      <div className="mt-6">
        <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
          เรทจ่าย (บาท ต่อ 1 บาทที่ถูก)
        </h3>
        <div className="grid grid-cols-2 gap-px border border-ink/30 bg-ink/20 sm:grid-cols-3 lg:grid-cols-5">
          {RATE_LABELS.map((r) => (
            <label key={r.key} className="flex flex-col gap-1 bg-paper p-2">
              <span className="text-[12px] font-semibold text-ink2">
                {r.digits === 1 ? "วิ่ง" : `${r.digits} ตัว`} {r.play === "tote" ? "โต๊ด" : "เต็ง"}{" "}
                {r.pos === "top" ? "บน" : "ล่าง"}
              </span>
              <input
                value={store.rates[r.key] ?? ""}
                onChange={(e) => {
                  const v = Number(e.target.value.replace(/[^\d.]/g, ""));
                  store.setRate(r.key, Number.isFinite(v) ? v : 0);
                }}
                inputMode="decimal"
                className="tabnum border border-ink/40 bg-white/70 px-2 py-1.5 text-[19px] font-semibold outline-none focus:border-lot"
              />
            </label>
          ))}
        </div>
      </div>

      {/* วงเงิน */}
      <div className="mt-6 border-2 border-ink bg-ink px-4 py-3 text-paper">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[.16em] text-[#8b8172]">
              วงเงินความเสี่ยงต่อเลข (Over limit)
            </div>
            <div className="text-[13px] text-[#c9c1b1]">เลขไหนรวมกันแล้วเกินวงเงินนี้ จะถูกตัดยอดส่งเจ้ามือใหญ่</div>
          </div>
          <input
            value={store.threshold}
            onChange={(e) => store.setThreshold(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))}
            inputMode="numeric"
            className="tabnum ml-auto w-[160px] border border-[#f3ede1]/30 bg-black/40 px-3 py-2 text-right text-[22px] font-semibold text-[#7ee0a8] outline-none focus:border-lot"
          />
          <span className="text-[14px] text-[#8b8172]">บาท</span>
        </div>
      </div>
    </div>
  );
}
