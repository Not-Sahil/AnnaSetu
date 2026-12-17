export function AnnaSetuLogo({
  className = 'h-8 w-8',
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#214E36" />
        <path
          d="M7 24.5C10.2 18.2 14 15.5 18 15.5C22 15.5 25.8 18.2 29 24.5"
          stroke="#E8EEE5"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path d="M7 24.5H29" stroke="#8FB89A" strokeWidth="1.9" strokeLinecap="round" />
        <path
          d="M18 7.5C20.9 9 22.5 11.4 21.9 13.8C19.6 14.1 17.5 12.8 17 10.6C16.6 9.2 17 8.1 18 7.5Z"
          fill="#8FB89A"
        />
      </svg>
      {showText && (
        <span className="text-[17px] font-semibold tracking-tight text-[#202822]">
          AnnaSetu
        </span>
      )}
    </div>
  );
}
