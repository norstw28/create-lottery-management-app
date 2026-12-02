"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  betLabel,
  money,
  payout,
  summarize,
  thaiDate,
  thaiTime,
  type Entry,
} from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { Chip, SectionHead, useToast } from "./ui";

interface SlipData {
  entries: Entry[];
  title: string;
  no: string;
  threshold: number;
}

function drawSlip(canvas: HTMLCanvasElement, data: SlipData) {
  const W = 800;
  const H = 1100;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = "100%";
  canvas.style.height = "auto";
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  const ink = "#17140f";
  const red = "#c8102e";
  const paper = "#f3ede1";
  const cash = "#1f6b4a";

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  // เกรนกระดาษจาง ๆ
  ctx.fillStyle = "rgba(23,20,15,0.035)";
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
  }

  // กรอบ
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  // หัวโพย
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = "800 54px Kanit, sans-serif";
  ctx.fillText("โพยรับแทงหวย", W / 2, 108);
  ctx.font = "500 20px 'IBM Plex Sans Thai', sans-serif";
  ctx.fillStyle = "#4a443a";
  ctx.fillText(data.title, W / 2, 140);

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 164);
  ctx.lineTo(W - 60, 164);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 170);
  ctx.lineTo(W - 60, 170);
  ctx.stroke();

  // บรรทัดข้อมูล
  ctx.textAlign = "left";
  ctx.font = "500 21px 'IBM Plex Sans Thai', sans-serif";
  ctx.fillStyle = ink;
  ctx.fillText(`เลขที่บิล : ${data.no}`, 60, 208);
  ctx.textAlign = "right";
  ctx.fillText(`วันที่ ${thaiDate()}  เวลา ${thaiTime()}`, W - 60, 208);
  ctx.textAlign = "left";

  // หัวตาราง
  const cols = [60, 250, 430, 560, 740];
  const headY = 246;
  ctx.fillStyle = ink;
  ctx.fillRect(56, headY - 28, W - 112, 38);
  ctx.fillStyle = paper;
  ctx.font = "600 18px 'IBM Plex Sans Thai', sans-serif";
  ctx.fillText("เลข", cols[0] + 8, headY - 2);
  ctx.fillText("ชนิด", cols[1], headY - 2);
  ctx.fillText("ยอดรับ", cols[2] + 60, headY - 2);
  ctx.textAlign = "right";
  ctx.fillText("จ่ายถ้าถูก", cols[4] - 6, headY - 2);
  ctx.textAlign = "left";

  const rows = data.entries.slice(0, 18);
  let y = headY + 34;
  ctx.font = "500 22px 'IBM Plex Mono', monospace";
  rows.forEach((e, i) => {
    if (i % 2 === 1) {
      ctx.fillStyle = "rgba(23,20,15,0.05)";
      ctx.fillRect(56, y - 26, W - 112, 40);
    }
    ctx.fillStyle = e.status === "half" ? "#9a7b12" : ink;
    ctx.font = "600 26px 'IBM Plex Mono', monospace";
    ctx.fillText(e.number, cols[0] + 8, y);
    ctx.font = "500 18px 'IBM Plex Sans Thai', sans-serif";
    ctx.fillStyle = ink;
    ctx.fillText(betLabel(e), cols[1], y);
    ctx.font = "500 22px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(money(e.stake), cols[2] + 90, y);
    ctx.fillStyle = cash;
    ctx.fillText(money(payout(e)), cols[4] - 6, y);
    ctx.textAlign = "left";
    ctx.strokeStyle = "rgba(23,20,15,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, y + 12);
    ctx.lineTo(W - 56, y + 12);
    ctx.stroke();
    y += 40;
  });

  if (data.entries.length > rows.length) {
    ctx.fillStyle = "#8b8172";
    ctx.font = "500 18px 'IBM Plex Sans Thai', sans-serif";
    ctx.fillText(`… และอีก ${data.entries.length - rows.length} รายการ`, cols[0] + 8, y + 6);
    y += 34;
  }

  // สรุปยอด
  const sum = summarize(data.entries, data.threshold);
  const boxY = Math.min(y + 26, H - 250);
  ctx.fillStyle = ink;
  ctx.fillRect(56, boxY, W - 112, 128);
  ctx.fillStyle = paper;
  ctx.font = "500 20px 'IBM Plex Sans Thai', sans-serif";
  ctx.fillText("ยอดรับรวม", 76, boxY + 40);
  ctx.fillText("เงินจ่ายสูงสุด", 76, boxY + 84);
  ctx.textAlign = "right";
  ctx.font = "600 34px 'IBM Plex Mono', monospace";
  ctx.fillStyle = "#7ee0a8";
  ctx.fillText(`${money(sum.totalStake)} บาท`, W - 76, boxY + 44);
  ctx.fillStyle = "#ff8fa3";
  ctx.fillText(`${money(sum.totalPayout)} บาท`, W - 76, boxY + 88);
  ctx.textAlign = "left";

  // ตราประทับ
  const sx = W - 190;
  const sy = H - 176;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((-12 * Math.PI) / 180);
  ctx.strokeStyle = red;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = red;
  ctx.textAlign = "center";
  ctx.font = "800 34px Kanit, sans-serif";
  ctx.fillText("ยืนยัน", 0, -4);
  ctx.font = "700 26px Kanit, sans-serif";
  ctx.fillText("ยอดแล้ว", 0, 32);
  ctx.font = "500 15px 'IBM Plex Sans Thai', sans-serif";
  ctx.fillText(thaiDate(), 0, 58);
  ctx.restore();

  // ฟุตเตอร์ + ขอบปรุ
  ctx.fillStyle = "#8b8172";
  ctx.textAlign = "left";
  ctx.font = "500 16px 'IBM Plex Sans Thai', sans-serif";
  ctx.fillText("สลิปนี้จัดทำโดยโปรแกรมตัดหวย · ตรวจสอบยอดกับลูกค้าก่อนปิดบิล", 60, H - 78);
  ctx.fillStyle = ink;
  for (let x = 60; x < W - 60; x += 26) {
    ctx.beginPath();
    ctx.arc(x, H - 54, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function SlipMaker() {
  const store = useStore();
  const { show } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<string>("current");
  const [tick, setTick] = useState(0);

  const chosen = useMemo(() => {
    if (source === "current") return null;
    return store.bills.find((b) => b.id === source) ?? null;
  }, [source, store.bills]);

  const entries = chosen ? chosen.entries : store.entries;
  const title = chosen ? chosen.label : "ยอดประจำวันนี้ (รายการสด)";
  const no = chosen ? chosen.id.slice(-6).toUpperCase() : `LIVE-${new Date().getDate()}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const data: SlipData = { entries, title, no, threshold: store.threshold };
    drawSlip(canvas, data);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => drawSlip(canvas, data)).catch(() => {});
    }
  }, [entries, title, no, store.threshold, tick]);

  const toBlob = () =>
    new Promise<Blob | null>((resolve) => canvasRef.current?.toBlob(resolve, "image/png"));

  const download = async () => {
    const blob = await toBlob();
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `slip-${no}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
    show("บันทึกรูปสลิปแล้ว", "ok");
  };

  const share = async () => {
    const blob = await toBlob();
    if (!blob) return;
    const file = new File([blob], `slip-${no}.png`, { type: "image/png" });
    const nav = navigator as Navigator & {
      canShare?: (d: ShareData) => boolean;
      share?: (d: ShareData) => Promise<void>;
    };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: "สลิปยืนยันยอด" });
        return;
      } catch {
        /* ผู้ใช้ยกเลิก */
      }
    } else {
      show("อุปกรณ์นี้ไม่รองรับการแชร์รูป — กดดาวน์โหลดแทน", "warn");
    }
  };

  return (
    <div>
      <SectionHead no="๕" title="สลิปยืนยันยอด" sub="วาดรูปสลิปอัตโนมัติ แล้วแชร์กลับเข้าแชท" />

      <div className="card mb-4 p-3">
        <div className="flex items-center gap-2">
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          aria-label="เลือกรายการสำหรับสลิป"
          className="well h-[46px] min-w-0 flex-1 px-3.5 text-[14px] font-semibold text-ink"
        >
          <option value="current">รายการสด (ยังไม่บันทึก)</option>
          {store.bills.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
        <Chip tone={entries.length ? "green" : "mute"}>{entries.length}</Chip>
        </div>
        <div className="mt-2 grid grid-cols-[auto_1fr_1fr] gap-2">
          <button
            onClick={() => setTick((t) => t + 1)}
            className="keycap h-[46px] px-3.5 text-[13.5px] font-semibold"
          >
            วาดใหม่
          </button>
          <button
            onClick={download}
            disabled={!entries.length}
            className="keycap keycap-accent h-[46px] px-3 text-[13.5px] font-bold"
          >
            ดาวน์โหลด PNG
          </button>
          <button
            onClick={share}
            disabled={!entries.length}
            className="keycap keycap-primary h-[46px] px-3 text-[13.5px] font-bold"
          >
            แชร์รูปสลิป
          </button>
        </div>
      </div>

      {!entries.length ? (
        <div className="card px-5 py-12 text-center">
          <div className="display text-[20px] text-ink">ยังไม่มีรายการในบิลนี้</div>
          <p className="mx-auto mt-2 max-w-[420px] text-[14px] leading-relaxed text-muted">
            คีย์เลขหรือวางจากแชทก่อน แล้วสลิปจะถูกวาดให้อัตโนมัติ
          </p>
        </div>
      ) : (
        <div className="card mx-auto max-w-[520px] p-3">
          <div className="anim-stamp origin-center overflow-hidden rounded-xl shadow-[0_14px_30px_-14px_rgba(21,37,29,.35)]">
            <canvas ref={canvasRef} className="block w-full" />
          </div>
        </div>
      )}
    </div>
  );
}
