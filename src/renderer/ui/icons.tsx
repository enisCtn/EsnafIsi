import React from 'react'

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number
}

const BaseSvg: React.FC<IconProps> = ({ size = 20, style, children, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
    {...props}
  >
    {children}
  </svg>
)

export const IconCart: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="9" cy="20" r="1.5" />
    <circle cx="18" cy="20" r="1.5" />
    <path d="M2.5 4h2.8l2.4 11.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.4L22 7H6.2" />
  </BaseSvg>
)

export const IconLedger: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M5 3h13a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
    <path d="M8 7h8" />
    <path d="M8 11h8" />
    <path d="M8 15h5" />
  </BaseSvg>
)

export const IconTruck: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="2" y="5" width="12" height="11" rx="1" />
    <path d="M14 9h4.2l2.8 3.5V16h-7V9Z" />
    <circle cx="6.5" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </BaseSvg>
)

export const IconBoxes: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
    <path d="m4 7.5 8 4.5 8-4.5" />
    <path d="M12 12v9" />
  </BaseSvg>
)

export const IconWallet: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M16 12h5" />
    <circle cx="16" cy="12" r="1" fill="currentColor" />
  </BaseSvg>
)

export const IconChart: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M3 3v18h18" />
    <rect x="7" y="11" width="3" height="6" rx="0.5" />
    <rect x="12" y="7" width="3" height="10" rx="0.5" />
    <rect x="17" y="9" width="3" height="8" rx="0.5" />
  </BaseSvg>
)

export const IconSettings: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1Z" />
  </BaseSvg>
)

export const IconCash: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <circle cx="12" cy="12" r="3" />
    <path d="M6 12h.01M18 12h.01" />
  </BaseSvg>
)

export const IconCard: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <path d="M2 10h20" />
    <path d="M6 15h4" />
  </BaseSvg>
)

export const IconUserClock: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 19c0-3.2 2.7-5.5 6-5.5" />
    <circle cx="17" cy="16" r="4" />
    <path d="M17 14.3V16l1.2.8" />
  </BaseSvg>
)

export const IconSplit: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M16 3h5v5" />
    <path d="M8 3H3v5" />
    <path d="M12 21v-8.5a4 4 0 0 0-1.2-2.8L3 3" />
    <path d="m15 9 6-6" />
  </BaseSvg>
)

export const IconBarcode: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M3 5v14" />
    <path d="M7 5v14" />
    <path d="M10 5v14" />
    <path d="M14 5v14" />
    <path d="M17 5v14" />
    <path d="M21 5v14" />
  </BaseSvg>
)

export const IconHistory: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l3 2" />
  </BaseSvg>
)

export const IconTrash: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M19 6v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M10 11v6M14 11v6" />
  </BaseSvg>
)

export const IconPlus: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 5v14M5 12h14" />
  </BaseSvg>
)

export const IconCheck: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M20 6 9 17l-5-5" />
  </BaseSvg>
)

export const IconAlertTriangle: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </BaseSvg>
)

export const IconInfo: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </BaseSvg>
)

export const IconGift: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13" />
    <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
    <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
  </BaseSvg>
)

export const IconCashOut: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="2" y="7" width="16" height="11" rx="2" />
    <circle cx="10" cy="12.5" r="2.2" />
    <path d="M17 3h5v5" />
    <path d="m22 3-6 6" />
  </BaseSvg>
)

export const IconPrint: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M6 9V3h12v6" />
    <rect x="6" y="14" width="12" height="7" rx="1" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
  </BaseSvg>
)

export const IconUsb: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="7" y="2" width="10" height="6" rx="1" />
    <path d="M5 8h14v9a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5V8Z" />
    <path d="M10 5v1M14 5v1" />
  </BaseSvg>
)

export const IconShield: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    <path d="m9 12 2 2 4-4" />
  </BaseSvg>
)

export const IconSun: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </BaseSvg>
)

export const IconSliders: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </BaseSvg>
)

export const IconBolt: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </BaseSvg>
)

export const IconDroplet: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 2.7 6.5 8.2a7.8 7.8 0 1 0 11 0L12 2.7Z" />
  </BaseSvg>
)

export const IconFlame: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 3c1.5 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4.5 2.5-6 1 1.5 1.5 2 2.5 2 0-2.5-.5-4 0-6Z" />
  </BaseSvg>
)

export const IconHome: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </BaseSvg>
)

export const IconWifi: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M5 12.5a10 10 0 0 1 14 0" />
    <path d="M8.5 16a5 5 0 0 1 7 0" />
    <path d="M2 9a15 15 0 0 1 20 0" />
    <circle cx="12" cy="19" r="1" fill="currentColor" />
  </BaseSvg>
)

export const IconCalculator: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <line x1="8" y1="6" x2="16" y2="6" />
    <path d="M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
  </BaseSvg>
)

export const IconReceipt: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M4 2v20l2-1.5L8 22l2-1.5L12 22l2-1.5L16 22l2-1.5L20 22V2l-2 1.5L16 2l-2 1.5L12 2l-2 1.5L8 2 6 3.5 4 2Z" />
    <path d="M8 8h8M8 12h8M8 16h5" />
  </BaseSvg>
)
