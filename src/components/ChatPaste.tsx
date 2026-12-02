"use client";

import { useMemo, useState } from "react";
import { parseChat, toEntries } from "@/lib/parse";
import { betLabel, findRule } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { Chip, SectionHead, useToast } from "./ui";

const SAMPLE = `ลูกค้าสั่งค่ะพี่
3 ตัว บน 456 = 500
3 ตัว โต๊ด 645 500
2 ตัว ล่าง 89 200
2 ตัว บน 12 1,000
เต็ง 77 500
วิ่ง 4 100
รูดหน้า 5 100
เลข 456 เพิ่มอีก 300`;

export default function ChatPaste() {
  const store = useStore();
  const { show } = useToast();
  const [text, setText] = useState("");

  const result = useMemo(() => (text.trim() ? parseChat(text) : null), [text]);

  const checked = useMemo(() => {
    if (!result) return [];
    return result.bets.map((b) => {
      const rule = findRule(store.rules, b.number);
      const closed = rule?.status === "closed";
      return { bet: b, rule, closed };
    });
  }, [result, store.rules]);

  const accepted = checked.filter((c) => !c.closed);
  const rejected = checked.filter((c) => c.closed);
  const total = accepted.reduce((s, c) => s + c.bet.stake, 0);

  const readClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t && t.trim()) {
        setText(t);
        show("ดึงข้อความจากคลิปบอร์ดแล้ว", "ok");
      } else {
        show("คลิปบอร์ดว่าง — กดค้างในช่องแล้ววางเองได้เลย", "warn");
      }
    } catch {
      show("เบราว์เซอร์ไม่อนุญาตให้อ่านคลิปบอร์ด — กดค้างในช่องแล้ววาง", "warn");
    }
  };

  const commit = () => {
    if (!accepted.length) return;
    const entries = toEntries(
      accepted.map((c) => c.bet),
      store.rules,
      store.rates,
    );
    store.addEntries(entries);
    show(`เพิ่ม ${entries.length} รายการเข้าบิลแล้ว`, "ok");
    setText("");
  };

  return (
    <div>
      <SectionHead no="๒" title="ดูดข้อความจากแชท" sub="วางข้อความจาก LINE แล้วให้ระบบแยกเลขกับราคาให้" />

      <div className="card p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            onClick={readClipboard}
            className="keycap keycap-accent min-h-[44px] px-4 py-2.5 text-[14px] font-bold"
          >
            วางจากคลิปบอร์ด
          </button>
          <button
            onClick={() => setText(SAMPLE)}
            className="keycap min-h-[44px] px-4 py-2.5 text-[14px] font-semibold"
          >
            ลองด้วยข้อความตัวอย่าง
          </button>
          {text && (
            <button
              onClick={() => setText("")}
              className="keycap ml-auto min-h-[44px] px-3.5 py-2.5 text-[14px] font-semibold text-ink2"
            >
              ล้างข้อความ
            </button>
          )}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"วางข้อความลูกค้าที่นี่ เช่น\n2 ตัว ล่าง 89 200\n3 ตัว บน 456 = 500"}
          className="well min-h-[172px] w-full resize-y px-3.5 py-3 text-[16px] leading-relaxed text-ink"
        />

        {!result && (
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            รองรับ: <b className="text-ink2">2 ตัว / 3 ตัว / เต็ง / โต๊ด / บน / ล่าง / วิ่ง / รูดหน้า-หลัง</b>,
            ราคาหลัง <code className="tabnum rounded bg-[#eef2ed] px-1.5 py-0.5 text-ink">=</code> หรือต่อท้ายด้วย
            “บาท”, เลขไทย ๐–๙, คอมมา 1,000, และหลายรายการคั่นด้วย{" "}
            <code className="tabnum rounded bg-[#eef2ed] px-1.5 py-0.5 text-ink">/</code>
          </p>
        )}
      </div>

      {result && (
        <div className="mt-5">
          <div className="gold-line mb-4" />
          <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[13px]">
            <Chip tone={checked.length > 0 ? "green" : "mute"}>อ่านได้ {checked.length} รายการ</Chip>
            {result.skipped.length > 0 && (
              <Chip tone="mute">ข้าม {result.skipped.length} บรรทัดที่ไม่พบราคา</Chip>
            )}
            <span className="ml-auto tabnum text-[14px] font-semibold text-cash">
              รวมยอดรับ {total.toLocaleString("en-US")} บาท
            </span>
          </div>

          <div className="card max-h-[46vh] divide-y divide-[#edf0ec] overflow-hidden overflow-y-auto">
            {checked.map((c, i) => (
              <div
                key={`${c.bet.number}-${c.bet.pos}-${c.bet.play}-${i}`}
                className={`anim-row flex items-center gap-3 px-3.5 py-3 ${
                  c.closed ? "bg-[#fdeef1]" : i % 2 ? "bg-[#f8faf7]" : ""
                }`}
                style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}
              >
                <span
                  className={`tabnum w-[56px] shrink-0 text-[23px] font-semibold leading-none ${
                    c.closed ? "text-lot line-through" : "text-ink"
                  }`}
                >
                  {c.bet.number}
                </span>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-[13px] text-ink2">
                  <span>{betLabel(c.bet)}</span>
                  {c.rule && (
                    <Chip tone={c.closed ? "red" : "amber"}>
                      {c.closed ? "ปิดรับ" : c.rule.rate ? `เรท ${c.rule.rate}` : "จ่ายครึ่ง"}
                    </Chip>
                  )}
                </div>
                <span
                  className={`tabnum shrink-0 text-[16px] font-semibold ${
                    c.closed ? "text-muted line-through" : "text-cash"
                  }`}
                >
                  {c.bet.stake.toLocaleString("en-US")}
                </span>
                <span className="shrink-0 text-[11px] text-muted">บาท</span>
              </div>
            ))}
            {checked.length === 0 && (
              <div className="px-4 py-8 text-center text-[14px] text-muted">
                ยังไม่พบเลขในข้อความ — ตรวจว่ามีตัวเลขและราคาคู่กัน
              </div>
            )}
          </div>

          {rejected.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#f0c2cd] bg-[#fdeef1] px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
              <b className="text-[#b41f3a]">ระบบปฏิเสธ {rejected.length} รายการ</b> ที่เป็นเลขอั้น/ปิดรับ (
              {rejected.map((r) => r.bet.number).join(", ")}) จะไม่ถูกเพิ่มลงบิล
            </div>
          )}
          {result.skipped.length > 0 && (
            <p className="mt-2 text-[12px] text-muted">
              บรรทัดที่ข้าม: {result.skipped.map((s) => `“${s}”`).join(" · ")}
            </p>
          )}

          <button
            onClick={commit}
            disabled={!accepted.length}
            className="keycap keycap-primary mt-4 min-h-[54px] w-full py-3.5 text-[16px] font-bold"
          >
            เพิ่ม {accepted.length} รายการเข้าบิล (รวม {total.toLocaleString("en-US")} บาท)
          </button>
        </div>
      )}
    </div>
  );
}
