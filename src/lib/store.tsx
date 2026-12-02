"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_RATES,
  STORAGE_KEY,
  baseRate,
  summarize,
  todayKey,
  uid,
  type AppState,
  type BillRow,
  type Entry,
  type Rule,
} from "./lotto";
import type { BackupFile } from "./backup";

const SYNC_META_KEY = "cutlotto.sync.v1";
const PENDING_BILLS_KEY = "cutlotto.pending-bills.v1";
const BILL_CACHE_KEY = "cutlotto.bills-cache.v1";
const BILL_TOMBSTONE_KEY = "cutlotto.bill-tombstones.v1";

interface SyncMeta {
  dirty: boolean;
  updatedAt: number;
  lastSyncAt: number | null;
}

interface Store extends AppState {
  addEntries: (e: Entry[]) => void;
  updateEntry: (id: string, patch: Partial<Entry>) => void;
  restoreEntries: (entries: Entry[]) => void;
  removeEntry: (id: string) => void;
  clearEntries: () => void;
  addRule: (r: Omit<Rule, "id">) => { ok: boolean; message: string };
  removeRule: (id: string) => void;
  setRate: (key: string, value: number) => void;
  setThreshold: (v: number) => void;
  saveBill: (label: string) => Promise<"server" | "local" | "empty">;
  bills: BillRow[];
  deleteBill: (id: string) => Promise<void>;
  refreshBills: () => Promise<void>;
  importBackup: (
    data: BackupFile,
    mode: "merge" | "replace",
  ) => { entries: number; rules: number; bills: number };
  sync: "idle" | "saving" | "saved" | "offline";
  pendingCount: number;
  lastSyncAt: number | null;
  syncNow: () => Promise<"ok" | "pending" | "offline">;
  hydrated: boolean;
}

const emptyState: AppState = {
  entries: [],
  rules: [],
  rates: { ...DEFAULT_RATES },
  threshold: 50000,
  updatedAt: 0,
};

const Ctx = createContext<Store | null>(null);

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* พื้นที่เต็มก็ยังใช้งานในหน่วยความจำได้ */
  }
}

function readLocal(): AppState {
  const parsed = readJson<Partial<AppState> | null>(STORAGE_KEY, null);
  if (!parsed) return emptyState;
  return {
    entries: parsed.entries ?? [],
    rules: parsed.rules ?? [],
    rates: { ...DEFAULT_RATES, ...(parsed.rates ?? {}) },
    threshold: parsed.threshold ?? emptyState.threshold,
    updatedAt: parsed.updatedAt ?? 0,
  };
}

function readMeta(): SyncMeta {
  const m = readJson<Partial<SyncMeta> | null>(SYNC_META_KEY, null);
  return {
    dirty: Boolean(m?.dirty),
    updatedAt: typeof m?.updatedAt === "number" ? m.updatedAt : 0,
    lastSyncAt: typeof m?.lastSyncAt === "number" ? m.lastSyncAt : null,
  };
}

function mergeBills(...lists: BillRow[][]): BillRow[] {
  const map = new Map<string, BillRow>();
  for (const list of lists) {
    for (const b of list) {
      const existing = map.get(b.id);
      map.set(b.id, existing ? { ...existing, ...b } : b);
    }
  }
  return [...map.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [bills, setBills] = useState<BillRow[]>([]);
  const [pendingBills, setPendingBills] = useState<BillRow[]>([]);
  const [tombstones, setTombstones] = useState<string[]>([]);
  const [sync, setSync] = useState<Store["sync"]>("idle");
  const [dirty, setDirty] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const stateRef = useRef(state);
  const dirtyRef = useRef(dirty);
  const pendingRef = useRef(pendingBills);
  const tombstoneRef = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushing = useRef(false);
  const syncRequested = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  useEffect(() => {
    pendingRef.current = pendingBills;
  }, [pendingBills]);

  const markSynced = useCallback((at: number) => {
    dirtyRef.current = false;
    setDirty(false);
    setLastSyncAt(at);
    setSync("saved");
    writeJson(SYNC_META_KEY, { dirty: false, updatedAt: stateRef.current.updatedAt, lastSyncAt: at });
  }, []);

  const pushPendingBills = useCallback(async () => {
    const queue = [...pendingRef.current];
    let allOk = true;
    if (queue.length) {
      const sentIds = new Set<string>();
      for (const bill of queue) {
        try {
          const res = await fetch("/api/bills", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(bill),
          });
          if (res.ok) sentIds.add(bill.id);
          else allOk = false;
        } catch {
          allOk = false;
        }
      }
      // ลบออกจากคิวเฉพาะบิลที่ส่งสำเร็จ บิลที่เพิ่มระหว่างส่งต้องไม่หาย
      const remaining = pendingRef.current.filter((b) => !sentIds.has(b.id));
      pendingRef.current = remaining;
      setPendingBills(remaining);
      writeJson(PENDING_BILLS_KEY, remaining);
    }

    // ลบบนเซิร์ฟเวอร์ตามคิว tombstone (รองรับการลบตอนออฟไลน์)
    const deleted = [...tombstoneRef.current];
    if (deleted.length) {
      const done = new Set<string>();
      for (const id of deleted) {
        try {
          const res = await fetch(`/api/bills/${encodeURIComponent(id)}`, { method: "DELETE" });
          if (res.ok) done.add(id);
          else allOk = false;
        } catch {
          allOk = false;
        }
      }
      const remaining = tombstoneRef.current.filter((id) => !done.has(id));
      tombstoneRef.current = remaining;
      setTombstones(remaining);
      writeJson(BILL_TOMBSTONE_KEY, remaining);
    }
    return allOk;
  }, []);

  const syncNow = useCallback(
    async function run(): Promise<"ok" | "pending" | "offline"> {
      if (pushing.current) {
        syncRequested.current = true;
        return "pending";
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSync("offline");
        return "offline";
      }
      pushing.current = true;
      setSync("saving");
      let result: "ok" | "pending" | "offline" = "ok";
      try {
        let passes = 0;
        do {
          syncRequested.current = false;
          passes += 1;
          let ok = true;
          if (dirtyRef.current) {
            const sent = stateRef.current;
            const res = await fetch("/api/state", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(sent),
            });
            if (!res.ok) ok = false;
            else if (stateRef.current.updatedAt === sent.updatedAt) {
              dirtyRef.current = false;
              setDirty(false);
              writeJson(SYNC_META_KEY, {
                dirty: false,
                updatedAt: sent.updatedAt,
                lastSyncAt: Date.now(),
              });
            }
          }
          const billsOk = await pushPendingBills();
          if (!billsOk) ok = false;

          const res = await fetch("/api/bills", { cache: "no-store" });
          if (res.ok) {
            const serverBills = (await res.json()) as BillRow[];
            // คิวในเครื่องต้องชนะข้อมูลจากเซิร์ฟเวอร์จนกว่าจะส่งสำเร็จ
            const merged = mergeBills(serverBills, pendingRef.current).filter(
              (b) => !tombstoneRef.current.includes(b.id),
            );
            setBills(merged);
            writeJson(BILL_CACHE_KEY, merged);
          } else {
            ok = false;
          }

          if (
            ok &&
            !dirtyRef.current &&
            pendingRef.current.length === 0 &&
            tombstoneRef.current.length === 0
          ) {
            markSynced(Date.now());
            result = "ok";
            break;
          }
          if (!ok) {
            result = "offline";
            setSync("offline");
            if (retryTimer.current) clearTimeout(retryTimer.current);
            retryTimer.current = setTimeout(() => void run(), 15000);
            break;
          }
          // มีการแก้ไขหรือเพิ่มบิลระหว่างที่กำลังส่ง — วนส่งต่ออีกรอบ
          result = "pending";
          setSync("saving");
        } while (
          passes < 3 &&
          (syncRequested.current ||
            dirtyRef.current ||
            pendingRef.current.length > 0 ||
            tombstoneRef.current.length > 0)
        );
        if (result === "pending") {
          // วนครบ 3 รอบแล้วยังมีข้อมูลเข้ามาระหว่างซิงก์ — ต่อคิวอีกรอบ
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => void run(), 1200);
        }
      } catch {
        result = "offline";
        setSync("offline");
        if (retryTimer.current) clearTimeout(retryTimer.current);
        retryTimer.current = setTimeout(() => void run(), 15000);
      } finally {
        pushing.current = false;
      }
      return result;
    },
    [markSynced, pushPendingBills],
  );

  const scheduleSync = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void syncNow(), 700);
  }, [syncNow]);

  useEffect(() => {
    const local = readLocal();
    const meta = readMeta();
    const pending = readJson<BillRow[]>(PENDING_BILLS_KEY, []);
    const cachedBills = readJson<BillRow[]>(BILL_CACHE_KEY, []);
    const tomb = readJson<string[]>(BILL_TOMBSTONE_KEY, []);
    setState(local);
    setDirty(meta.dirty);
    dirtyRef.current = meta.dirty;
    setLastSyncAt(meta.lastSyncAt);
    setPendingBills(pending);
    pendingRef.current = pending;
    setBills(
      mergeBills(cachedBills, pending).filter((b) => !tomb.includes(b.id)),
    );
    setTombstones(tomb);
    tombstoneRef.current = tomb;
    setHydrated(true);

    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        if (!res.ok) throw new Error("bad");
        const data = (await res.json()) as AppState;
        if (!alive) return;
        if (!dirtyRef.current && (data.updatedAt ?? 0) > local.updatedAt) {
          const next = {
            entries: data.entries ?? [],
            rules: data.rules ?? [],
            rates: { ...DEFAULT_RATES, ...(data.rates ?? {}) },
            threshold: data.threshold ?? emptyState.threshold,
            updatedAt: data.updatedAt ?? 0,
          };
          stateRef.current = next;
          setState(next);
          writeJson(STORAGE_KEY, next);
        }
        if (dirtyRef.current || pendingRef.current.length || tombstoneRef.current.length) {
          scheduleSync();
        } else {
          setSync("saved");
        }
      } catch {
        if (alive) setSync("offline");
      }
      try {
        const res = await fetch("/api/bills", { cache: "no-store" });
        if (res.ok && alive) {
          const serverBills = (await res.json()) as BillRow[];
          const merged = mergeBills(serverBills, pendingRef.current).filter(
            (b) => !tombstoneRef.current.includes(b.id),
          );
          setBills(merged);
          writeJson(BILL_CACHE_KEY, merged);
        }
      } catch {
        /* ไม่มีเซิร์ฟเวอร์ก็ช่าง */
      }
    })();

    const onOnline = () => void syncNow();
    const onVisible = () => {
      if (document.visibilityState === "visible" && (dirtyRef.current || pendingRef.current.length)) {
        void syncNow();
      }
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      alive = false;
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      if (timer.current) clearTimeout(timer.current);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [scheduleSync, syncNow]);

  const update = useCallback(
    (fn: (s: AppState) => AppState) => {
      setState((prev) => {
        const next = { ...fn(prev), updatedAt: Date.now() };
        stateRef.current = next;
        writeJson(STORAGE_KEY, next);
        dirtyRef.current = true;
        setDirty(true);
        setSync("saving");
        writeJson(SYNC_META_KEY, {
          dirty: true,
          updatedAt: next.updatedAt,
          lastSyncAt,
        });
        scheduleSync();
        return next;
      });
    },
    [lastSyncAt, scheduleSync],
  );

  const addEntries = useCallback(
    (incoming: Entry[]) => {
      if (!incoming.length) return;
      update((s) => {
        const merged = [...s.entries];
        for (const e of incoming) {
          const idx = merged.findIndex(
            (x) =>
              x.number === e.number &&
              x.digits === e.digits &&
              x.play === e.play &&
              x.pos === e.pos,
          );
          if (idx >= 0) {
            merged[idx] = { ...merged[idx], stake: merged[idx].stake + e.stake, at: Date.now() };
          } else {
            merged.push({ ...e });
          }
        }
        return { ...s, entries: merged };
      });
    },
    [update],
  );

  const updateEntry = useCallback(
    (id: string, patch: Partial<Entry>) =>
      update((s) => ({
        ...s,
        entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      })),
    [update],
  );

  const restoreEntries = useCallback(
    (entries: Entry[]) => update((s) => ({ ...s, entries })),
    [update],
  );

  const removeEntry = useCallback(
    (id: string) => update((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) })),
    [update],
  );

  const clearEntries = useCallback(() => update((s) => ({ ...s, entries: [] })), [update]);

  const addRule = useCallback(
    (r: Omit<Rule, "id">) => {
      const number = r.number.trim();
      if (!/^\d{1,3}$/.test(number)) {
        return { ok: false, message: "กรอกเลข 1–3 หลัก เช่น 45 หรือ 456" };
      }
      const exists = stateRef.current.rules.some((x) => x.number === number);
      const message = exists ? `อัปเดตเลข ${number} แล้ว` : `เพิ่มเลข ${number} แล้ว`;
      update((s) => {
        const hasRule = s.rules.some((x) => x.number === number);
        if (hasRule) {
          return {
            ...s,
            rules: s.rules.map((x) =>
              x.number === number ? { ...x, status: r.status, rate: r.rate, note: r.note } : x,
            ),
          };
        }
        return { ...s, rules: [...s.rules, { ...r, id: uid(), number }] };
      });
      return { ok: true, message };
    },
    [update],
  );

  const removeRule = useCallback(
    (id: string) => update((s) => ({ ...s, rules: s.rules.filter((r) => r.id !== id) })),
    [update],
  );

  const setRate = useCallback(
    (key: string, value: number) =>
      update((s) => ({ ...s, rates: { ...s.rates, [key]: value } })),
    [update],
  );

  const setThreshold = useCallback(
    (v: number) => update((s) => ({ ...s, threshold: v })),
    [update],
  );

  const refreshBills = useCallback(async () => {
    try {
      const res = await fetch("/api/bills", { cache: "no-store" });
      if (res.ok) {
        const serverBills = (await res.json()) as BillRow[];
        const merged = mergeBills(serverBills, pendingRef.current).filter(
          (b) => !tombstoneRef.current.includes(b.id),
        );
        setBills(merged);
        writeJson(BILL_CACHE_KEY, merged);
      }
    } catch {
      /* offline */
    }
  }, []);

  const saveBill = useCallback(
    async (label: string) => {
      if (!stateRef.current.entries.length) return "empty";
      const sum = summarize(stateRef.current.entries, stateRef.current.threshold);
      const payload: BillRow = {
        id: uid(),
        label: label.trim() || `บิล ${todayKey()}`,
        day: todayKey(),
        totalStake: Math.round(sum.totalStake),
        maxRisk: Math.round(sum.maxRisk),
        entries: stateRef.current.entries,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      const nextPending = [payload, ...pendingRef.current.filter((b) => b.id !== payload.id)];
      pendingRef.current = nextPending;
      setPendingBills(nextPending);
      writeJson(PENDING_BILLS_KEY, nextPending);
      setBills((b) => mergeBills(b, nextPending));
      await syncNow();
      return pendingRef.current.some((b) => b.id === payload.id) ? "local" : "server";
    },
    [syncNow],
  );

  const deleteBill = useCallback(
    async (id: string) => {
      const wasPending = pendingRef.current.some((b) => b.id === id);
      const nextPending = pendingRef.current.filter((b) => b.id !== id);
      pendingRef.current = nextPending;
      setPendingBills(nextPending);
      writeJson(PENDING_BILLS_KEY, nextPending);
      // เก็บ tombstone เสมอ: กรณี response ของการส่งบิลหาย บิลอาจอยู่บนเซิร์ฟเวอร์แล้ว
      // การ DELETE id ที่ไม่มีอยู่จริงปลอดภัย จึงไม่ต้องเดาว่าบิลไปถึงเซิร์ฟเวอร์หรือยัง
      const nextTomb = [...new Set([...tombstoneRef.current, id])];
      tombstoneRef.current = nextTomb;
      setTombstones(nextTomb);
      writeJson(BILL_TOMBSTONE_KEY, nextTomb);
      setBills((b) => {
        const next = b.filter((x) => x.id !== id);
        writeJson(BILL_CACHE_KEY, next);
        return next;
      });
      await syncNow();
    },
    [syncNow],
  );

  const importBackup = useCallback(
    (data: BackupFile, mode: "merge" | "replace") => {
      const imported = data.state;
      const snapshot = mode === "replace" ? imported : null;
      let entryCount = 0;
      let ruleCount = 0;
      update((s) => {
        if (snapshot) {
          entryCount = snapshot.entries.length;
          ruleCount = snapshot.rules.length;
          return {
            ...s,
            entries: snapshot.entries,
            rules: snapshot.rules,
            rates: { ...DEFAULT_RATES, ...snapshot.rates },
            threshold: snapshot.threshold,
          };
        }
        const rules = [...s.rules];
        for (const r of imported.rules) {
          const idx = rules.findIndex((x) => x.number === r.number);
          if (idx >= 0) rules[idx] = { ...r, id: rules[idx].id };
          else rules.push(r);
        }
        const seen = new Set(
          s.entries.map((e) => `${e.number}|${e.digits}|${e.play}|${e.pos}`),
        );
        const entries = [...s.entries];
        for (const e of imported.entries) {
          const key = `${e.number}|${e.digits}|${e.play}|${e.pos}`;
          if (seen.has(key)) {
            const idx = entries.findIndex(
              (x) => `${x.number}|${x.digits}|${x.play}|${x.pos}` === key,
            );
            entries[idx] = { ...entries[idx], stake: entries[idx].stake + e.stake };
          } else {
            seen.add(key);
            entries.push({ ...e, id: uid() });
          }
        }
        entryCount = imported.entries.length;
        ruleCount = imported.rules.length;
        return { ...s, entries, rules };
      });

      const existing = new Set(pendingRef.current.map((b) => b.id));
      const known = new Set(bills.map((b) => b.id));
      const newBills = data.bills
        .filter((b) => !known.has(b.id))
        .map((b) => ({ ...b, pending: true }));
      const pendingNew = newBills.filter((b) => !existing.has(b.id));
      if (pendingNew.length) {
        const nextPending = mergeBills(pendingNew, pendingRef.current);
        pendingRef.current = nextPending;
        setPendingBills(nextPending);
        writeJson(PENDING_BILLS_KEY, nextPending);
      }
      setBills((prev) => {
        const next = mergeBills(prev, newBills);
        writeJson(BILL_CACHE_KEY, next);
        return next;
      });
      scheduleSync();
      return { entries: entryCount, rules: ruleCount, bills: newBills.length };
    },
    [bills, scheduleSync, update],
  );

  const value = useMemo<Store>(
    () => ({
      ...state,
      addEntries,
      updateEntry,
      restoreEntries,
      removeEntry,
      clearEntries,
      addRule,
      removeRule,
      setRate,
      setThreshold,
      saveBill,
      bills,
      deleteBill,
      refreshBills,
      importBackup,
      sync,
      pendingCount: pendingBills.length + tombstones.length + (dirty ? 1 : 0),
      lastSyncAt,
      syncNow,
      hydrated,
    }),
    [
      state,
      addEntries,
      updateEntry,
      restoreEntries,
      removeEntry,
      clearEntries,
      addRule,
      removeRule,
      setRate,
      setThreshold,
      saveBill,
      bills,
      deleteBill,
      refreshBills,
      importBackup,
      sync,
      pendingBills.length,
      tombstones.length,
      dirty,
      lastSyncAt,
      syncNow,
      hydrated,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore ต้องใช้ภายใน StoreProvider");
  return v;
}

export { baseRate };
