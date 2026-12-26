import styles from './styles/Marquee.module.css';

export default function Marquee({ items = [] }) {
  // Triple the items so the loop is seamless
  const repeated = [...items, ...items, ...items];

  return (
    <div className={styles.strip}>
      <div className={styles.track}>
        {repeated.map((item, idx) => (
          <span key={idx} className={styles.item}>
            <span>{item}</span>
            <span className={styles.sep} aria-hidden="true">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}