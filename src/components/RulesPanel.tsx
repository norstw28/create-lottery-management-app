"use client";

import { useState } from "react";
import { RATE_LABELS, type RuleStatus } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { Chip, SectionHead, useToast } from "./ui";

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
      <div className="card p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[110px_1fr_120px_1fr_auto]">
          <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span className="text-[10px] uppercase tracking-[.16em] text-muted">เลข</span>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="456"
              className="well tabnum h-[44px] px-3 text-[20px] font-semibold text-ink outline-none focus:!border-gold"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-[.16em] text-muted">สถานะ</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RuleStatus)}
              className="well h-[44px] px-3 text-[14px] font-semibold text-ink outline-none focus:!border-gold"
            >
              <option value="closed">ปิดรับ (อั้น)</option>
              <option value="half">จ่ายครึ่งราคา</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-[.16em] text-muted">เรทเฉพาะ (ถ้ามี)</span>
            <input
              value={rate}
              onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
              inputMode="decimal"
              placeholder="เช่น 45"
              className="well tabnum h-[44px] px-3 text-[16px] text-ink outline-none focus:!border-gold"
            />
          </label>
          <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span className="text-[10px] uppercase tracking-[.16em] text-muted">หมายเหตุ</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 30))}
              placeholder="เลขดัง / ตามสื่อ"
              className="well h-[44px] px-3 text-[14px] text-ink outline-none focus:!border-gold"
            />
          </label>
          <button
            onClick={submit}
            className="keycap keycap-red col-span-2 h-[44px] px-5 text-[15px] font-bold sm:col-span-1 sm:self-end"
          >
            เพิ่มกฎ
          </button>
        </div>
        <p className="mt-2.5 text-[12px] text-muted">
          เว้นเรทว่าง = ใช้ “จ่ายครึ่งของเรทปกติ” · ระบุเรท = ใช้เรทนี้เป็นตัวสุดท้าย
        </p>
      </div>

      {/* รายการกฎ */}
      <div className="mt-6">
        <div className="mb-2.5 flex items-center gap-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[.18em] text-ink2">
            เลขที่ประกาศแล้ว
          </h3>
          <Chip tone="mute">{store.rules.length} เลข</Chip>
        </div>
        {store.rules.length === 0 ? (
          <div className="card px-5 py-8 text-center text-[14px] text-muted">
            ยังไม่มีเลขอั้น — เพิ่มเลขที่ต้องการปิดรับ เช่น <b className="text-ink">456</b>
          </div>
        ) : (
          <ul className="space-y-2">
            {store.rules.map((r) => (
              <li
                key={r.id}
                className="card anim-row flex flex-wrap items-center gap-3 px-3.5 py-2.5"
              >
                <div
                  className={`ball ${
                    r.status === "closed" ? "ball-red text-white" : "ball-amber text-[#10201a]"
                  } tabnum grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full text-[18px] font-semibold`}
                >
                  {r.number}
                </div>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <Chip tone={r.status === "closed" ? "red" : "amber"}>
                    {r.status === "closed" ? "ปิดรับ" : "จ่ายครึ่ง"}
                  </Chip>
                  <span className="tabnum text-[13px] font-semibold text-cash">
                    {r.rate ? `เรท ${r.rate}` : "ครึ่งของเรทปกติ"}
                  </span>
                  {r.note && (
                    <span className="min-w-0 truncate text-[13px] text-muted">· {r.note}</span>
                  )}
                </div>
                <button
                  onClick={() => store.removeRule(r.id)}
                  aria-label={`ลบเลข ${r.number}`}
                  className="keycap ml-auto px-3 py-1 text-[12px] font-semibold hover:!border-lot/60 hover:!text-[#ff9aab]"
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
        <h3 className="mb-2.5 text-[12px] font-semibold uppercase tracking-[.18em] text-ink2">
          เรทจ่าย (บาท ต่อ 1 บาทที่ถูก)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {RATE_LABELS.map((r) => (
            <label key={r.key} className="card flex flex-col gap-1.5 p-3">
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
                className="well tabnum px-2.5 py-1.5 text-[20px] font-semibold text-gold outline-none focus:!border-gold"
              />
            </label>
          ))}
        </div>
      </div>

      {/* วงเงิน */}
      <div className="card mt-6 !border-gold/30 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[200px] flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[.16em] text-gold">
              วงเงินความเสี่ยงต่อเลข (Over limit)
            </div>
            <div className="mt-0.5 text-[13px] text-ink2">
              เลขไหนรวมกันแล้วเกินวงเงินนี้ จะถูกตัดยอดส่งเจ้ามือใหญ่
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <input
              value={store.threshold}
              onChange={(e) =>
                store.setThreshold(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))
              }
              inputMode="numeric"
              className="well tabnum w-[150px] px-3 py-2 text-right text-[22px] font-semibold text-cash outline-none focus:!border-gold"
            />
            <span className="text-[14px] text-muted">บาท</span>
          </div>
        </div>
      </div>
    </div>
  );
}
