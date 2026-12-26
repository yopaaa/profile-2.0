"use client";

import { useState, useEffect } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  User,
  Mail,
  Info,
} from "lucide-react";
import styles from "./settings.module.css";

export default function SettingsPage() {
  const [account, setAccount] = useState({ name: "", email: "", role: "admin" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchAccount();
  }, []);

  const fetchAccount = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/account");
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        throw new Error("Gagal memuat info akun");
      }
      const data = await res.json();
      if (data.account) {
        setAccount({
          name: data.account.name || "",
          email: data.account.email || "",
          role: data.account.role || "admin",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner} />
        <p>Memuat pengaturan akun...</p>
      </div>
    );
  }

  return (
    <div className={styles.settingsWrap}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Account Settings</h1>
          <p className={styles.subtitle}>
            Kredensial login admin kini dikelola melalui environment variables.
          </p>
        </div>
      </header>

      {error && (
        <div className={`${styles.alert} ${styles.alertError}`}>
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.form}>
          <div className={styles.sectionTitle}>
            <div className={styles.sectionTitleHeader}>
              <ShieldCheck size={18} color="var(--accent, #e8ff5a)" />
              <h3>Profil Administrator (Read-Only)</h3>
            </div>
            <p>
              Untuk mengubah nama, email, atau password admin, perbarui nilai{" "}
              <code>ADMIN_NAME</code>, <code>ADMIN_EMAIL</code>, dan{" "}
              <code>ADMIN_PASSWORD_HASH</code> pada file <code>.env.local</code>{" "}
              atau dashboard hosting lalu restart aplikasi.
            </p>
          </div>

          <div className={styles.fieldGroup}>
            <label>
              <User size={14} style={{ display: "inline", marginRight: 6 }} />
              Nama Admin
            </label>
            <input type="text" value={account.name} readOnly disabled />
          </div>

          <div className={styles.fieldGroup}>
            <label>
              <Mail size={14} style={{ display: "inline", marginRight: 6 }} />
              Email Login
            </label>
            <input type="email" value={account.email} readOnly disabled />
          </div>

          <div className={styles.divider} />

          <div className={styles.alert}>
            <Info size={16} />
            <span>
              Generate hash bcrypt baru dengan:{" "}
              <code>
                node -e &quot;require(&apos;bcryptjs&apos;).hash(&apos;password-baru&apos;, 10).then(console.log)&quot;
              </code>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
