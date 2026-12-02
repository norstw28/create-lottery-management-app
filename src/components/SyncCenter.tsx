"use client";

import { useEffect, useRef, useState } from "react";
import { buildBackup, parseBackup } from "@/lib/backup";
import { money, thaiDate, thaiTime } from "@/lib/lotto";
import { useStore } from "@/lib/store";
import { Chip, Sheet, useToast } from "./ui";

const SYNC_LABEL = {
  idle: "พร้อมใช้งาน",
  saving: "กำลังซิงก์…",
  saved: "ซิงก์แล้ว",
  offline: "ออฟไลน์ · เก็บในเครื่อง",
} as const;

function useInstallPrompt() {
  const [prompt, setPrompt] = useState<Event | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const isStandalone = () =>
    typeof window !== "undefined" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  return { prompt, installed, isStandalone };
}

export default function SyncCenter({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const store = useStore();
  const { show } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pendingFile, setPendingFile] = useState<ReturnType<typeof parseBackup> | null>(null);
  const { prompt, installed, isStandalone } = useInstallPrompt();

  const lastSync = store.lastSyncAt
    ? `${thaiDate(new Date(store.lastSyncAt))} ${thaiTime(new Date(store.lastSyncAt))}`
    : "ยังไม่เคยซิงก์";

  const download = (name: string, content: string) => {
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const exportBackup = () => {
    const data = buildBackup(
      {
        entries: store.entries,
        rules: store.rules,
        rates: store.rates,
        threshold: store.threshold,
        updatedAt: store.updatedAt,
      },
      store.bills,
    );
    download(
      `lotto-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(data, null, 2),
    );
    show("ส่งออกไฟล์สำรองแล้ว — เก็บไว้ในเครื่องหรือ Cloud Drive", "ok");
  };

  const onPickFile = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = parseBackup(JSON.parse(await file.text()));
      if (!parsed.ok) {
        show(parsed.error, "err");
        return;
      }
      setPendingFile(parsed);
    } catch {
      show("อ่านไฟล์ไม่สำเร็จ — ต้องเป็นไฟล์ .json ที่ส่งออกจากแอปนี้", "err");
    }
  };

  const applyImport = (mode: "merge" | "replace") => {
    if (!pendingFile || !pendingFile.ok) return;
    const result = store.importBackup(pendingFile.data, mode);
    setPendingFile(null);
    show(
      `นำเข้าแล้ว · โพย ${result.entries} · เลขอั้น ${result.rules} · บิล ${result.bills}` +
        (pendingFile.skipped ? ` · ข้ามข้อมูลเสีย ${pendingFile.skipped} รายการ` : ""),
      "ok",
    );
  };

  const install = async () => {
    const p = prompt as (Event & { prompt?: () => Promise<void> }) | null;
    if (p?.prompt) {
      await p.prompt();
      return;
    }
    show("เปิดเมนูเบราว์เซอร์แล้วเลือก ‘เพิ่มไปยังหน้าจอหลัก’ ได้เลย", "info");
  };

  const pendingBills = store.bills.filter((b) => b.pending).length;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="ซิงก์ & สำรองข้อมูล"
      subtitle="ข้อมูลถูกเก็บในเครื่องก่อนเสมอ เปิดใช้เน็ตเมื่อพร้อมแล้วระบบจะส่งขึ้นเซิร์ฟเวอร์ให้"
      footer={
        <button
          onClick={async () => {
            setBusy(true);
            const result = await store.syncNow();
            setBusy(false);
            show(
              result === "ok"
                ? "ซิงก์ข้อมูลแล้ว"
                : result === "offline"
                  ? "ยังเชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ระบบจะลองใหม่ให้อัตโนมัติ"
                  : "มีข้อมูลเปลี่ยนแปลงระหว่างซิงก์ — ระบบกำลังส่งต่อให้",
              result === "ok" ? "ok" : "warn",
            );
          }}
          disabled={busy}
          className="keycap keycap-primary h-[50px] w-full text-[15px] font-bold"
        >
          {busy ? "กำลังซิงก์…" : "ซิงก์ตอนนี้"}
        </button>
      }
    >
      <div className="space-y-4 pb-4">
        <div className="card p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[12px] font-semibold text-muted">สถานะการเชื่อมต่อ</div>
              <div className="mt-1 text-[16px] font-bold">
                {SYNC_LABEL[store.sync]}
              </div>
            </div>
            <Chip
              tone={
                store.sync === "saved"
                  ? "green"
                  : store.sync === "offline"
                    ? "mute"
                    : "amber"
              }
            >
              {store.pendingCount ? `ค้างส่ง ${store.pendingCount}` : "ไม่มีค้างส่ง"}
            </Chip>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-xl bg-[#f3f6f2] px-3 py-2.5">
              <div className="text-muted">ซิงก์ล่าสุด</div>
              <div className="tabnum mt-0.5 font-semibold text-ink2">{lastSync}</div>
            </div>
            <div className="rounded-xl bg-[#f3f6f2] px-3 py-2.5">
              <div className="text-muted">ข้อมูลในเครื่อง</div>
              <div className="tabnum mt-0.5 font-semibold text-ink2">
                {store.entries.length} โพย · {store.rules.length} เลขอั้น
              </div>
            </div>
          </div>
          {pendingBills > 0 && (
            <p className="mt-2.5 text-[12px] leading-relaxed text-[#856019]">
              มีบิล {pendingBills} รายการที่รอส่งขึ้นเซิร์ฟเวอร์ จะลองส่งซ้ำอัตโนมัติทุก 15 วินาที
            </p>
          )}
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e7efe8] text-[#147d5a]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 20h14" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-bold">
                {isStandalone() || installed ? "ติดตั้งเป็นแอปแล้ว" : "ติดตั้งลงหน้าจอหลัก"}
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                เปิดเต็มจอ ใช้งานออฟไลน์ และไม่ต้องพิมพ์ URL ทุกครั้ง
              </p>
            </div>
          </div>
          {!isStandalone() && !installed && (
            <button
              onClick={install}
              className="keycap keycap-accent mt-3 h-[44px] w-full text-[13.5px] font-bold"
            >
              {prompt ? "ติดตั้งแอปเลย" : "ดูวิธีติดตั้ง"}
            </button>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#f3f6f2] px-3 py-2.5 text-[11.5px] leading-relaxed text-ink2">
              <b className="block text-ink">Android / Chrome</b>
              กด ⋮ → เพิ่มไปยังหน้าจอหลัก
            </div>
            <div className="rounded-xl bg-[#f3f6f2] px-3 py-2.5 text-[11.5px] leading-relaxed text-ink2">
              <b className="block text-ink">iPhone / Safari</b>
              กดแชร์ → เพิ่มไปที่หน้าจอโฮม
            </div>
          </div>
        </div>

        <div className="card p-4">
          <div className="text-[15px] font-bold">สำรองและกู้คืนข้อมูล</div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            ไฟล์ JSON มีทั้งโพย เลขอั้น เรทราคา บิลที่บันทึก และวงเงิน เก็บไว้ในเครื่องหรือ
            Google Drive เพื่อย้ายเครื่องหรือกู้คืนเมื่อข้อมูลหาย
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={exportBackup} className="keycap keycap-accent h-[46px] text-[13.5px] font-bold">
              ส่งออกไฟล์ JSON
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="keycap h-[46px] text-[13.5px] font-semibold"
            >
              นำเข้าไฟล์สำรอง
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void onPickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-muted">
            <span>บิลที่บันทึก {store.bills.length} รายการ</span>
            <span className="tabnum">
              ยอดรวม {money(store.bills.reduce((s, b) => s + b.totalStake, 0))} บาท
            </span>
          </div>
        </div>
      </div>

      {pendingFile?.ok && (
        <div
          className="anim-fade fixed inset-0 z-[130] grid place-items-end bg-[#10251b]/50 px-4 pb-[calc(18px+env(safe-area-inset-bottom))]"
          role="presentation"
          onClick={() => setPendingFile(null)}
        >
          <div
            className="anim-sheet w-full max-w-lg rounded-[24px] bg-[#fafcf9] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="ยืนยันนำเข้าไฟล์"
          >
            <h4 className="display text-[19px]">พบข้อมูลในไฟล์สำรอง</h4>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              ส่งออกเมื่อ {thaiDate(new Date(pendingFile.data.exportedAt))}{" "}
              {thaiTime(new Date(pendingFile.data.exportedAt))} · โพย{" "}
              {pendingFile.data.state.entries.length} รายการ · เลขอั้น{" "}
              {pendingFile.data.state.rules.length} · บิล {pendingFile.data.bills.length}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => applyImport("merge")}
                className="keycap keycap-primary h-[50px] text-[14px] font-bold"
              >
                รวมกับข้อมูลปัจจุบัน
              </button>
              <button
                onClick={() => applyImport("replace")}
                className="keycap h-[50px] border-[#efb6c3] text-[14px] font-semibold text-lot"
              >
                แทนที่ทั้งหมด
              </button>
            </div>
            <button
              onClick={() => setPendingFile(null)}
              className="mt-2 h-[44px] w-full text-[13px] font-semibold text-muted"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
