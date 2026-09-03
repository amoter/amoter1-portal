import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type IconProps = { size?: number; strokeWidth?: number };

function Icon({ children, size = 18, strokeWidth = 1.8 }: IconProps & { children: ReactNode }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export function MoonIcon(props: IconProps) { return <Icon {...props}><path d="M12 3a9 9 0 0 0 0 18V3Z" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="9" /></Icon>; }
export function SunIcon(props: IconProps) { return <Icon {...props}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Icon>; }
export function DownloadIcon(props: IconProps) { return <Icon {...props}><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></Icon>; }
export function TrashIcon(props: IconProps) { return <Icon {...props}><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></Icon>; }
export function LogOutIcon(props: IconProps) { return <Icon {...props}><path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-5" /></Icon>; }
export function ReplyIcon(props: IconProps) { return <Icon {...props}><path d="M20 11.5a7 7 0 0 1-7 7H7l-4 3v-10a7 7 0 0 1 7-7h3" /></Icon>; }
export function ThreadIcon(props: IconProps) { return <Icon {...props}><path d="M5 5h14v10H8l-3 3V5Z" /><path d="M8 9h8M8 12h5" /></Icon>; }
export function EditIcon(props: IconProps) { return <Icon {...props}><path d="m4 16.5-.8 3.3 3.3-.8L18 7.5a2.1 2.1 0 0 0-3-3L4 16.5Z" /><path d="m13.5 6.5 4 4" /></Icon>; }
export function ImagePlusIcon(props: IconProps) { return <Icon {...props}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="m21 15-4-4-7 7M16 4v5M13.5 6.5h5" /></Icon>; }
export function PlusIcon(props: IconProps) { return <Icon {...props}><path d="M12 5v14M5 12h14" /></Icon>; }
export function SendIcon(props: IconProps) { return <Icon {...props}><path d="m21 3-7.2 18-3.8-8L2 9.2 21 3Z" /><path d="M10 13 21 3" /></Icon>; }
export function CloseIcon(props: IconProps) { return <Icon {...props}><path d="m6 6 12 12M18 6 6 18" /></Icon>; }
export function ChevronLeftIcon(props: IconProps) { return <Icon {...props}><path d="m15 18-6-6 6-6" /></Icon>; }
export function ChevronRightIcon(props: IconProps) { return <Icon {...props}><path d="m9 18 6-6-6-6" /></Icon>; }
export function ArrowRightIcon(props: IconProps) { return <Icon {...props}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>; }
export function ArrowDownIcon(props: IconProps) { return <Icon {...props}><path d="M12 4v15M6 13l6 6 6-6" /></Icon>; }
export function RestoreIcon(props: IconProps) { return <Icon {...props}><path d="M4 11a8 8 0 1 1 2.3 5.7M4 5v6h6" /></Icon>; }
export function CheckIcon(props: IconProps) { return <Icon {...props}><path d="m5 12 4 4L19 6" /></Icon>; }
export function LockIcon(props: IconProps) { return <Icon {...props}><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></Icon>; }
export function MailIcon(props: IconProps) { return <Icon {...props}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></Icon>; }
export function FeatherIcon(props: IconProps) { return <Icon {...props}><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" /><line x1="16" x2="2" y1="8" y2="22" /><line x1="17.5" x2="9" y1="15" y2="15" /></Icon>; }

export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button {...props} className={`icon-control ${className}`.trim()} type={props.type ?? "button"} aria-label={label} title={label}>{children}</button>;
}

export function IconLink({ label, children, className = "", ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { label: string; children: ReactNode }) {
  return <a {...props} className={`icon-control ${className}`.trim()} aria-label={label} title={label}>{children}</a>;
}
