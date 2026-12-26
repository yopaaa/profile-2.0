"use client";

import styles from "./styles/Footer.module.css";

export default function Footer({ personal = {} }) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.left}>
          <span className={styles.logo}>
            <span className={styles.logoDot} />
            Linus
          </span>
          <p className={styles.tagline}>
            Building things for the web.<br />
            {personal.location} · {personal.email}
          </p>
        </div>

        <div className={styles.links}>
          <a href="#about" className={styles.link}>About</a>
          <a href="#experience" className={styles.link}>Experience</a>
          <a href="#services" className={styles.link}>Portfolio</a>
          <a
            href={personal?.email ? `mailto:${personal.email}` : "#social"}
            className={styles.link}
          >
            Contact
          </a>
        </div>
      </div>

      <div className={styles.bottom}>
        <span className={styles.copy}>
          © {new Date().getFullYear()} {personal?.name || ""}
        </span>
        <button className={styles.toTop} onClick={scrollToTop} aria-label="Scroll to top">
          ↑
        </button>
      </div>
    </footer>
  );
}