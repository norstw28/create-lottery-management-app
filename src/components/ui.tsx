"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Tone = "ok" | "warn" | "err" | "info";

interface ToastMsg {
  id: number;
  text: string;
  tone: Tone;
}

const ToastCtx = createContext<{ show: (text: string, tone?: Tone) => void }>({
  show: () => {},
});

export function useToast() {
  return useContext(ToastCtx);
}

const TONE: Record<Tone, { bg: string; fg: string }> = {
  ok: { bg: "#1f6b4a", fg: "#f3ede1" },
  warn: { bg: "#e8b93c", fg: "#17140f" },
  err: { bg: "#c8102e", fg: "#ffffff" },
  info: { bg: "#17140f", fg: "#f3ede1" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((text: string, tone: Tone = "info") => {
    setMsg({ id: Date.now(), text, tone });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2800);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {msg && (
        <div
          key={msg.id}
          role="status"
          className="anim-toast fixed left-1/2 top-3 z-[70] w-[min(92vw,520px)] -translate-x-1/2 px-4 py-3 text-center text-[15px] font-semibold shadow-[0_10px_30px_rgba(23,20,15,.35)]"
          style={{ background: TONE[msg.tone].bg, color: TONE[msg.tone].fg }}
        >
          {msg.text}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function SectionHead({
  no,
  title,
  sub,
}: {
  no: string;
  title: string;
  sub?: string;
}) {
  return (
    <div className="mb-4 flex items-end gap-3 border-b-2 border-ink pb-2">
      <span className="tabnum text-[13px] font-semibold text-lot">{no}</span>
      <h2 className="display text-[25px] leading-none">{title}</h2>
      {sub && <span className="ml-auto hidden text-[12px] text-muted sm:block">{sub}</span>}
    </div>
  );
}

export function Chip({
  children,
  tone = "ink",
}: {
  children: ReactNode;
  tone?: "ink" | "red" | "green" | "amber" | "mute";
}) {
  const map = {
    ink: "bg-ink text-paper",
    red: "bg-lot text-white",
    green: "bg-cash text-white",
    amber: "bg-[#e8b93c] text-ink",
    mute: "bg-paper3 text-ink2",
  } as const;
  return (
    <span className={`inline-block px-1.5 py-0.5 text-[11px] font-semibold leading-tight ${map[tone]}`}>
      {children}
    </span>
  );
}
