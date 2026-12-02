import {
  DEFAULT_RATES,
  uid,
  type AppState,
  type BillRow,
  type Entry,
  type Rule,
} from "./lotto";

export const BACKUP_KIND = "cutlotto-backup";
export const BACKUP_VERSION = 1;

export interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: number;
  exportedAt: string;
  state: AppState;
  bills: BillRow[];
}

export function buildBackup(state: AppState, bills: BillRow[]): BackupFile {
  return {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    state: {
      entries: state.entries,
      rules: state.rules,
      rates: state.rates,
      threshold: state.threshold,
      updatedAt: state.updatedAt,
    },
    bills: bills
      .filter((b) => !b.deletedAt)
      .map((b) => ({
        id: b.id,
        label: b.label,
        day: b.day,
        totalStake: b.totalStake,
        maxRisk: b.maxRisk,
        entries: b.entries,
        createdAt: b.createdAt,
      })),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const num = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;

function readEntry(v: unknown): Entry | null {
  if (!isObj(v)) return null;
  const number = typeof v.number === "string" ? v.number : "";
  if (!/^\d{1,3}$/.test(number)) return null;
  const digits = v.digits === 1 || v.digits === 2 || v.digits === 3 ? v.digits : number.length;
  if (digits !== number.length) return null;
  const play = v.play === "tote" ? "tote" : "straight";
  const pos = v.pos === "bottom" ? "bottom" : "top";
  const status =
    v.status === "half" || v.status === "closed" ? v.status : ("normal" as const);
  return {
    id: typeof v.id === "string" && v.id ? v.id : uid(),
    number,
    digits: digits as 1 | 2 | 3,
    play,
    pos,
    stake: num(v.stake),
    rate: num(v.rate),
    status,
    source: v.source === "chat" ? "chat" : "manual",
    at: typeof v.at === "number" && Number.isFinite(v.at) ? v.at : Date.now(),
  };
}

function readRule(v: unknown): Rule | null {
  if (!isObj(v)) return null;
  const number = typeof v.number === "string" ? v.number : "";
  if (!/^\d{1,3}$/.test(number)) return null;
  return {
    id: typeof v.id === "string" && v.id ? v.id : uid(),
    number,
    status: v.status === "half" ? "half" : "closed",
    rate:
      typeof v.rate === "number" && Number.isFinite(v.rate) && v.rate >= 0
        ? v.rate
        : null,
    note: typeof v.note === "string" ? v.note.slice(0, 60) : "",
  };
}

function readBill(v: unknown): BillRow | null {
  if (!isObj(v)) return null;
  const entries = Array.isArray(v.entries)
    ? v.entries.map(readEntry).filter((e): e is Entry => e !== null)
    : [];
  if (typeof v.id !== "string" || !v.id) return null;
  return {
    id: v.id,
    label: typeof v.label === "string" && v.label ? v.label.slice(0, 80) : "บิลนำเข้า",
    day: typeof v.day === "string" ? v.day.slice(0, 20) : "",
    totalStake: num(v.totalStake),
    maxRisk: num(v.maxRisk),
    entries,
    createdAt:
      typeof v.createdAt === "string" ? v.createdAt : new Date().toISOString(),
  };
}

/** ตรวจและแปลงไฟล์สำรองให้อยู่ในรูปแบบที่ปลอดภัยก่อนนำเข้า */
export function parseBackup(
  input: unknown,
): { ok: true; data: BackupFile; skipped: number } | { ok: false; error: string } {
  if (!isObj(input)) return { ok: false, error: "ไฟล์ไม่ใช่รูปแบบ JSON ที่อ่านได้" };
  if (input.kind !== BACKUP_KIND) {
    return { ok: false, error: "ไม่ใช่ไฟล์สำรองของ Lotto Mobile" };
  }
  const rawState = isObj(input.state) ? input.state : null;
  if (!rawState) return { ok: false, error: "ไฟล์นี้ไม่มีข้อมูลโพยหรือการตั้งค่า" };

  const rawEntries = Array.isArray(rawState.entries) ? rawState.entries : [];
  const rawRules = Array.isArray(rawState.rules) ? rawState.rules : [];
  const entries = rawEntries.map(readEntry).filter((e): e is Entry => e !== null);
  const rules = rawRules.map(readRule).filter((r): r is Rule => r !== null);
  const skipped = rawEntries.length - entries.length + (rawRules.length - rules.length);

  const rates: Record<string, number> = { ...DEFAULT_RATES };
  if (isObj(rawState.rates)) {
    for (const [k, v] of Object.entries(rawState.rates)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) rates[k] = v;
    }
  }

  const billsRaw = Array.isArray(input.bills) ? input.bills : [];
  const bills = billsRaw.map(readBill).filter((b): b is BillRow => b !== null);

  return {
    ok: true,
    skipped,
    data: {
      kind: BACKUP_KIND,
      version: BACKUP_VERSION,
      exportedAt:
        typeof input.exportedAt === "string" ? input.exportedAt : new Date().toISOString(),
      state: {
        entries,
        rules,
        rates,
        threshold: num(rawState.threshold, 50000),
        updatedAt:
          typeof rawState.updatedAt === "number" && Number.isFinite(rawState.updatedAt)
            ? rawState.updatedAt
            : 0,
      },
      bills,
    },
  };
}
