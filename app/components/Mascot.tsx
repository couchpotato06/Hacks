type Props = {
  size?: number;
  className?: string;
};

// Mr. Monopoly mascot — sepia portrait inside a circle, gentleman in a top hat.
export function Mascot({ size = 56, className = "" }: Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="mmBg" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#f4e6c4" />
          <stop offset="100%" stopColor="#c9b88c" />
        </radialGradient>
        <clipPath id="mmClip">
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill="#0f3a1e" />
      <circle cx="50" cy="50" r="46" fill="url(#mmBg)" />
      <g clipPath="url(#mmClip)" fill="#2a1f12">
        {/* shoulders / jacket */}
        <path d="M14 96c2-14 14-22 36-22s34 8 36 22z" />
        {/* shirt collar v */}
        <path d="M40 76l10 12 10-12-5-4h-10z" fill="#f4e6c4" />
        <path d="M44 78l6 8 6-8-3-3h-6z" />
        {/* tie */}
        <path d="M47 80l3-3 3 3-2 14h-2z" />
        {/* head */}
        <ellipse cx="50" cy="48" rx="15" ry="17" />
        {/* moustache */}
        <path d="M40 55c4 2 7 2 10 2s6 0 10-2c-3 4-7 5-10 5s-7-1-10-5z" fill="#f4e6c4" />
        {/* top hat */}
        <rect x="33" y="20" width="34" height="6" rx="1" />
        <rect x="37" y="6" width="26" height="16" rx="1" />
        <rect x="37" y="10" width="26" height="2" fill="#f4e6c4" opacity="0.5" />
        {/* hand tipping the hat */}
        <path d="M64 30c4-2 9-1 11 2-1 3-5 4-9 3l-4 2z" />
      </g>
    </svg>
  );
}
