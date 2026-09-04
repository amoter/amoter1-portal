import Image from "next/image";
import styles from "./personal-avatar.module.css";

type PersonalAvatarProps = {
  size?: "small" | "large";
  decorative?: boolean;
};

export function PersonalAvatar({ size = "small", decorative = true }: PersonalAvatarProps) {
  return (
    <span className={`${styles.avatar} ${styles[size]}`} aria-hidden={decorative || undefined}>
      <span className={styles.image}>
        <Image
          src="/avatar.jpg"
          alt={decorative ? "" : "amoter"}
          fill
          sizes={size === "large" ? "64px" : "36px"}
          priority={size === "large"}
        />
      </span>
    </span>
  );
}
