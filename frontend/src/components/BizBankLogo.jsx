import { useId } from 'react';

export default function BizBankLogo({ size = 42, className = '', rounded = true }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `bbBg_${uid}`;
  const ribId = `bbRib_${uid}`;
  const goldId = `bbGold_${uid}`;
  const shId = `bbSh_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`bizbank-logo-svg ${className}`}
      aria-label="BizBank логотип"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#043927" />
          <stop offset="48%" stopColor="#008c5a" />
          <stop offset="100%" stopColor="#00d084" />
        </linearGradient>
        <linearGradient id={ribId} x1="18" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E6FFF4" />
        </linearGradient>
        <linearGradient id={goldId} x1="40" y1="10" x2="54" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="100%" stopColor="#F5A600" />
        </linearGradient>
        <linearGradient id={shId} x1="20" y1="30" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#005e3c" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#005e3c" stopOpacity="0" />
        </linearGradient>
      </defs>

      {rounded && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${bgId})`} />
          <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="16.25" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
          <circle cx="52" cy="12" r="14" fill="rgba(255,255,255,0.08)" />
        </>
      )}

      <path d="M21 31.5H36.5C41.8 31.5 46 35.4 46 40.5C46 45.8 41.6 50 36 50H21V31.5Z" fill={`url(#${shId})`} />

      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M19 14.5C19 13.67 19.67 13 20.5 13H34.2C40.72 13 45.5 16.92 45.5 22.85C45.5 26.78 43.35 29.75 39.85 31.05C44.45 32.3 47.4 35.95 47.4 40.9C47.4 47.45 42.1 51.5 34.8 51.5H20.5C19.67 51.5 19 50.83 19 50V14.5ZM27.4 20.2V28.3H33.2C36 28.3 37.65 26.75 37.65 24.25C37.65 21.72 36 20.2 33.2 20.2H27.4ZM27.4 34.9V44.2H34.1C37.25 44.2 39.2 42.45 39.2 39.55C39.2 36.68 37.25 34.9 34.1 34.9H27.4Z"
        fill={`url(#${ribId})`}
      />

      <path
        d="M48.5 10.5L51.3 15.2L56 18L51.3 20.8L48.5 25.5L45.7 20.8L41 18L45.7 15.2L48.5 10.5Z"
        fill={`url(#${goldId})`}
        stroke="#064e3b"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
