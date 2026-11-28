"use client";

import { useMemo, useState } from "react";
import { betLabel, buildRiskGroups, money, summarize, thaiDate } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { Chip, SectionHead, useToast } from "./ui";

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
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="card px-4 py-3">
          <div className="text-[10px] uppercase tracking-[.16em] text-muted">เงินรับรวม</div>
          <div className="tabnum text-[26px] font-semibold leading-tight text-cash">
            {money(sum.totalStake)}
          </div>
          <div className="text-[11px] text-muted">บาท · {sum.count} รายการ</div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[10px] uppercase tracking-[.16em] text-muted">เงินจ่ายสูงสุด</div>
          <div className="tabnum text-[26px] font-semibold leading-tight text-lot">
            {money(sum.totalPayout)}
          </div>
          <div className="text-[11px] text-muted">บาท ถ้าเลขถูกทั้งหมด</div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[10px] uppercase tracking-[.16em] text-muted">ความเสี่ยงสูงสุด</div>
          <div className="tabnum text-[26px] font-semibold leading-tight text-ink">
            {money(sum.maxRisk)}
          </div>
          <div className="text-[11px] text-muted">บาท ต่อเลขเดียว</div>
        </div>
        <div className={`card px-4 py-3 ${over.length ? "!border-lot/60 bg-lot/10" : ""}`}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] uppercase tracking-[.16em] text-muted">เกินวงเงิน</span>
            {over.length > 0 ? <Chip tone="red">ต้องตัดส่ง</Chip> : <Chip tone="green">ปกติ</Chip>}
          </div>
          <div
            className={`tabnum text-[26px] font-semibold leading-tight ${
              over.length ? "text-lot" : "text-cash"
            }`}
          >
            {over.length}
          </div>
          <div className="text-[11px] text-ink2">ตัดส่ง {money(cutTotal)} บาท</div>
        </div>
      </div>

      {/* ปุ่มส่งออก & บันทึกบิล */}
      <div className="card mt-3 flex flex-wrap items-center gap-2 p-3">
        <button
          onClick={copyText}
          disabled={!groups.length}
          className="keycap keycap-amber px-4 py-2.5 text-[14px] font-bold"
        >
          คัดลอกข้อความตัดส่ง
        </button>
        <button
          onClick={downloadCsv}
          disabled={!groups.length}
          className="keycap px-4 py-2.5 text-[14px] font-semibold"
        >
          ดาวน์โหลด Excel (CSV)
        </button>
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value.slice(0, 40))}
            placeholder="ชื่อบิล เช่น ลูกค้าเจ๊มล"
            className="well min-w-0 flex-1 px-3 py-2 text-[14px] text-ink outline-none focus:!border-gold sm:w-[200px] sm:flex-none"
          />
          <button
            onClick={save}
            disabled={!store.entries.length}
            className="keycap keycap-red shrink-0 px-4 py-2.5 text-[14px] font-bold"
          >
            บันทึกบิล
          </button>
        </div>
      </div>

      {/* ตารางความเสี่ยง */}
      <div className="card mt-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-ink/12 bg-paper/45 text-left text-[11px] uppercase tracking-[.14em] text-muted">
                <th className="px-4 py-2.5">เลข</th>
                <th className="px-2 py-2.5">ชนิด</th>
                <th className="px-2 py-2.5 text-right">ยอดรับ</th>
                <th className="px-2 py-2.5 text-right">ความเสี่ยง</th>
                <th className="px-4 py-2.5 text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => {
                const isOver = g.risk > store.threshold;
                const half = g.entries.some((e) => e.status === "half");
                return (
                  <tr
                    key={g.key}
                    className={`anim-row border-b border-ink/8 last:border-b-0 ${
                      isOver ? "bg-lot/10" : i % 2 ? "bg-white/[0.025]" : ""
                    }`}
                    style={{ animationDelay: `${Math.min(i, 14) * 18}ms` }}
                  >
                    <td className="tabnum px-4 py-2.5 text-[22px] font-semibold text-ink">
                      {g.number}
                    </td>
                    <td className="px-2 py-2.5 text-[13px] text-ink2">
                      {[...new Set(g.entries.map((e) => betLabel(e)))].join(" / ")}
                    </td>
                    <td className="tabnum px-2 py-2.5 text-right font-semibold text-cash">
                      {money(g.stake)}
                    </td>
                    <td className="tabnum px-2 py-2.5 text-right font-semibold text-ink">
                      {money(g.risk)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {isOver ? (
                        <Chip tone="red">ตัด {money(g.risk - store.threshold)}</Chip>
                      ) : half ? (
                        <Chip tone="amber">จ่ายครึ่ง</Chip>
                      ) : (
                        <Chip tone="green">ปกติ</Chip>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!groups.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[14px] text-muted">
                    ยังไม่มีรายการ — ไปคีย์ที่แท็บแรกหรือวางข้อความจากแชท
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* บิลที่บันทึกไว้ */}
      <div className="mt-7">
        <div className="mb-2.5 flex items-center gap-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[.18em] text-ink2">
            บิลที่บันทึกไว้
          </h3>
          <Chip tone="mute">{store.bills.length} บิล</Chip>
        </div>
        {store.bills.length === 0 ? (
          <div className="card px-5 py-8 text-center text-[14px] text-muted">
            ยังไม่มีบิลที่บันทึก — กด “บันทึกบิล” เพื่อเก็บไว้ดูย้อนหลัง
          </div>
        ) : (
          <ul className="space-y-2">
            {store.bills.map((b) => (
              <li key={b.id} className="card flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                  {b.label}
                </span>
                <Chip tone="mute">{b.day}</Chip>
                <span className="tabnum text-[16px] font-semibold text-cash">
                  {money(b.totalStake)}
                </span>
                <button
                  onClick={() => store.deleteBill(b.id)}
                  className="keycap px-3 py-1 text-[12px] font-semibold hover:!border-lot/60 hover:!text-[#ff9aab]"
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
