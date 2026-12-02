"use client";

import { useMemo, useState } from "react";
import { betLabel, buildRiskGroups, money, summarize, thaiDate, thaiTime } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { Chip, SectionHead, Sheet, StatCard, useToast } from "./ui";

export default function CutBoard() {
  const store = useStore();
  const { show } = useToast();
  const [label, setLabel] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => buildRiskGroups(store.entries), [store.entries]);
  const sum = useMemo(
    () => summarize(store.entries, store.threshold),
    [store.entries, store.threshold],
  );
  const over = groups.filter((g) => g.risk > store.threshold);
  const cutTotal = over.reduce((s, g) => s + (g.risk - store.threshold), 0);
  const billLabel = label.trim() || `บิล ${thaiDate()}`;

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
    try {
      await navigator.clipboard.writeText(asText());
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
    setSaving(true);
    const result = await store.saveBill(billLabel);
    setSaving(false);
    setConfirmOpen(false);
    if (result === "empty") {
      show("ยังไม่มีรายการให้บันทึก", "warn");
      return;
    }
    setLabel("");
    show(
      result === "server"
        ? "บันทึกบิลขึ้นเซิร์ฟเวอร์แล้ว"
        : "บันทึกบิลไว้ในเครื่องแล้ว — จะซิงก์เมื่อเน็ตกลับมา",
      result === "server" ? "ok" : "warn",
    );
  };

  return (
    <div>
      <SectionHead
        no="๔"
        title="ตัดยอด · ความเสี่ยง"
        sub="เลขเกินวงเงิน = ตัดส่งเจ้ามือใหญ่"
      />

      <div className="grid grid-cols-2 gap-2.5">
        <StatCard
          label="เงินรับรวม"
          value={money(sum.totalStake)}
          sub={`${sum.count} รายการ`}
          tone="green"
        />
        <StatCard
          label="จ่ายสูงสุด"
          value={money(sum.totalPayout)}
          sub="ถ้าถูกทั้งหมด"
          tone="red"
        />
        <StatCard label="ความเสี่ยงสูงสุด" value={money(sum.maxRisk)} sub="บาท ต่อเลขเดียว" />
        <div
          className={`card px-4 py-3.5 ${
            over.length ? "!border-[#efb6c3] !bg-[#fff7f8]" : "!border-[#b9dcc7] !bg-[#f2f9f4]"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted">เกินวงเงิน</span>
            {over.length > 0 ? <Chip tone="red">ต้องตัดส่ง</Chip> : <Chip tone="green">ปกติ</Chip>}
          </div>
          <div
            className={`tabnum mt-1 text-[24px] font-semibold leading-none ${
              over.length ? "text-lot" : "text-cash"
            }`}
          >
            {over.length} <span className="text-[13px] font-normal">เลข</span>
          </div>
          <div className="tabnum mt-1.5 text-[11px] text-muted">
            ตัดส่ง {money(cutTotal)} บาท
          </div>
        </div>
      </div>

      <div className="card mt-3 p-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={copyText}
            disabled={!groups.length}
            className="keycap keycap-accent h-[46px] text-[13.5px] font-bold"
          >
            คัดลอกข้อความตัดส่ง
          </button>
          <button
            onClick={downloadCsv}
            disabled={!groups.length}
            className="keycap h-[46px] text-[13.5px] font-semibold"
          >
            ดาวน์โหลด Excel
          </button>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value.slice(0, 40))}
            placeholder="ชื่อบิล เช่น ลูกค้าเจ๊มล"
            aria-label="ชื่อบิล"
            className="well h-[46px] min-w-0 flex-1 px-3.5 text-[14px] text-ink"
          />
          <button
            onClick={() => setConfirmOpen(true)}
            disabled={!store.entries.length}
            className="keycap keycap-primary h-[46px] shrink-0 px-5 text-[14px] font-bold"
          >
            บันทึกบิล
          </button>
        </div>
      </div>

      <div className="mb-3 mt-6 flex items-center gap-2">
        <h3 className="text-[15px] font-bold">ความเสี่ยงรายเลข</h3>
        <Chip tone="mute">{groups.length} เลข</Chip>
        <span className="ml-auto text-[11.5px] text-muted">เรียงจากเสี่ยงมากสุด</span>
      </div>

      {groups.length === 0 ? (
        <div className="card px-5 py-10 text-center text-[13.5px] leading-relaxed text-muted">
          ยังไม่มีรายการ — ไปคีย์ที่แท็บคีย์โพย
          <br />
          หรือวางข้อความจากแชท
        </div>
      ) : (
        <ul className="space-y-2.5">
          {groups.map((g, i) => {
            const isOver = g.risk > store.threshold;
            const half = g.entries.some((e) => e.status === "half");
            const types = [...new Set(g.entries.map((e) => betLabel(e)))].join(" / ");
            const share = store.threshold > 0 ? Math.min(100, (g.risk / store.threshold) * 100) : 0;
            return (
              <li
                key={g.key}
                className={`card anim-row p-3.5 ${isOver ? "!border-[#efb6c3] !bg-[#fff7f8]" : ""}`}
                style={{ animationDelay: `${Math.min(i, 12) * 18}ms` }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`ball ${
                      isOver ? "ball-red" : half ? "ball-amber" : ""
                    } tabnum grid h-[50px] w-[50px] shrink-0 place-items-center rounded-2xl text-[20px] font-semibold ${
                      isOver ? "text-white" : half ? "text-[#30230d]" : "text-white"
                    }`}
                  >
                    {g.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold text-ink">{types}</div>
                    <div className="tabnum mt-0.5 text-[11.5px] text-muted">
                      รับ {money(g.stake)} บาท · {g.entries.length} รายการ
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabnum text-[18px] font-semibold leading-none text-ink">
                      {money(g.risk)}
                    </div>
                    <div className="mt-1">
                      {isOver ? (
                        <Chip tone="red">ตัด {money(g.risk - store.threshold)}</Chip>
                      ) : half ? (
                        <Chip tone="amber">จ่ายครึ่ง</Chip>
                      ) : (
                        <Chip tone="green">ปกติ</Chip>
                      )}
                    </div>
                  </div>
                </div>
                <div className="progress-track mt-3">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.max(2, share)}%`,
                      background: isOver ? "#d92d4b" : share > 80 ? "#c18c30" : "#36a078",
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mb-3 mt-7 flex items-center gap-2">
        <h3 className="text-[15px] font-bold">บิลที่บันทึกไว้</h3>
        <Chip tone="mute">{store.bills.length} บิล</Chip>
      </div>
      {store.bills.length === 0 ? (
        <div className="card px-5 py-9 text-center text-[13.5px] leading-relaxed text-muted">
          ยังไม่มีบิลที่บันทึก — กด “บันทึกบิล”
          <br />
          เพื่อเก็บไว้ดูย้อนหลัง
        </div>
      ) : (
        <ul className="space-y-2.5">
          {store.bills.map((b) => (
            <li key={b.id} className="card flex items-center gap-3 p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e7efe8] text-[#147d5a]">
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M7 3h10v4H7zM5 7h14v14H5z" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-semibold text-ink">{b.label}</span>
                  {b.pending && <Chip tone="amber">รอซิงก์</Chip>}
                </div>
                <div className="tabnum mt-0.5 text-[11px] text-muted">{b.day}</div>
              </div>
              <span className="tabnum shrink-0 text-[16px] font-semibold text-cash">
                {money(b.totalStake)}
              </span>
              <button
                onClick={() => store.deleteBill(b.id)}
                aria-label={`ลบบิล ${b.label}`}
                className="h-10 shrink-0 rounded-xl border border-[#e1e7e1] bg-white px-3.5 text-[12.5px] font-semibold text-ink2 active:border-lot active:text-lot"
              >
                ลบ
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={confirmOpen}
        onClose={() => !saving && setConfirmOpen(false)}
        title="ตรวจสอบก่อนบันทึกบิล"
        subtitle="ตรวจสอบยอดให้ตรงกับลูกค้าก่อนบันทึก ระบบจะเก็บสแนปช็อตของรายการปัจจุบันไว้"
        footer={
          <div className="grid grid-cols-[1fr_1.4fr] gap-2">
            <button
              onClick={() => setConfirmOpen(false)}
              disabled={saving}
              className="keycap h-[50px] text-[14px] font-semibold"
            >
              กลับไปตรวจยอด
            </button>
            <button
              onClick={() => void save()}
              disabled={saving}
              className="keycap keycap-primary h-[50px] text-[15px] font-bold"
            >
              {saving ? "กำลังบันทึก…" : "ยืนยันบันทึกบิล"}
            </button>
          </div>
        }
      >
        <div className="space-y-3 pb-4">
          <div className="rounded-2xl border border-[#e6d3a7] bg-[#fdf9ef] px-4 py-3">
            <div className="text-[11px] font-semibold text-[#8a7448]">ชื่อบิล</div>
            <div className="mt-0.5 text-[17px] font-bold text-[#5c4718]">{billLabel}</div>
            <div className="tabnum mt-1 text-[11.5px] text-[#96793c]">
              {thaiDate()} · {thaiTime()} น.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="card p-3.5">
              <div className="text-[11px] text-muted">ยอดรับรวม</div>
              <div className="tabnum mt-1 text-[22px] font-semibold leading-none text-cash">
                {money(sum.totalStake)}
              </div>
              <div className="mt-1 text-[11px] text-muted">{sum.count} รายการ</div>
            </div>
            <div className="card p-3.5">
              <div className="text-[11px] text-muted">จ่ายสูงสุด</div>
              <div className="tabnum mt-1 text-[22px] font-semibold leading-none text-lot">
                {money(sum.totalPayout)}
              </div>
              <div className="mt-1 text-[11px] text-muted">ถ้าถูกทั้งหมด</div>
            </div>
            <div className="card p-3.5">
              <div className="text-[11px] text-muted">เลขที่รับ</div>
              <div className="tabnum mt-1 text-[22px] font-semibold leading-none">
                {groups.length}
              </div>
              <div className="mt-1 text-[11px] text-muted">เลขที่ไม่ซ้ำกัน</div>
            </div>
            <div className={`card p-3.5 ${over.length ? "!border-[#efb6c3] !bg-[#fff7f8]" : ""}`}>
              <div className="text-[11px] text-muted">เกินวงเงิน</div>
              <div
                className={`tabnum mt-1 text-[22px] font-semibold leading-none ${
                  over.length ? "text-lot" : "text-cash"
                }`}
              >
                {over.length} <span className="text-[12px] font-normal">เลข</span>
              </div>
              <div className="tabnum mt-1 text-[11px] text-muted">
                ตัดส่ง {money(cutTotal)} บาท
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e3e9e2] bg-[#f4f7f3] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-ink2">เลขยอดรับสูงสุดในบิล</span>
              <span className="text-[11px] text-muted">เรียงตามยอดรับ</span>
            </div>
            <ul className="space-y-1.5">
              {[...store.entries]
                .sort((a, b) => b.stake - a.stake)
                .slice(0, 3)
                .map((e) => (
                  <li key={e.id} className="flex items-center gap-2 text-[13px]">
                    <span className="tabnum w-10 font-semibold">{e.number}</span>
                    <span className="min-w-0 flex-1 truncate text-muted">{betLabel(e)}</span>
                    <span className="tabnum font-semibold text-cash">
                      {money(e.stake)} บาท
                    </span>
                  </li>
                ))}
            </ul>
          </div>

          {over.length > 0 && (
            <p className="rounded-2xl border border-[#f0c2cd] bg-[#fdeef1] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#9d2940]">
              มี {over.length} เลขเกินวงเงินรวม {money(cutTotal)} บาท —
              อย่าลืมคัดลอกข้อความตัดส่งให้เจ้ามือใหญ่ด้วย
            </p>
          )}
        </div>
      </Sheet>
    </div>
  );
}
