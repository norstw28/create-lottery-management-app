"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

type Tone = "ok" | "warn" | "err" | "info";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastMsg {
  id: number;
  text: string;
  tone: Tone;
  action?: ToastAction;
}

const ToastCtx = createContext<{
  show: (text: string, tone?: Tone, action?: ToastAction) => void;
  dismiss: () => void;
}>({
  show: () => {},
  dismiss: () => {},
});

export function useToast() {
  return useContext(ToastCtx);
}

const TONE: Record<Tone, { bg: string; fg: string; border: string }> = {
  ok: { bg: "#eaf5ee", fg: "#0e6345", border: "#b9dcc7" },
  warn: { bg: "#fbf2df", fg: "#7c5a17", border: "#ecd5a2" },
  err: { bg: "#fdeef1", fg: "#b41f3a", border: "#f3bfca" },
  info: { bg: "#173c2d", fg: "#ffffff", border: "#173c2d" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setMsg(null);
  }, []);

  const show = useCallback((text: string, tone: Tone = "info", action?: ToastAction) => {
    setMsg({ id: Date.now(), text, tone, action });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), action ? 6000 : 3000);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <ToastCtx.Provider value={{ show, dismiss }}>
      {children}
      {msg && (
        <div
          key={msg.id}
          role="status"
          className="anim-toast fixed left-1/2 z-[120] flex w-[min(92vw,480px)] -translate-x-1/2 items-center gap-3 rounded-2xl border px-4 py-3 text-[14px] font-semibold shadow-[0_14px_40px_-14px_rgba(21,37,29,.35)]"
          style={{
            top: "calc(env(safe-area-inset-top) + 12px)",
            background: TONE[msg.tone].bg,
            color: TONE[msg.tone].fg,
            borderColor: TONE[msg.tone].border,
          }}
        >
          <span className="min-w-0 flex-1 text-center">{msg.text}</span>
          {msg.action && (
            <button
              onClick={() => {
                const fn = msg.action?.onClick;
                dismiss();
                fn?.();
              }}
              className="shrink-0 rounded-full border border-current/25 px-3 py-1.5 text-[13px] font-bold underline-offset-2 active:opacity-70"
            >
              {msg.action.label}
            </button>
          )}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function SectionHead({
  no,
  title,
  sub,
  action,
}: {
  no: string;
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#e7efe8] text-[13px] font-bold text-[#147d5a]">
          {no}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="display text-[21px] leading-tight text-ink sm:text-[24px]">{title}</h2>
          {sub && <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{sub}</p>}
        </div>
        {action}
      </div>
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
    ink: "bg-[#eaf0eb] text-[#2a3d32]",
    red: "border border-[#f0c2cd] bg-[#fdeef1] text-[#b41f3a]",
    green: "border border-[#b9dcc7] bg-[#eaf5ee] text-[#0e6345]",
    amber: "border border-[#ecd5a2] bg-[#fbf2df] text-[#856019]",
    mute: "border border-[#e1e7e1] bg-[#f3f6f2] text-[#617268]",
  } as const;
  return (
    <span
      className={`inline-flex min-h-[22px] items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${map[tone]}`}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = "ink",
  className = "",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "ink" | "green" | "red" | "gold";
  className?: string;
}) {
  const tones = {
    ink: "text-ink",
    green: "text-cash",
    red: "text-lot",
    gold: "text-[#9a6d1e]",
  };
  return (
    <div className={`card px-4 py-3.5 ${className}`}>
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <div
        className={`tabnum mt-1 text-[24px] font-semibold leading-none tracking-tight ${tones[tone]}`}
      >
        {value}
      </div>
      {sub && <div className="mt-1.5 text-[11px] leading-snug text-muted">{sub}</div>}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", h);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="anim-fade fixed inset-0 z-[110]"
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="ปิดหน้าต่าง"
        onClick={onClose}
        className="absolute inset-0 h-full w-full bg-[#10251b]/45 backdrop-blur-[2px]"
        tabIndex={open ? 0 : -1}
      />
      <div
        className="anim-sheet absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-[#fafcf9] shadow-[0_-20px_60px_-20px_rgba(16,37,27,.4)]"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="shrink-0 px-5 pb-3 pt-3">
          <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-[#ccd6ce]" />
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="display text-[20px] leading-tight">{title}</h3>
              {subtitle && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              aria-label="ปิด"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#edf1ec] text-[20px] leading-none text-ink2"
            >
              ×
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-[#e6ebe5] bg-[#fafcf9] px-5 pb-[calc(18px+env(safe-area-inset-bottom))] pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`keycap keycap-primary inline-flex min-h-[48px] items-center justify-center gap-2 px-5 text-[15px] font-bold ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
