export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect x="9" y="2.5" width="30" height="43" rx="8" stroke="#3FA574" strokeWidth="2" />
      <path d="M19 6h10" stroke="#B08D3C" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="25" r="11" stroke="#B08D3C" strokeWidth="2" />
      <circle cx="24" cy="25" r="6.5" fill="#1F6B45" />
      <text x="24" y="28.2" textAnchor="middle" fontSize="9" fontWeight="700" fill="#F6F3EA" fontFamily="monospace">7</text>
      <circle cx="20" cy="20.5" r="1.6" fill="#F6F3EA" opacity=".8" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={compact ? 30 : 38} />
      <div className="leading-none">
        <div className="text-[13px] font-light uppercase tracking-[.34em] text-[#5fc08f]">Lotto Mobile</div>
        <div
          className={`logo-script text-[#c9a24a] transition-all duration-300 ${
            compact ? "max-h-0 overflow-hidden opacity-0" : "mt-0.5 max-h-8 text-[19px] opacity-100"
          }`}
        >
          Rangsiman&apos;S.
        </div>
      </div>
    </div>
  );
}
