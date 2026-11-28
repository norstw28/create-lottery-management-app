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
  type Entry,
  type Rule,
} from "./lotto";

interface Store extends AppState {
  addEntries: (e: Entry[]) => void;
  removeEntry: (id: string) => void;
  clearEntries: () => void;
  addRule: (r: Omit<Rule, "id">) => { ok: boolean; message: string };
  removeRule: (id: string) => void;
  setRate: (key: string, value: number) => void;
  setThreshold: (v: number) => void;
  saveBill: (label: string) => Promise<boolean>;
  bills: BillRow[];
  deleteBill: (id: string) => Promise<void>;
  refreshBills: () => Promise<void>;
  sync: "idle" | "saving" | "saved" | "offline";
  hydrated: boolean;
}

export interface BillRow {
  id: string;
  label: string;
  day: string;
  totalStake: number;
  maxRisk: number;
  entries: Entry[];
  createdAt: string;
}

const emptyState: AppState = {
  entries: [],
  rules: [],
  rates: { ...DEFAULT_RATES },
  threshold: 50000,
  updatedAt: 0,
};

const Ctx = createContext<Store | null>(null);

function readLocal(): AppState {
  if (typeof window === "undefined") return emptyState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      entries: parsed.entries ?? [],
      rules: parsed.rules ?? [],
      rates: { ...DEFAULT_RATES, ...(parsed.rates ?? {}) },
      threshold: parsed.threshold ?? emptyState.threshold,
      updatedAt: parsed.updatedAt ?? 0,
    };
  } catch {
    return emptyState;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [bills, setBills] = useState<BillRow[]>([]);
  const [sync, setSync] = useState<Store["sync"]>("idle");
  const [hydrated, setHydrated] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // โหลดจากเครื่องก่อน (ออฟไลน์ก็ใช้ได้) แล้วค่อยดึงจากเซิร์ฟเวอร์
  useEffect(() => {
    const local = readLocal();
    setState(local);
    setHydrated(true);

    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        if (!res.ok) throw new Error("bad");
        const data = (await res.json()) as AppState;
        if (!alive) return;
        if ((data.updatedAt ?? 0) > local.updatedAt) {
          setState({
            entries: data.entries ?? [],
            rules: data.rules ?? [],
            rates: { ...DEFAULT_RATES, ...(data.rates ?? {}) },
            threshold: data.threshold ?? emptyState.threshold,
            updatedAt: data.updatedAt ?? 0,
          });
        }
        setSync("saved");
      } catch {
        if (alive) setSync("offline");
      }
      try {
        const res = await fetch("/api/bills", { cache: "no-store" });
        if (res.ok) setBills((await res.json()) as BillRow[]);
      } catch {
        /* ไม่มีเซิร์ฟเวอร์ก็ช่าง */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // บันทึกลงเซิร์ฟเวอร์แบบ debounce
  const persist = useCallback((next: AppState) => {
    if (timer.current) clearTimeout(timer.current);
    setSync("saving");
    timer.current = setTimeout(() => {
      fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      })
        .then((r) => setSync(r.ok ? "saved" : "offline"))
        .catch(() => setSync("offline"));
    }, 700);
  }, []);

  const update = useCallback(
    (fn: (s: AppState) => AppState) => {
      setState((prev) => {
        const next = { ...fn(prev), updatedAt: Date.now() };
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* เต็มก็ช่าง */
        }
        persist(next);
        return next;
      });
    },
    [persist],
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
            merged[idx] = { ...merged[idx], stake: merged[idx].stake + e.stake };
          } else {
            merged.push({ ...e });
          }
        }
        return { ...s, entries: merged };
      });
    },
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
      if (!/^\d{1,3}$/.test(number)) return { ok: false, message: "กรอกเลข 1–3 หลัก เช่น 45 หรือ 456" };
      const exists = state.rules.some((x) => x.number === number);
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
    [state.rules, update],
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
      if (res.ok) setBills((await res.json()) as BillRow[]);
    } catch {
      /* offline */
    }
  }, []);

  const saveBill = useCallback(
    async (label: string) => {
      if (!state.entries.length) return false;
      const sum = summarize(state.entries, state.threshold);
      const payload = {
        id: uid(),
        label: label.trim() || `บิล ${todayKey()}`,
        day: todayKey(),
        totalStake: Math.round(sum.totalStake),
        maxRisk: Math.round(sum.maxRisk),
        entries: state.entries,
      };
      try {
        const res = await fetch("/api/bills", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          await refreshBills();
          return true;
        }
      } catch {
        /* offline */
      }
      // ออฟไลน์: เก็บในเครื่องชั่วคราว
      setBills((b) => [
        { ...payload, createdAt: new Date().toISOString(), entries: state.entries },
        ...b,
      ]);
      return true;
    },
    [state.entries, state.threshold, refreshBills],
  );

  const deleteBill = useCallback(async (id: string) => {
    setBills((b) => b.filter((x) => x.id !== id));
    try {
      await fetch(`/api/bills/${id}`, { method: "DELETE" });
    } catch {
      /* offline */
    }
  }, []);

  const value = useMemo<Store>(
    () => ({
      ...state,
      addEntries,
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
      sync,
      hydrated,
    }),
    [
      state,
      addEntries,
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
      sync,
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
