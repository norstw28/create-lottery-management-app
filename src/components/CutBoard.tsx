"use client";

import { useMemo, useState } from "react";
import { betLabel, buildRiskGroups, money, summarize, thaiDate } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { SectionHead, useToast } from "./ui";

export default function CutBoard() {
  const store = useStore();
  const { show } = useToast();
  const [label, setLabel] = useState("");

  const groups = useMemo(() => buildRiskGroups(store.entries), [store.entries]);
  const sum = useMemo(
    () => summarize(store.entries, store.threshold),
    [store.entries, store.threshold],
  );
  const over = groups.filter((g) => g.risk > store.threshold);
  const cutTotal = over.reduce((s, g) => s + (g.risk - store.threshold), 0);

  const asText = () => {
    const lines: string[] = [];
    lines.push(`สรุปตัดยอด วันที่ ${thaiDate()}`);
    lines.push(`ยอดรับรวม ${money(sum.totalStake)} บาท · จ่ายสูงสุด ${money(sum.totalPayout)} บาท`);
    lines.push(`เกินวงเงินเลขละ ${money(store.threshold)} บาท จำนวน ${over.length} เลข`);
    lines.push("");
    over.forEach((g, i) => {
      const types = [...new Set(g.entries.map((e) => betLabel(e)))].join(" / ");
      lines.push(
        `${i + 1}. ${g.number} (${g.digits} ตัว · ${types}) รับ ${money(g.stake)} → ความเสี่ยง ${money(
          g.risk,
        )} → ตัดส่ง ${money(g.risk - store.threshold)}`,
      );
    });
    lines.push("");
    lines.push(`รวมยอดตัดส่ง ${money(cutTotal)} บาท`);
    if (!over.length) lines.push("ไม่มีเลขเกินวงเงินในรอบนี้");
    return lines.join("\n");
  };

  const copyText = async () => {
    const txt = asText();
    try {
      await navigator.clipboard.writeText(txt);
      show("คัดลอกข้อความตัดส่งแล้ว — วางในแชทได้เลย", "ok");
    } catch {
      show("เบราว์เซอร์บล็อกคลิปบอร์ด", "warn");
    }
  };

  const downloadCsv = () => {
    const head = "เลข,ชนิด,ยอดรับ,เรทที่ได้,ความเสี่ยง,สถานะ\n";
    const body = groups
      .map((g) => {
        const types = [...new Set(g.entries.map((e) => betLabel(e)))].join(" / ");
        const rate = Math.round((g.risk / Math.max(1, g.stake)) * 100) / 100;
        const state = g.risk > store.threshold ? "เกินวงเงิน" : "ปกติ";
        return `${g.number},${types},${g.stake},${rate},${Math.round(g.risk)},${state}`;
      })
      .join("\n");
    const blob = new Blob(["\ufeff" + head + body], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cut-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    show("ดาวน์โหลด CSV แล้ว (เปิดด้วย Excel ได้)", "ok");
  };

  const save = async () => {
    const ok = await store.saveBill(label || `บิล ${thaiDate()}`);
    show(ok ? "บันทึกบิลแล้ว" : "ยังไม่มีรายการให้บันทึก", ok ? "ok" : "warn");
    if (ok) setLabel("");
  };

  return (
    <div>
      <SectionHead no="๔" title="ตัดยอด · ดูความเสี่ยง" sub="เลขเกินวงเงิน = ตัดส่งเจ้ามือใหญ่" />

      {/* การ์ดสรุป */}
      <div className="grid grid-cols-2 gap-px border-2 border-ink bg-ink sm:grid-cols-4">
        <div className="bg-paper p-3">
          <div className="text-[11px] uppercase tracking-[.14em] text-muted">เงินรับรวม</div>
          <div className="tabnum text-[26px] font-semibold leading-tight text-cash">
            {money(sum.totalStake)}
          </div>
          <div className="text-[11px] text-muted">บาท · {sum.count} รายการ</div>
        </div>
        <div className="bg-paper p-3">
          <div className="text-[11px] uppercase tracking-[.14em] text-muted">เงินจ่ายสูงสุด</div>
          <div className="tabnum text-[26px] font-semibold leading-tight text-lot">
            {money(sum.totalPayout)}
          </div>
          <div className="text-[11px] text-muted">บาท ถ้าเลขถูกทั้งหมด</div>
        </div>
        <div className="bg-paper p-3">
          <div className="text-[11px] uppercase tracking-[.14em] text-muted">ความเสี่ยงสูงสุด</div>
          <div className="tabnum text-[26px] font-semibold leading-tight">{money(sum.maxRisk)}</div>
          <div className="text-[11px] text-muted">บาท ต่อเลขเดียว</div>
        </div>
        <div className={`${over.length ? "bg-lot text-white" : "bg-paper"} p-3`}>
          <div className={`text-[11px] uppercase tracking-[.14em] ${over.length ? "text-white/80" : "text-muted"}`}>
            เกินวงเงิน
          </div>
          <div className="tabnum text-[26px] font-semibold leading-tight">{over.length}</div>
          <div className={`text-[11px] ${over.length ? "text-white/80" : "text-muted"}`}>
            ตัดส่ง {money(cutTotal)} บาท
          </div>
        </div>
      </div>

      {/* ปุ่มส่งออก */}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={copyText}
          disabled={!groups.length}
          className="bg-ink px-4 py-2.5 text-[15px] font-semibold text-paper transition enabled:hover:bg-lot disabled:opacity-40"
        >
          คัดลอกข้อความตัดส่ง
        </button>
        <button
          onClick={downloadCsv}
          disabled={!groups.length}
          className="border-2 border-ink px-4 py-2.5 text-[15px] font-semibold transition enabled:hover:bg-ink enabled:hover:text-paper disabled:opacity-40"
        >
          ดาวน์โหลด Excel (CSV)
        </button>
        <div className="ml-auto flex items-center gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value.slice(0, 40))}
            placeholder="ชื่อบิล เช่น ลูกค้าเจ๊มล"
            className="w-[190px] border border-ink bg-white/70 px-3 py-2 text-[14px] outline-none focus:border-lot"
          />
          <button
            onClick={save}
            disabled={!store.entries.length}
            className="bg-cash px-4 py-2.5 text-[15px] font-bold text-white transition enabled:hover:brightness-110 disabled:opacity-40"
          >
            บันทึกบิล
          </button>
        </div>
      </div>

      {/* ตารางความเสี่ยง */}
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[14px]">
          <thead>
            <tr className="border-b-2 border-ink text-left text-[11px] uppercase tracking-[.14em] text-ink2">
              <th className="py-2 pr-2">เลข</th>
              <th className="py-2 pr-2">ชนิด</th>
              <th className="py-2 pr-2 text-right">ยอดรับ</th>
              <th className="py-2 pr-2 text-right">ความเสี่ยง</th>
              <th className="py-2 text-right">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g, i) => {
              const isOver = g.risk > store.threshold;
              const half = g.entries.some((e) => e.status === "half");
              return (
                <tr
                  key={g.key}
                  className={`anim-row border-b border-dashed border-ink/25 ${
                    isOver ? "bg-lot/10" : i % 2 ? "bg-white/40" : ""
                  }`}
                  style={{ animationDelay: `${Math.min(i, 14) * 18}ms` }}
                >
                  <td className="tabnum py-2 pr-2 text-[24px] font-semibold">{g.number}</td>
                  <td className="py-2 pr-2 text-[13px] text-ink2">
                    {[...new Set(g.entries.map((e) => betLabel(e)))].join(" / ")}
                  </td>
                  <td className="tabnum py-2 pr-2 text-right font-semibold">{money(g.stake)}</td>
                  <td className="tabnum py-2 pr-2 text-right font-semibold">{money(g.risk)}</td>
                  <td className="py-2 text-right">
                    {isOver ? (
                      <span className="bg-lot px-2 py-1 text-[12px] font-bold text-white">
                        ตัด {money(g.risk - store.threshold)}
                      </span>
                    ) : half ? (
                      <span className="bg-[#e8b93c] px-2 py-1 text-[12px] font-bold text-ink">จ่ายครึ่ง</span>
                    ) : (
                      <span className="text-[12px] text-muted">ปกติ</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {!groups.length && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted">
                  ยังไม่มีรายการ — ไปคีย์ที่แท็บแรกหรือวางข้อความจากแชท
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* บิลที่บันทึกไว้ */}
      <div className="mt-8">
        <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
          บิลที่บันทึกไว้ ({store.bills.length})
        </h3>
        {store.bills.length === 0 ? (
          <div className="border border-dashed border-ink/40 px-4 py-5 text-center text-[14px] text-muted">
            ยังไม่มีบิลที่บันทึก — กด “บันทึกบิล” เพื่อเก็บไว้ดูย้อนหลัง
          </div>
        ) : (
          <ul className="border border-ink/30 bg-white/50">
            {store.bills.map((b) => (
              <li key={b.id} className="flex items-center gap-3 border-b border-dashed border-ink/20 px-3 py-2 last:border-b-0">
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{b.label}</span>
                <span className="tabnum text-[12px] text-muted">{b.day}</span>
                <span className="tabnum text-[15px] font-semibold text-cash">{money(b.totalStake)}</span>
                <button
                  onClick={() => store.deleteBill(b.id)}
                  className="border border-ink/40 px-2 py-1 text-[13px] font-bold transition hover:bg-lot hover:text-white"
                >
                  ลบ
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
