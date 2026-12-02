import type { SVGProps } from 'react';

const base = {
  viewBox: '0 0 240 160',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  'aria-hidden': true,
} as const;

export function EmployeeLifecycleIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="20" y="24" width="200" height="112" rx="16" fill="#eff6ff" />
      <line x1="60" y1="80" x2="180" y2="80" stroke="#bfdbfe" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 10" />
      <circle cx="60" cy="80" r="22" fill="#dbeafe" />
      <circle cx="60" cy="72" r="7" fill="#2563eb" />
      <path d="M48 92c0-7 5.4-12 12-12s12 5 12 12" fill="#2563eb" />
      <circle cx="120" cy="80" r="22" fill="#bfdbfe" />
      <circle cx="120" cy="72" r="7" fill="#1d4ed8" />
      <path d="M108 92c0-7 5.4-12 12-12s12 5 12 12" fill="#1d4ed8" />
      <circle cx="180" cy="80" r="22" fill="#dbeafe" />
      <circle cx="180" cy="72" r="7" fill="#2563eb" />
      <path d="M168 92c0-7 5.4-12 12-12s12 5 12 12" fill="#2563eb" />
      <circle cx="180" cy="34" r="10" fill="#3b82f6" />
      <path d="M176 34l3 3 5-6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AttendanceLeaveIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="20" y="24" width="200" height="112" rx="16" fill="#eff6ff" />
      <rect x="44" y="40" width="120" height="84" rx="10" fill="#fff" stroke="#bfdbfe" strokeWidth="2" />
      <rect x="44" y="40" width="120" height="22" rx="10" fill="#dbeafe" />
      <line x1="44" y1="62" x2="164" y2="62" stroke="#bfdbfe" strokeWidth="2" />
      <line x1="72" y1="34" x2="72" y2="48" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
      <line x1="136" y1="34" x2="136" y2="48" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
      <rect x="58" y="74" width="14" height="14" rx="3" fill="#dbeafe" />
      <rect x="84" y="74" width="14" height="14" rx="3" fill="#dbeafe" />
      <rect x="110" y="74" width="14" height="14" rx="3" fill="#3b82f6" />
      <path d="M113 81l2.5 2.5 4-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="58" y="96" width="14" height="14" rx="3" fill="#dbeafe" />
      <rect x="84" y="96" width="14" height="14" rx="3" fill="#dbeafe" />
      <circle cx="176" cy="52" r="18" fill="#2563eb" />
      <path d="M168 52l5 5 9-11" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PayrollAnalyticsIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="20" y="24" width="200" height="112" rx="16" fill="#eff6ff" />
      <rect x="44" y="44" width="70" height="84" rx="10" fill="#fff" stroke="#bfdbfe" strokeWidth="2" />
      <rect x="56" y="56" width="46" height="16" rx="4" fill="#dbeafe" />
      <rect x="56" y="80" width="10" height="10" rx="2" fill="#bfdbfe" />
      <rect x="72" y="80" width="10" height="10" rx="2" fill="#bfdbfe" />
      <rect x="88" y="80" width="10" height="10" rx="2" fill="#bfdbfe" />
      <rect x="56" y="96" width="10" height="10" rx="2" fill="#3b82f6" />
      <rect x="72" y="96" width="10" height="10" rx="2" fill="#bfdbfe" />
      <rect x="88" y="96" width="10" height="10" rx="2" fill="#bfdbfe" />
      <rect x="130" y="92" width="16" height="36" rx="3" fill="#93c5fd" />
      <rect x="152" y="76" width="16" height="52" rx="3" fill="#60a5fa" />
      <rect x="174" y="60" width="16" height="68" rx="3" fill="#2563eb" />
    </svg>
  );
}

export function AnalyticsIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="20" y="24" width="200" height="112" rx="16" fill="#eff6ff" />
      <line x1="44" y1="120" x2="196" y2="120" stroke="#bfdbfe" strokeWidth="2" strokeLinecap="round" />
      <line x1="44" y1="44" x2="44" y2="120" stroke="#bfdbfe" strokeWidth="2" strokeLinecap="round" />
      <polyline
        points="52,104 84,88 116,96 148,68 188,56"
        fill="none"
        stroke="#2563eb"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="52" cy="104" r="4" fill="#2563eb" />
      <circle cx="84" cy="88" r="4" fill="#2563eb" />
      <circle cx="116" cy="96" r="4" fill="#2563eb" />
      <circle cx="148" cy="68" r="4" fill="#2563eb" />
      <circle cx="188" cy="56" r="4" fill="#1d4ed8" />
      <rect x="150" y="40" width="46" height="20" rx="6" fill="#dbeafe" />
      <rect x="158" y="46" width="30" height="8" rx="4" fill="#3b82f6" />
    </svg>
  );
}