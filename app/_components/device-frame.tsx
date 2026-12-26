import type { ReactNode } from "react";
import styles from "./device-frame.module.css";

export default function DeviceFrame({
  children,
  className = "",
  tablet = false,
}: {
  children: ReactNode;
  className?: string;
  tablet?: boolean;
}) {
  return (
    <div className={`${styles.device} ${tablet ? styles.tablet : ""} ${className}`}>
      <div className={styles.screen}>
        {!tablet && (
          <svg aria-hidden="true" viewBox="0 0 360 42" className={styles.status}>
            <text x="23" y="28" fontSize="15" fontWeight="600">9:41</text>
            <circle cx="180" cy="22" r="8" fill="#0b0b0c" />
            <circle cx="181" cy="21" r="3" fill="#222734" />
            <path d="M270 27v-3m4 3v-6m4 6v-9m4 9V15" stroke="currentColor" strokeWidth="2.8" />
            <path d="M289 18q9-8 18 0l-9 10z" />
            <rect x="313" y="16" width="20" height="10" rx="2" fill="none" stroke="currentColor" />
            <rect x="315" y="18" width="16" height="6" rx="1" />
            <path d="M335 19v4" stroke="currentColor" strokeWidth="2" />
          </svg>
        )}
        <div className={styles.capture}>{children}</div>
      </div>
    </div>
  );
}
