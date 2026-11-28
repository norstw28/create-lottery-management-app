"use client";

import { useMemo, useState } from "react";
import { parseChat, toEntries } from "@/lib/parse";
import { betLabel, findRule } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { SectionHead, useToast } from "./ui";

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
      <SectionHead no="๒" title="ดูดข้อความจากแชท" sub="วางจาก LINE / Messenger แล้วระบบแยกเลขกับราคาให้" />

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          onClick={readClipboard}
          className="bg-ink px-4 py-2.5 text-[15px] font-semibold text-paper transition hover:bg-lot"
        >
          วางจากคลิปบอร์ด
        </button>
        <button
          onClick={() => setText(SAMPLE)}
          className="border border-ink px-4 py-2.5 text-[15px] font-semibold transition hover:bg-ink hover:text-paper"
        >
          ลองด้วยข้อความตัวอย่าง
        </button>
        {text && (
          <button
            onClick={() => setText("")}
            className="px-3 py-2.5 text-[15px] font-semibold text-muted underline decoration-dotted"
          >
            ล้าง
          </button>
        )}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"วางข้อความลูกค้าที่นี่ เช่น\n2 ตัว ล่าง 89 200\n3 ตัว บน 456 = 500"}
        className="min-h-[168px] w-full resize-y border-2 border-ink bg-white/70 p-3 text-[16px] leading-relaxed outline-none placeholder:text-muted focus:border-lot"
      />

      {!result && (
        <p className="mt-3 text-[13px] text-muted">
          รองรับ: <b className="text-ink2">2 ตัว / 3 ตัว / เต็ง / โต๊ด / บน / ล่าง / วิ่ง / รูดหน้า-หลัง</b>,
          ราคาหลัง <code className="tabnum">=</code> หรือต่อท้ายด้วย “บาท”, เลขไทย ๐–๙, คอมมา 1,000,
          และหลายรายการคั่นด้วย <code>/</code>
        </p>
      )}

      {result && (
        <div className="mt-5 border-t-2 border-ink pt-3">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
            <span className="font-semibold">
              อ่านได้ <b className="tabnum text-lot text-[17px]">{checked.length}</b> รายการ
            </span>
            <span className="text-muted">ข้าม {result.skipped.length} บรรทัดที่ไม่พบราคา</span>
            <span className="ml-auto tabnum font-semibold text-cash">รวมยอดรับ {total.toLocaleString("en-US")} บาท</span>
          </div>

          <div className="max-h-[46vh] overflow-y-auto border border-ink/25 bg-white/50">
            {checked.map((c, i) => (
              <div
                key={`${c.bet.number}-${c.bet.pos}-${c.bet.play}-${i}`}
                className={`anim-row flex items-center gap-3 border-b border-dashed border-ink/20 px-3 py-2 ${
                  c.closed ? "bg-lot/10" : i % 2 ? "bg-paper2/50" : ""
                }`}
                style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}
              >
                <span
                  className={`tabnum w-[62px] shrink-0 text-[24px] font-semibold leading-none ${
                    c.closed ? "text-lot line-through" : "text-ink"
                  }`}
                >
                  {c.bet.number}
                </span>
                <span className="min-w-0 flex-1 text-[13px] text-ink2">
                  {betLabel(c.bet)}
                  {c.rule && (
                    <b className={`ml-2 ${c.closed ? "text-lot" : "text-[#9a7b12]"}`}>
                      {c.closed ? "ปิดรับ" : c.rule.rate ? `เรท ${c.rule.rate}` : "จ่ายครึ่ง"}
                    </b>
                  )}
                </span>
                <span className="tabnum shrink-0 text-[16px] font-semibold">
                  {c.bet.stake.toLocaleString("en-US")}
                </span>
                <span className="shrink-0 text-[11px] text-muted">บาท</span>
              </div>
            ))}
            {checked.length === 0 && (
              <div className="px-3 py-6 text-center text-[14px] text-muted">
                ยังไม่พบเลขในข้อความ — ตรวจว่ามีตัวเลขและราคาคู่กัน
              </div>
            )}
          </div>

          {rejected.length > 0 && (
            <p className="mt-2 border-l-4 border-lot bg-lot/10 px-3 py-2 text-[13px]">
              <b className="text-lot">ระบบปฏิเสธ {rejected.length} รายการ</b> ที่เป็นเลขอั้น/ปิดรับ (
              {rejected.map((r) => r.bet.number).join(", ")}) จะไม่ถูกเพิ่มลงบิล
            </p>
          )}
          {result.skipped.length > 0 && (
            <p className="mt-2 text-[12px] text-muted">
              บรรทัดที่ข้าม: {result.skipped.map((s) => `“${s}”`).join(" · ")}
            </p>
          )}

          <button
            onClick={commit}
            disabled={!accepted.length}
            className="mt-4 w-full bg-lot px-4 py-3.5 text-[17px] font-bold text-white transition enabled:hover:bg-lotdark disabled:cursor-not-allowed disabled:bg-muted"
          >
            เพิ่ม {accepted.length} รายการเข้าบิล (รวม {total.toLocaleString("en-US")} บาท)
          </button>
        </div>
      )}
    </div>
  );
}
