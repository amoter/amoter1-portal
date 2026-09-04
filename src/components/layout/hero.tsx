import styles from "./hero.module.css";

export function Hero() {
  return (
    <section className={styles.hero}>
      <p className={styles.eyebrow}>TRACES IN SNOW</p>
      <h1 className={styles.title}>
        <span>人生到处知何似</span>
        <span>应似飞鸿踏雪泥</span>
      </h1>
      <p className={styles.subtitle}>
        <span>泥上偶然留指爪</span>
        <span>鸿飞那复计东西</span>
      </p>
    </section>
  );
}
