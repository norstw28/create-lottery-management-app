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

  const field = "well h-[46px] px-3 text-[16px] text-ink";

  return (
    <div>
      <SectionHead
        no="๓"
        title="เลขอั้น · เลขเต็ม"
        sub="คีย์เลขนี้เข้าระบบจะปฏิเสธหรือจ่ายครึ่งทันที"
      />

      <div className="card p-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
            <span className="text-[11px] font-semibold text-muted">เลข 1–3 หลัก</span>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="เช่น 456"
              className={`${field} tabnum text-[20px] font-semibold`}
            />
          </label>
          <label className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
            <span className="text-[11px] font-semibold text-muted">สถานะ</span>
            <div className="segmented grid h-[46px] grid-cols-2 gap-1">
              <button
                type="button"
                data-active={status === "closed"}
                onClick={() => setStatus("closed")}
              >
                ปิดรับ
              </button>
              <button
                type="button"
                data-active={status === "half"}
                onClick={() => setStatus("half")}
              >
                จ่ายครึ่ง
              </button>
            </div>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-muted">เรทเฉพาะ (ถ้ามี)</span>
            <input
              value={rate}
              onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
              inputMode="decimal"
              placeholder="เช่น 45"
              className={`${field} tabnum`}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-muted">หมายเหตุ</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 30))}
              placeholder="เลขดัง / ตามสื่อ"
              className={field}
            />
          </label>
          <button
            onClick={submit}
            className="keycap keycap-primary col-span-2 h-[48px] text-[15px] font-bold"
          >
            + เพิ่มเลขอั้น
          </button>
        </div>
        <p className="mt-2.5 text-[12px] leading-relaxed text-muted">
          เว้นเรทว่าง = จ่ายครึ่งของเรทปกติ · ระบุเรท = ใช้เรทนี้เป็นตัวสุดท้าย
        </p>
      </div>

      <div className="mb-3 mt-6 flex items-center gap-2">
        <h3 className="text-[15px] font-bold">เลขที่ประกาศแล้ว</h3>
        <Chip tone="mute">{store.rules.length} เลข</Chip>
      </div>
      {store.rules.length === 0 ? (
        <div className="card px-5 py-9 text-center text-[13.5px] leading-relaxed text-muted">
          ยังไม่มีเลขอั้น — เพิ่มเลขที่ต้องการปิดรับ<br />เช่น <b className="text-ink">456</b>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {store.rules.map((r) => (
            <li key={r.id} className="card anim-row flex items-center gap-3 p-3">
              <div
                className={`ball ${
                  r.status === "closed" ? "ball-red" : "ball-amber"
                } tabnum grid h-[48px] w-[48px] shrink-0 place-items-center rounded-2xl text-[19px] font-semibold ${
                  r.status === "closed" ? "text-white" : "text-[#30230d]"
                }`}
              >
                {r.number}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip tone={r.status === "closed" ? "red" : "amber"}>
                    {r.status === "closed" ? "ปิดรับ" : "จ่ายครึ่ง"}
                  </Chip>
                  <span className="tabnum text-[12.5px] font-semibold text-cash">
                    {r.rate ? `เรท ${r.rate}` : "ครึ่งของเรทปกติ"}
                  </span>
                </div>
                {r.note && <div className="mt-1 truncate text-[12px] text-muted">{r.note}</div>}
              </div>
              <button
                onClick={() => store.removeRule(r.id)}
                aria-label={`ลบเลข ${r.number}`}
                className="h-10 shrink-0 rounded-xl border border-[#e1e7e1] bg-white px-3.5 text-[12.5px] font-semibold text-ink2 active:border-lot active:text-lot"
              >
                ลบ
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mb-3 mt-7">
        <h3 className="text-[15px] font-bold">เรทจ่าย</h3>
        <p className="mt-0.5 text-[12px] text-muted">บาทต่อ 1 บาทที่ถูก · แตะตัวเลขเพื่อแก้ไข</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {RATE_LABELS.map((r) => (
          <label key={r.key} className="card flex flex-col gap-2 p-3.5">
            <span className="text-[12px] font-semibold text-ink2">
              {r.digits === 1 ? "วิ่ง" : `${r.digits} ตัว`}
              {r.digits > 1 && r.play === "tote" ? " โต๊ด" : ""}
              {r.digits > 1 ? ` ${r.pos === "top" ? "บน" : "ล่าง"}` : ` ${r.pos === "top" ? "บน" : "ล่าง"}`}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                value={store.rates[r.key] ?? ""}
                onChange={(e) => {
                  const v = Number(e.target.value.replace(/[^\d.]/g, ""));
                  store.setRate(r.key, Number.isFinite(v) ? v : 0);
                }}
                inputMode="decimal"
                aria-label={`เรท ${r.digits} ตัว ${r.pos}`}
                className="well tabnum h-[40px] w-full min-w-0 px-2.5 text-[19px] font-semibold text-[#9a6d1e]"
              />
            </div>
          </label>
        ))}
      </div>

      <div className="card mt-6 !border-[#e6d3a7] !bg-[#fdf9ef] p-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-[#7c5a17]">วงเงินความเสี่ยงต่อเลข</div>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#8a7448]">
              เลขไหนรวมแล้วเกินวงเงินนี้ จะถูกตัดยอดส่งเจ้ามือใหญ่
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <input
              value={store.threshold}
              onChange={(e) =>
                store.setThreshold(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))
              }
              inputMode="numeric"
              aria-label="วงเงินต่อเลข"
              className="well tabnum h-[46px] w-[112px] px-2.5 text-right text-[19px] font-semibold text-cash"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
