import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/app/actions";
import {
  ChevronLeftIcon,
  DownloadIcon,
  IconButton,
  IconLink,
  ImagePlusIcon,
  LogOutIcon,
  TrashIcon,
} from "@/components/common/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import styles from "./site-header.module.css";

type SiteHeaderProps = {
  backHref?: string;
  current?: "timeline" | "transfer" | "trash" | "thread";
  showLogout?: boolean;
};

export function SiteHeader({ backHref, current = "timeline", showLogout = true }: SiteHeaderProps) {
  return (
    <header className={`${styles.header}${backHref ? ` ${styles.compact}` : ""}`}>
      {backHref ? (
        <Link
          className={`icon-control ${styles.control}`}
          href={backHref}
          aria-label="返回时间线"
          title="返回时间线"
        >
          <ChevronLeftIcon />
        </Link>
      ) : (
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark}>
            <Image src="/favicon-feather-v1-96.png" alt="" width={38} height={38} priority />
          </span>
          <strong>amoter1.com</strong>
        </Link>
      )}

      <nav className={styles.actions} aria-label="门户导航">
        <ThemeToggle className={styles.control} />
        <Link
          className={`icon-control ${styles.control}`}
          href="/transfer"
          aria-label="图片传输"
          title="图片传输"
          aria-current={current === "transfer" ? "page" : undefined}
        >
          <ImagePlusIcon />
        </Link>
        <IconLink className={styles.control} href="/api/export" label="导出备份">
          <DownloadIcon />
        </IconLink>
        <Link
          className={`icon-control ${styles.control}`}
          href="/trash"
          aria-label="回收站"
          title="回收站"
          aria-current={current === "trash" ? "page" : undefined}
        >
          <TrashIcon />
        </Link>
        {showLogout && (
          <form action={signOut}>
            <IconButton type="submit" className={styles.control} label="退出登录">
              <LogOutIcon />
            </IconButton>
          </form>
        )}
      </nav>
    </header>
  );
}
