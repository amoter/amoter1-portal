import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Feather,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  MessageCircleReply,
  MessagesSquare,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Sun,
  Trash2,
  X,
} from "lucide-react";

export {
  ArrowDown as ArrowDownIcon,
  ArrowRight as ArrowRightIcon,
  Check as CheckIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Download as DownloadIcon,
  Feather as FeatherIcon,
  ImagePlus as ImagePlusIcon,
  Lock as LockIcon,
  LogOut as LogOutIcon,
  Mail as MailIcon,
  MessageCircleReply as ReplyIcon,
  MessagesSquare as ThreadIcon,
  Moon as MoonIcon,
  Pencil as EditIcon,
  Plus as PlusIcon,
  RotateCcw as RestoreIcon,
  Send as SendIcon,
  Sun as SunIcon,
  Trash2 as TrashIcon,
  X as CloseIcon,
};

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  children: ReactNode;
};

export function IconButton({ label, children, className = "", ...props }: IconButtonProps) {
  return (
    <button
      {...props}
      className={`icon-control ${className}`.trim()}
      type={props.type ?? "button"}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

type IconLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  label: string;
  children: ReactNode;
};

export function IconLink({ label, children, className = "", ...props }: IconLinkProps) {
  return (
    <a {...props} className={`icon-control ${className}`.trim()} aria-label={label} title={label}>
      {children}
    </a>
  );
}
