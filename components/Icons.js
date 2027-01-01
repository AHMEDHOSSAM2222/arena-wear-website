// Small line icons. They take the text colour; the `flip` ones turn
// round on Arabic pages, where reading goes right to left.

const base = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false }

export const BagIcon = (p) => (
  <svg {...base} strokeWidth={1.8} {...p}><path d="M5 8h14l1 12.5H4L5 8ZM8.5 8V6.8a3.5 3.5 0 0 1 7 0V8" /></svg>
)
export const PlusIcon = (p) => (
  <svg {...base} strokeWidth={2.4} {...p}><path d="M12 5v14M5 12h14" /></svg>
)
export const ChevronIcon = (p) => (
  <svg {...base} strokeWidth={2.4} {...p}><path d="m6 9 6 6 6-6" /></svg>
)
export const MenuIcon = (p) => (
  <svg {...base} {...p}><path strokeWidth="2" d="M5 9h14M5 15.5h14" /></svg>
)
export const CloseIcon = (p) => (
  <svg {...base} {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>
)
export const SearchIcon = (p) => (
  <svg {...base} {...p}><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg>
)
export const FilterIcon = (p) => (
  <svg {...base} {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
)
export const ArrowIcon = ({ className = '', ...p }) => (
  <svg {...base} className={`flip ${className}`} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
export const CashIcon = (p) => (
  <svg {...base} {...p}><rect x="3" y="6" width="18" height="12" rx="1.5" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9v.01M18 15v.01" /></svg>
)
export const SwapIcon = (p) => (
  <svg {...base} {...p}><path d="M7 7h12l-3-3M17 17H5l3 3" /></svg>
)
export const PhoneIcon = (p) => (
  <svg {...base} {...p}><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 18h2" /></svg>
)
export const ChatIcon = (p) => (
  <svg {...base} {...p}><path d="M4 18.5 5.3 15A7.5 7.5 0 1 1 8.5 18l-4.5.5Z" /></svg>
)
export const PinIcon = (p) => (
  <svg {...base} {...p}><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z" /><circle cx="12" cy="10" r="2.2" /></svg>
)
export const ClockIcon = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
)
export const RulerIcon = (p) => (
  <svg {...base} {...p}><path d="M3 15 15 3l6 6L9 21Z" /><path d="m7 11 2 2M10 8l2 2M13 5l2 2" /></svg>
)
