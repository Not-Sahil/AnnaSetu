export function AnnaSetuLogo({ className = 'h-9 w-9', showText = true }: { className?: string; showText?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="10" fill="#166534" />
        {/* Bridge arch connecting communities */}
        <path
          d="M7 27C10.5 19.5 15 16.5 20 16.5C25 16.5 29.5 19.5 33 27"
          stroke="#DCFCE7"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M7 27H33" stroke="#22C55E" strokeWidth="2.2" strokeLinecap="round" />
        {/* Nourishing leaf & bowl emblem above bridge */}
        <path
          d="M20 7.5C23.5 9.2 25.5 12 24.8 14.8C22.2 15.2 19.8 13.7 19.2 11.2C18.6 9.5 19 8.2 20 7.5Z"
          fill="#22C55E"
        />
        <path
          d="M14.5 22.5C15.8 25 17.8 26.2 20 26.2C22.2 26.2 24.2 25 25.5 22.5H14.5Z"
          fill="#FAFAF5"
        />
      </svg>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-extrabold tracking-tight text-[#14532D]">
            Anna<span className="text-[#22C55E]">Setu</span>
          </span>
          <span className="text-[10px] font-medium tracking-wide text-[#64748B]">
            FOOD RESCUE BRIDGE
          </span>
        </div>
      )}
    </div>
  );
}

