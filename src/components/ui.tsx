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
  ok: { bg: "#1f6b45", fg: "#ece6d4" },
  warn: { bg: "#c9a24a", fg: "#10201a" },
  err: { bg: "#c8102e", fg: "#ffffff" },
  info: { bg: "#17382b", fg: "#ece6d4" },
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
          className="anim-toast fixed left-1/2 top-3 z-[70] w-[min(92vw,520px)] -translate-x-1/2 rounded-2xl px-4 py-3 text-center text-[15px] font-semibold shadow-[0_10px_30px_rgba(0,0,0,.5)]"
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
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2.5 pb-2.5">
        <span className="tabnum inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-gold/40 bg-gold/15 px-2 text-[12px] font-semibold text-gold">
          {no}
        </span>
        <h2 className="display text-[23px] leading-tight text-ink">{title}</h2>
        {sub && <span className="w-full text-[12px] text-muted sm:ml-auto sm:w-auto">{sub}</span>}
      </div>
      <div className="gold-line opacity-70" />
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
    red: "border border-lot/50 bg-lot/20 text-[#ff9aab]",
    green: "border border-cash/40 bg-cash/15 text-cash",
    amber: "border border-gold/40 bg-gold/20 text-gold",
    mute: "border border-ink/15 bg-white/5 text-ink2",
  } as const;
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold leading-tight ${map[tone]}`}>
      {children}
    </span>
  );
}
