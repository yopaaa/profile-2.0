"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  User,
  Zap,
  Briefcase,
  Layers,
  Sparkles,
  Share2,
  Repeat,
  Search,
  FileCode,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  Code,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Pin,
  Upload,
  Pencil,
  GripVertical,
  ArrowDownWideNarrow,
  X,
  Check,
} from "lucide-react";
import styles from "./page.module.css";

const TABS = [
  { id: "personal", label: "Personal Info", icon: User },
  { id: "hero", label: "Hero Section", icon: Zap },
  { id: "experiences", label: "Experiences", icon: Briefcase },
  { id: "projects", label: "Projects", icon: Layers },
  { id: "about", label: "About & Skills", icon: Sparkles },
  { id: "socials", label: "Social Links", icon: Share2 },
  { id: "marquee", label: "Marquee Strip", icon: Repeat },
  { id: "seo", label: "SEO & Metadata", icon: Search },
  { id: "raw", label: "Raw JSON", icon: FileCode },
];

function AdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromUrl = searchParams ? searchParams.get("tab") : null;

  const [data, setData] = useState(null);
  const [initialData, setInitialData] = useState(null);
  const [activeTab, setActiveTab] = useState(tabFromUrl || "personal");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshingCache, setRefreshingCache] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [rawJsonText, setRawJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [uploadingTarget, setUploadingTarget] = useState(null);
  const [draggedProjectIndex, setDraggedProjectIndex] = useState(null);
  const [dragOverProjectIndex, setDragOverProjectIndex] = useState(null);

  // Project Modal State (Tambah & Edit Proyek)
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectModalMode, setProjectModalMode] = useState("add"); // "add" | "edit"
  const [editingProjectIndex, setEditingProjectIndex] = useState(null);
  const [projectFormData, setProjectFormData] = useState({
    id: "",
    tag: "",
    name: "",
    desc: "",
    url: "",
    href: "",
    image: "",
    pinned: false,
  });

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && projectModalOpen) {
        setProjectModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [projectModalOpen]);

  // Sync tab with URL parameter
  useEffect(() => {
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
      if (tabFromUrl === "raw" && data) {
        setRawJsonText(JSON.stringify(data, null, 2));
      }
    }
  }, [tabFromUrl, data]);

  // Load data on mount
  useEffect(() => {
    fetchContent();
  }, []);

  const fetchContent = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/content");
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || errJson.message || "Gagal mengambil data");
      }
      const json = await res.json();
      setData(json.data);
      setInitialData(JSON.stringify(json.data));
      setRawJsonText(JSON.stringify(json.data, null, 2));
    } catch (err) {
      showStatus("error", err.message || "Gagal memuat data dari storage");
    } finally {
      setLoading(false);
    }
  };

  const showStatus = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage(null);
    }, 4000);
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    router.replace(`/admin?tab=${tabId}`, { scroll: false });
    if (tabId === "raw" && data) {
      setRawJsonText(JSON.stringify(data, null, 2));
    }
  };

  const validatePortfolioJson = (parsed) => {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return "Root JSON harus berupa objek {...}.";
    }
    const requiredObjects = ["personal", "hero", "about", "seo"];
    for (const key of requiredObjects) {
      if (!parsed[key] || typeof parsed[key] !== "object" || Array.isArray(parsed[key])) {
        return `Bagian "${key}" wajib ada dan berupa objek {...}.`;
      }
    }
    const requiredArrays = ["experiences", "projects", "socials", "marquee"];
    for (const key of requiredArrays) {
      if (!Array.isArray(parsed[key])) {
        return `Bagian "${key}" wajib ada dan berupa array [...].`;
      }
    }
    return "";
  };

  const handleSave = async (dataToSave = data) => {
    let payload = dataToSave;

    if (activeTab === "raw") {
      try {
        payload = JSON.parse(rawJsonText);
      } catch (err) {
        const msg = `Syntax JSON tidak valid: ${err.message}`;
        setJsonError(err.message);
        showStatus("error", msg);
        return;
      }
    }

    const validationError = validatePortfolioJson(payload);
    if (validationError) {
      setJsonError(validationError);
      showStatus("error", validationError);
      return;
    }

    setJsonError("");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.message || "Gagal menyimpan");
      }
      setData(payload);
      setInitialData(JSON.stringify(payload));
      setRawJsonText(JSON.stringify(payload, null, 2));
      showStatus("success", "✓ Data berhasil disimpan ke object storage!");
    } catch (err) {
      showStatus("error", err.message || "Terjadi kesalahan saat menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const hasUnsavedChanges = initialData && JSON.stringify(data) !== initialData;

  // --- Image Upload Handler ---
  const handleImageUpload = async (e, targetType, projectIndex = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const targetId = projectIndex !== null ? `project-${projectIndex}` : targetType;
    setUploadingTarget(targetId);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append(
        "folder",
        projectIndex !== null || targetType === "modal-project" ? "projects" : "personal"
      );

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.message || "Gagal mengunggah gambar");
      }

      if (targetType === "modal-project") {
        setProjectFormData((prev) => ({ ...prev, image: result.url }));
      } else if (projectIndex !== null) {
        updateProject(projectIndex, "image", result.url);
      } else {
        updatePersonal(targetType, result.url);
      }

      showStatus("success", `✓ Gambar berhasil disimpan ke ${result.url}`);
    } catch (err) {
      showStatus("error", err.message || "Terjadi kesalahan saat upload gambar");
    } finally {
      setUploadingTarget(null);
      e.target.value = "";
    }
  };

  // --- Handlers for Personal ---
  const updatePersonal = (field, value) => {
    setData((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));
  };

  // --- Handlers for Hero ---
  const updateHero = (field, value) => {
    setData((prev) => ({
      ...prev,
      hero: { ...prev.hero, [field]: value },
    }));
  };

  // --- Handlers for Experiences ---
  const updateExperience = (index, field, value) => {
    setData((prev) => {
      const newExp = [...prev.experiences];
      newExp[index] = { ...newExp[index], [field]: value };
      return { ...prev, experiences: newExp };
    });
  };

  const addExperience = () => {
    const newExpItem = {
      company: "Nama Perusahaan / Client",
      role: "Posisi Pekerjaan",
      period: "2024 — Present",
      current: true,
      desc: "Deskripsi tanggung jawab dan pencapaian pekerjaan...",
      tags: ["Next.js", "React", "Node.js"],
    };
    setData((prev) => ({
      ...prev,
      experiences: [newExpItem, ...prev.experiences],
    }));
  };

  const removeExperience = (index) => {
    if (!confirm("Hapus pengalaman kerja ini?")) return;
    setData((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((_, i) => i !== index),
    }));
  };

  // --- Handlers for Projects ---
  const updateProject = (index, field, value) => {
    setData((prev) => {
      const newProjects = [...prev.projects];
      newProjects[index] = { ...newProjects[index], [field]: value };
      return { ...prev, projects: newProjects };
    });
  };

  const handleOpenAddProject = () => {
    // Cari ID terbesar yang ada agar tidak duplikat
    const maxId = (data?.projects || []).reduce((max, proj) => {
      const num = parseInt(proj.id, 10);
      return !isNaN(num) && num > max ? num : max;
    }, 0);
    const nextId = String(maxId + 1).padStart(2, "0");

    setProjectFormData({
      id: nextId,
      tag: "Web App",
      name: "",
      desc: "",
      url: "",
      href: "",
      image: "",
      pinned: false,
    });
    setEditingProjectIndex(null);
    setProjectModalMode("add");
    setProjectModalOpen(true);
  };

  const handleOpenEditProject = (index) => {
    const proj = data.projects[index];
    if (!proj) return;
    setProjectFormData({
      id: proj.id || "",
      tag: proj.tag || "",
      name: proj.name || "",
      desc: proj.desc || "",
      url: proj.url || "",
      href: proj.href || "",
      image: proj.image || "",
      pinned: Boolean(proj.pinned),
    });
    setEditingProjectIndex(index);
    setProjectModalMode("edit");
    setProjectModalOpen(true);
  };

  const handleSaveProjectModal = (e) => {
    if (e) e.preventDefault();
    if (!projectFormData.name.trim()) {
      showStatus("error", "Nama proyek wajib diisi!");
      return;
    }

    // Validasi agar tidak ada nomor ID yang duplikat
    const inputId = projectFormData.id?.trim();
    if (inputId) {
      const isDuplicate = (data?.projects || []).some((p, i) => {
        if (projectModalMode === "edit" && i === editingProjectIndex) return false;
        return p.id && p.id.trim() === inputId;
      });
      if (isDuplicate) {
        showStatus(
          "error",
          `Nomor ID "${inputId}" sudah digunakan oleh proyek lain. Harap gunakan ID yang unik.`
        );
        return;
      }
    }

    if (projectModalMode === "edit" && editingProjectIndex !== null) {
      setData((prev) => {
        const newProjects = [...prev.projects];
        newProjects[editingProjectIndex] = { ...projectFormData };
        return { ...prev, projects: newProjects };
      });
      showStatus("success", `✓ Proyek "${projectFormData.name}" berhasil diperbarui.`);
    } else {
      setData((prev) => ({
        ...prev,
        projects: keepPinnedFirst([{ ...projectFormData }, ...prev.projects]),
      }));
      showStatus("success", `✓ Proyek "${projectFormData.name}" berhasil ditambahkan.`);
    }

    setProjectModalOpen(false);
  };

  const toggleProjectPin = (index, e) => {
    if (e) e.stopPropagation();
    setData((prev) => {
      const newProjects = [...prev.projects];
      const newStatus = !newProjects[index].pinned;
      newProjects[index] = { ...newProjects[index], pinned: newStatus };
      return { ...prev, projects: keepPinnedFirst(newProjects) };
    });
    const projName = data.projects[index]?.name || "Proyek";
    const statusText = !data.projects[index]?.pinned ? "di-pin ke beranda" : "dilepas dari pin";
    showStatus("success", `✓ ${projName} ${statusText}.`);
  };

  const removeProject = (index) => {
    const projName = data.projects[index]?.name || "proyek ini";
    if (!confirm(`Hapus ${projName}?`)) return;
    setData((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== index),
    }));
    showStatus("success", `✓ Proyek berhasil dihapus.`);
  };

  // --- Handlers for About Stats & Skills ---
  const updateStat = (index, field, value) => {
    setData((prev) => {
      const newStats = [...prev.about.stats];
      newStats[index] = { ...newStats[index], [field]: value };
      return { ...prev, about: { ...prev.about, stats: newStats } };
    });
  };

  const addStat = () => {
    setData((prev) => ({
      ...prev,
      about: {
        ...prev.about,
        stats: [
          ...prev.about.stats,
          { num: "10+", label: "Kategori Baru", count: 10, plus: true },
        ],
      },
    }));
  };

  const removeStat = (index) => {
    setData((prev) => ({
      ...prev,
      about: {
        ...prev.about,
        stats: prev.about.stats.filter((_, i) => i !== index),
      },
    }));
  };

  // --- Handlers for Socials ---
  const updateSocial = (index, field, value) => {
    setData((prev) => {
      const newSocials = [...prev.socials];
      newSocials[index] = { ...newSocials[index], [field]: value };
      return { ...prev, socials: newSocials };
    });
  };

  const addSocial = () => {
    setData((prev) => ({
      ...prev,
      socials: [
        ...prev.socials,
        { name: "Platform", handle: "@username", url: "https://...", abbr: "PL" },
      ],
    }));
  };

  const removeSocial = (index) => {
    setData((prev) => ({
      ...prev,
      socials: prev.socials.filter((_, i) => i !== index),
    }));
  };

  // --- Handlers for SEO ---
  const updateSeo = (field, value) => {
    setData((prev) => ({
      ...prev,
      seo: { ...prev.seo, [field]: value },
    }));
  };

  // --- Raw JSON handler ---
  const handleRawJsonChange = (e) => {
    const val = e.target.value;
    setRawJsonText(val);
    try {
      const parsed = JSON.parse(val);
      const validationError = validatePortfolioJson(parsed);
      if (validationError) {
        setJsonError(validationError);
        return;
      }
      setData(parsed);
      setJsonError("");
    } catch (err) {
      setJsonError(err.message);
    }
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(rawJsonText);
      const validationError = validatePortfolioJson(parsed);
      setRawJsonText(JSON.stringify(parsed, null, 2));
      if (validationError) {
        setJsonError(validationError);
        showStatus("error", validationError);
        return;
      }
      setData(parsed);
      setJsonError("");
      showStatus("success", "✓ JSON valid & sudah dirapikan!");
    } catch (err) {
      setJsonError(err.message);
      showStatus("error", `Syntax JSON tidak valid: ${err.message}`);
    }
  };

  const keepPinnedFirst = (list) => [
    ...list.filter((p) => p.pinned),
    ...list.filter((p) => !p.pinned),
  ];

  const handleSortProjectsNewest = () => {
    setData((prev) => {
      const sorted = [...(prev.projects || [])].sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return String(b.id || "").localeCompare(String(a.id || ""), undefined, {
          numeric: true,
        });
      });
      return { ...prev, projects: sorted };
    });
    showStatus("success", "✓ Proyek diurutkan: Pinned di atas, lalu terbaru.");
  };

  const handleProjectDragStart = (index) => {
    setDraggedProjectIndex(index);
  };

  const handleProjectDragOver = (e, index) => {
    e.preventDefault();
    if (dragOverProjectIndex !== index) {
      setDragOverProjectIndex(index);
    }
  };

  const handleProjectDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedProjectIndex === null || draggedProjectIndex === targetIndex) {
      setDraggedProjectIndex(null);
      setDragOverProjectIndex(null);
      return;
    }

    setData((prev) => {
      const list = [...(prev.projects || [])];
      const [moved] = list.splice(draggedProjectIndex, 1);
      list.splice(targetIndex, 0, moved);
      return { ...prev, projects: keepPinnedFirst(list) };
    });

    setDraggedProjectIndex(null);
    setDragOverProjectIndex(null);
  };

  const handleProjectDragEnd = () => {
    setDraggedProjectIndex(null);
    setDragOverProjectIndex(null);
  };

  const handleRefreshCache = async () => {
    setRefreshingCache(true);
    try {
      const res = await fetch("/api/admin/revalidate", { method: "POST" });
      const result = await res.json();
      if (!res.ok && res.status !== 207) {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        throw new Error(result.message || "Gagal me-refresh cache");
      }
      showStatus(
        res.status === 207 ? "error" : "success",
        `✓ ${result.message}`
      );
    } catch (err) {
      showStatus("error", err.message || "Gagal me-refresh cache");
    } finally {
      setRefreshingCache(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner} />
        <p>Memuat data dari <code>object storage</code>...</p>
      </div>
    );
  }

  return (
    <div className={styles.adminWrap}>
      {/* Top sticky header */}
      <header className={styles.topBar}>
        <div className={styles.topBarLeft}>
          <h1 className={styles.pageHeading}>Content Manager</h1>
          <span className={styles.fileBadge}>☁️ S3 / R2 Storage</span>
        </div>

        <div className={styles.topBarRight}>
          {hasUnsavedChanges && (
            <span className={styles.unsavedBadge}>• Perubahan belum disimpan</span>
          )}
          <button
            onClick={handleRefreshCache}
            disabled={refreshingCache || saving}
            className={styles.secondaryBtn || styles.saveBtn}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "6px",
              background: "#1a1a1a",
              color: "#f5f5f5",
              border: "1px solid #2e2e2e",
              fontSize: "13px",
              fontWeight: 500,
            }}
            title="Refresh cache Next.js & Cloudflare Edge"
          >
            <RefreshCw size={15} />
            <span>{refreshingCache ? "Refreshing..." : "Refresh Cache"}</span>
          </button>
          <button
            onClick={() => handleSave()}
            disabled={saving || Boolean(jsonError)}
            className={styles.saveBtn}
          >
            <Save size={15} />
            <span>{saving ? "Menyimpan..." : "Simpan ke Storage"}</span>
          </button>
        </div>
      </header>

      {/* Toast Alert */}
      {statusMessage && (
        <div
          className={`${styles.alert} ${
            statusMessage.type === "success" ? styles.alertSuccess : styles.alertError
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertTriangle size={16} />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}



      {/* Main Tab Content */}
      <div className={styles.tabContentCard}>
        {/* ─── TAB 1: PERSONAL ─── */}
        {activeTab === "personal" && data?.personal && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeader}>
              <h2>Informasi Pribadi</h2>
              <p>Pengaturan nama, role, lokasi, email, foto avatar, dan bio.</p>
            </div>

            <div className={styles.formGrid2}>
              <div className={styles.fieldGroup}>
                <label>Nama Lengkap</label>
                <input
                  type="text"
                  value={data.personal.name || ""}
                  onChange={(e) => updatePersonal("name", e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label>Nama Panggilan (Short Name)</label>
                <input
                  type="text"
                  value={data.personal.shortName || ""}
                  onChange={(e) => updatePersonal("shortName", e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label>Role / Pekerjaan Utama</label>
                <input
                  type="text"
                  value={data.personal.role || ""}
                  onChange={(e) => updatePersonal("role", e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label>Lokasi</label>
                <input
                  type="text"
                  value={data.personal.location || ""}
                  onChange={(e) => updatePersonal("location", e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label>Email Kontak</label>
              <input
                type="email"
                value={data.personal.email || ""}
                onChange={(e) => updatePersonal("email", e.target.value)}
              />
            </div>

            <div className={styles.formGrid2}>
              <div className={styles.uploadFieldWrap}>
                <label>Foto Avatar Utama (PNG Transparan)</label>
                <label
                  className={`${styles.uploadPickerCard} ${
                    uploadingTarget === "avatar" ? styles.uploadBtnDisabled : ""
                  }`}
                >
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className={styles.hiddenFileInput}
                    disabled={uploadingTarget === "avatar"}
                    onChange={(e) => handleImageUpload(e, "avatar")}
                  />
                  {data.personal.avatar ? (
                    <img
                      src={data.personal.avatar}
                      alt="Avatar Preview"
                      className={styles.uploadPickerPreview}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className={styles.uploadPreviewEmpty}>No Image</span>
                  )}
                  <span className={styles.uploadPickerMeta}>
                    <Upload size={14} />
                    <span>
                      {uploadingTarget === "avatar"
                        ? "Mengunggah..."
                        : "Klik kotak ini untuk pilih foto"}
                    </span>
                  </span>
                  <span className={styles.uploadPickerHint}>
                    PNG/JPG/WEBP/GIF · disimpan ke R2 / S3 Storage
                  </span>
                </label>
                <input
                  type="text"
                  className={styles.uploadUrlInput}
                  placeholder="/images/yopa.png atau URL gambar"
                  value={data.personal.avatar || ""}
                  onChange={(e) => updatePersonal("avatar", e.target.value)}
                />
              </div>

              <div className={styles.uploadFieldWrap}>
                <label>Foto Fallback (JPEG)</label>
                <label
                  className={`${styles.uploadPickerCard} ${
                    uploadingTarget === "fallbackAvatar" ? styles.uploadBtnDisabled : ""
                  }`}
                >
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className={styles.hiddenFileInput}
                    disabled={uploadingTarget === "fallbackAvatar"}
                    onChange={(e) => handleImageUpload(e, "fallbackAvatar")}
                  />
                  {data.personal.fallbackAvatar ? (
                    <img
                      src={data.personal.fallbackAvatar}
                      alt="Fallback Preview"
                      className={styles.uploadPickerPreview}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className={styles.uploadPreviewEmpty}>No Image</span>
                  )}
                  <span className={styles.uploadPickerMeta}>
                    <Upload size={14} />
                    <span>
                      {uploadingTarget === "fallbackAvatar"
                        ? "Mengunggah..."
                        : "Klik kotak ini untuk pilih foto"}
                    </span>
                  </span>
                  <span className={styles.uploadPickerHint}>
                    PNG/JPG/WEBP/GIF · disimpan ke R2 / S3 Storage
                  </span>
                </label>
                <input
                  type="text"
                  className={styles.uploadUrlInput}
                  placeholder="/images/yopa.jpeg atau URL gambar"
                  value={data.personal.fallbackAvatar || ""}
                  onChange={(e) => updatePersonal("fallbackAvatar", e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label>Bio Singkat (Hero Section)</label>
              <textarea
                rows={3}
                value={data.personal.bio || ""}
                onChange={(e) => updatePersonal("bio", e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label>Bio Lengkap (About Section)</label>
              <textarea
                rows={4}
                value={data.personal.aboutBio || ""}
                onChange={(e) => updatePersonal("aboutBio", e.target.value)}
              />
            </div>
          </div>
        )}

        {/* ─── TAB 2: HERO ─── */}
        {activeTab === "hero" && data?.hero && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeader}>
              <h2>Hero Section</h2>
              <p>Konfigurasi teks besar, baris teks berjalan di belakang foto, dan tags.</p>
            </div>

            <div className={styles.formGrid2}>
              <div className={styles.fieldGroup}>
                <label>Nama Depan (Judul Besar)</label>
                <input
                  type="text"
                  placeholder="Contoh: Yopa"
                  value={data.hero.nameFirst || ""}
                  onChange={(e) => updateHero("nameFirst", e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label>Nama Belakang (Aksen Kuning)</label>
                <input
                  type="text"
                  placeholder="Contoh: Pitra R."
                  value={data.hero.nameLast || ""}
                  onChange={(e) => updateHero("nameLast", e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label>Teks Berjalan Baris 1 (Bergerak ke Kiri - pisahkan dengan koma)</label>
              <input
                type="text"
                value={(data.hero.marqueeLine1 || []).join(", ")}
                onChange={(e) =>
                  updateHero(
                    "marqueeLine1",
                    e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                  )
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label>Teks Berjalan Baris 2 (Bergerak ke Kanan - Outlined - pisahkan dengan koma)</label>
              <input
                type="text"
                value={(data.hero.marqueeLine2 || []).join(", ")}
                onChange={(e) =>
                  updateHero(
                    "marqueeLine2",
                    e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                  )
                }
              />
            </div>
          </div>
        )}

        {/* ─── TAB 3: EXPERIENCES ─── */}
        {activeTab === "experiences" && data?.experiences && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeaderBetween}>
              <div>
                <h2>Riwayat Pengalaman (Timeline)</h2>
                <p>Tambah, ubah, atau hapus item riwayat pekerjaan pada timeline.</p>
              </div>
              <button onClick={addExperience} className={styles.addBtn}>
                <Plus size={14} />
                <span>Tambah Pengalaman</span>
              </button>
            </div>

            <div className={styles.itemsList}>
              {data.experiences.map((exp, index) => (
                <div key={index} className={styles.cardItem}>
                  <div className={styles.cardItemHeader}>
                    <div className={styles.cardItemTitle}>
                      <span className={styles.itemBadge}>#{index + 1}</span>
                      <strong>{exp.role || "Role"}</strong> — {exp.company || "Perusahaan"}
                    </div>
                    <button
                      onClick={() => removeExperience(index)}
                      className={styles.deleteBtn}
                    >
                      <Trash2 size={13} />
                      <span>Hapus</span>
                    </button>
                  </div>

                  <div className={styles.formGrid2}>
                    <div className={styles.fieldGroup}>
                      <label>Nama Perusahaan / Organisasi</label>
                      <input
                        type="text"
                        value={exp.company || ""}
                        onChange={(e) => updateExperience(index, "company", e.target.value)}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Posisi / Role</label>
                      <input
                        type="text"
                        value={exp.role || ""}
                        onChange={(e) => updateExperience(index, "role", e.target.value)}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Periode Waktu</label>
                      <input
                        type="text"
                        value={exp.period || ""}
                        onChange={(e) => updateExperience(index, "period", e.target.value)}
                      />
                    </div>

                    <div className={styles.fieldGroupCheckbox}>
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(exp.current)}
                          onChange={(e) =>
                            updateExperience(index, "current", e.target.checked)
                          }
                        />
                        <span>Pekerjaan Saat Ini (Badge "Current" & Dot Berkedip)</span>
                      </label>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Deskripsi Tanggung Jawab & Pekerjaan</label>
                    <textarea
                      rows={2}
                      value={exp.desc || ""}
                      onChange={(e) => updateExperience(index, "desc", e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Tags Teknologi (pisahkan dengan koma)</label>
                    <input
                      type="text"
                      value={(exp.tags || []).join(", ")}
                      onChange={(e) =>
                        updateExperience(
                          index,
                          "tags",
                          e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── TAB 4: PROJECTS ─── */}
        {activeTab === "projects" && data?.projects && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeaderBetween}>
              <div>
                <h2>Daftar Proyek (Portfolio)</h2>
                <p>
                  Drag & drop kartu untuk mengatur urutan ({data.projects.length} proyek). Proyek yang di-pin selalu tetap di atas dan urutannya sama dengan halaman <code>/projects</code>.
                </p>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleSortProjectsNewest}
                  className={styles.formatBtn}
                  title="Urutkan dari ID terbaru (Pinned tetap di atas)"
                >
                  <ArrowDownWideNarrow size={14} />
                  <span>Urutkan Terbaru</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddProject}
                  className={styles.addBtn}
                >
                  <Plus size={14} />
                  <span>Tambah Proyek Baru</span>
                </button>
              </div>
            </div>

            {/* Grid of project cards */}
            {data.projects.length === 0 ? (
              <div className={styles.emptyProjectsState}>
                <p>Belum ada proyek yang ditambahkan.</p>
                <button
                  type="button"
                  onClick={handleOpenAddProject}
                  className={styles.addBtn}
                  style={{ marginTop: "14px" }}
                >
                  <Plus size={14} />
                  <span>Tambah Proyek Pertama</span>
                </button>
              </div>
            ) : (
              <div className={styles.projectGridAdmin}>
                {data.projects.map((proj, index) => (
                  <div
                    key={proj.id ? `${proj.id}-${index}` : `admin-proj-${index}`}
                    draggable
                    onDragStart={() => handleProjectDragStart(index)}
                    onDragOver={(e) => handleProjectDragOver(e, index)}
                    onDrop={(e) => handleProjectDrop(e, index)}
                    onDragEnd={handleProjectDragEnd}
                    className={`${styles.adminProjectCard} ${
                      draggedProjectIndex === index ? styles.adminProjectCardDragging : ""
                    } ${
                      dragOverProjectIndex === index && draggedProjectIndex !== index
                        ? styles.adminProjectCardDragOver
                        : ""
                    }`}
                    title="Tarik untuk mengubah urutan proyek"
                  >
                    {/* Image Thumbnail & Badges */}
                    <div className={styles.adminProjectCardImgWrap}>
                      {proj.image ? (
                        <img
                          src={proj.image}
                          alt={proj.name}
                          className={styles.adminProjectCardImg}
                          draggable={false}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                      <div className={styles.adminProjectCardOverlay} />

                      {/* Top Badges */}
                      <div className={styles.adminProjectCardBadgeGroup}>
                        <span className={styles.adminProjectDragHandle} title="Tarik untuk ubah urutan">
                          <GripVertical size={12} />
                        </span>
                        <span className={styles.adminProjectCardId}>
                          #{proj.id || index + 1}
                        </span>
                        {proj.pinned && (
                          <span className={styles.adminProjectCardPinnedBadge}>
                            <Pin size={10} />
                            <span>Pinned</span>
                          </span>
                        )}
                      </div>

                      {/* Bottom Tag */}
                      {proj.tag && (
                        <span className={styles.adminProjectCardTagBadge}>
                          {proj.tag}
                        </span>
                      )}
                    </div>

                    {/* Card Content */}
                    <div className={styles.adminProjectCardBody}>
                      <h3
                        className={styles.adminProjectCardTitle}
                        title={proj.name}
                      >
                        {proj.name || "Tanpa Judul"}
                      </h3>
                      <p className={styles.adminProjectCardDesc}>
                        {proj.desc || "Tidak ada deskripsi proyek."}
                      </p>

                      <div className={styles.adminProjectCardMeta}>
                        <span className={styles.adminProjectCardUrl}>
                          {proj.url || proj.href || "—"}
                        </span>
                      </div>

                      {/* Card Action Buttons */}
                      <div className={styles.adminProjectCardActions}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditProject(index)}
                          className={styles.adminCardBtnEdit}
                          title="Edit Proyek di Modal"
                        >
                          <Pencil size={12} />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => toggleProjectPin(index, e)}
                          className={`${styles.adminCardBtnPin} ${
                            proj.pinned ? styles.adminCardBtnPinActive : ""
                          }`}
                          title={
                            proj.pinned
                              ? "Lepas Pin dari Beranda"
                              : "Pin ke Halaman Utama"
                          }
                        >
                          <Pin size={12} />
                          <span>{proj.pinned ? "Pinned" : "Pin"}</span>
                        </button>

                        {proj.href && (
                          <a
                            href={proj.href}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.adminCardBtnLink}
                            title="Buka Link Proyek"
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => removeProject(index)}
                          className={styles.adminCardBtnDelete}
                          title="Hapus Proyek"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 5: ABOUT & SKILLS ─── */}
        {activeTab === "about" && data?.about && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeader}>
              <h2>Statistik & Keahlian</h2>
              <p>Kelola 4 angka statistik dan daftar keahlian pada section About.</p>
            </div>

            <div className={styles.subSection}>
              <div className={styles.sectionHeaderBetween}>
                <h3>Angka Statistik</h3>
                <button onClick={addStat} className={styles.addBtnSmall}>
                  <Plus size={12} />
                  <span>Tambah Stat</span>
                </button>
              </div>

              <div className={styles.statsGrid}>
                {data.about.stats.map((stat, index) => (
                  <div key={index} className={styles.statEditorCard}>
                    <div className={styles.statEditorHeader}>
                      <span>Stat #{index + 1}</span>
                      <button
                        onClick={() => removeStat(index)}
                        className={styles.deleteTextBtn}
                        aria-label="Hapus stat"
                      >
                        ✕
                      </button>
                    </div>
                    <div className={styles.fieldGroup}>
                      <label>Angka Tampilan (ex: 4+, 99%)</label>
                      <input
                        type="text"
                        value={stat.num || ""}
                        onChange={(e) => updateStat(index, "num", e.target.value)}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label>Label</label>
                      <input
                        type="text"
                        value={stat.label || ""}
                        onChange={(e) => updateStat(index, "label", e.target.value)}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label>Nilai Target Animasi (Angka Bulat)</label>
                      <input
                        type="number"
                        value={stat.count || 0}
                        onChange={(e) =>
                          updateStat(index, "count", parseInt(e.target.value) || 0)
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.subSection}>
              <h3>Daftar Skills (Pill Chips)</h3>
              <p className={styles.fieldHint}>
                Pisahkan dengan koma untuk memperbarui daftar keahlian.
              </p>
              <textarea
                rows={3}
                value={(data.about.skills || []).join(", ")}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    about: {
                      ...prev.about,
                      skills: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                  }))
                }
              />
              <div className={styles.chipPreview}>
                {(data.about.skills || []).map((skill, i) => (
                  <span key={i} className={styles.skillChip}>
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 6: SOCIALS ─── */}
        {activeTab === "socials" && data?.socials && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeaderBetween}>
              <div>
                <h2>Media Sosial & Kontak</h2>
                <p>Kelola link profil media sosial Anda.</p>
              </div>
              <button onClick={addSocial} className={styles.addBtn}>
                <Plus size={14} />
                <span>Tambah Sosial</span>
              </button>
            </div>

            <div className={styles.itemsList}>
              {data.socials.map((soc, index) => (
                <div key={index} className={styles.cardItem}>
                  <div className={styles.cardItemHeader}>
                    <div className={styles.cardItemTitle}>
                      <span className={styles.itemBadge}>{soc.abbr || "SO"}</span>
                      <strong>{soc.name}</strong> ({soc.handle})
                    </div>
                    <button
                      onClick={() => removeSocial(index)}
                      className={styles.deleteBtn}
                    >
                      <Trash2 size={13} />
                      <span>Hapus</span>
                    </button>
                  </div>

                  <div className={styles.formGrid4}>
                    <div className={styles.fieldGroup}>
                      <label>Platform Name</label>
                      <input
                        type="text"
                        value={soc.name || ""}
                        onChange={(e) => updateSocial(index, "name", e.target.value)}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label>Singkatan (Abbr)</label>
                      <input
                        type="text"
                        value={soc.abbr || ""}
                        onChange={(e) => updateSocial(index, "abbr", e.target.value)}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label>Handle / Username</label>
                      <input
                        type="text"
                        value={soc.handle || ""}
                        onChange={(e) => updateSocial(index, "handle", e.target.value)}
                      />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label>URL Profil</label>
                      <input
                        type="text"
                        value={soc.url || ""}
                        onChange={(e) => updateSocial(index, "url", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── TAB 7: MARQUEE ─── */}
        {activeTab === "marquee" && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeader}>
              <h2>Pita Marquee Berjalan</h2>
              <p>Teks teknologi yang berjalan horizontal di tengah halaman (pisahkan dengan koma).</p>
            </div>

            <div className={styles.fieldGroup}>
              <label>Daftar Teknologi Marquee</label>
              <textarea
                rows={3}
                value={(data.marquee || []).join(", ")}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    marquee: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
              />
            </div>

            <div className={styles.chipPreview}>
              {(data.marquee || []).map((item, i) => (
                <span key={i} className={styles.marqueeChip}>
                  {item} ✦
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ─── TAB 8: SEO ─── */}
        {activeTab === "seo" && data?.seo && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeader}>
              <h2>SEO & Metadata Mesin Pencari</h2>
              <p>Optimasi judul, deskripsi, kata kunci, dan OpenGraph preview untuk Googlebot.</p>
            </div>

            <div className={styles.formGrid2}>
              <div className={styles.fieldGroup}>
                <label>Website URL (Canonical Base)</label>
                <input
                  type="text"
                  value={data.seo.siteUrl || ""}
                  onChange={(e) => updateSeo("siteUrl", e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label>Penulis (Author)</label>
                <input
                  type="text"
                  value={data.seo.author || ""}
                  onChange={(e) => updateSeo("author", e.target.value)}
                />
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label>Meta Title (Judul Tab Browser & Google Search)</label>
              <input
                type="text"
                value={data.seo.title || ""}
                onChange={(e) => updateSeo("title", e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label>Meta Description (Deskripsi di Hasil Pencarian)</label>
              <textarea
                rows={3}
                value={data.seo.description || ""}
                onChange={(e) => updateSeo("description", e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label>Keywords (Kata Kunci - pisahkan dengan koma)</label>
              <input
                type="text"
                value={(data.seo.keywords || []).join(", ")}
                onChange={(e) =>
                  updateSeo(
                    "keywords",
                    e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                  )
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label>OpenGraph Image Preview</label>
              <input
                type="text"
                value={data.seo.ogImage || ""}
                onChange={(e) => updateSeo("ogImage", e.target.value)}
              />
            </div>
          </div>
        )}

        {/* ─── TAB 9: RAW JSON EDITOR ─── */}
        {activeTab === "raw" && (
          <div className={styles.sectionForm}>
            <div className={styles.sectionHeaderBetween}>
              <div>
                <h2>Raw JSON Editor</h2>
                <p>Edit langsung struktur objek <code>data.json</code> di object storage.</p>
              </div>
              <div className={styles.rawJsonActions}>
                {jsonError ? (
                  <span className={styles.jsonErrorBadge}>⚠ Invalid JSON</span>
                ) : (
                  <span className={styles.jsonValidBadge}>✓ JSON Valid</span>
                )}
                <button onClick={handleFormatJson} className={styles.formatBtn}>
                  <Code size={14} />
                  <span>Format & Validasi JSON</span>
                </button>
              </div>
            </div>

            {jsonError && (
              <div className={styles.jsonErrorBadge}>
                ⚠️ Validasi Error: {jsonError}
              </div>
            )}

            <textarea
              className={styles.rawJsonTextarea}
              rows={24}
              value={rawJsonText}
              onChange={handleRawJsonChange}
              spellCheck={false}
            />
          </div>
        )}
      </div>

      {/* ─── MODAL POPUP: TAMBAH / EDIT PROYEK ─── */}
      {projectModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => setProjectModalOpen(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className={styles.modalHeader}>
              <div className={styles.modalTitle}>
                <Layers size={18} color="var(--accent, #e8ff5a)" />
                <h3>
                  {projectModalMode === "edit"
                    ? `Edit Proyek #${projectFormData.id || ""}`
                    : "Tambah Proyek Baru"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                className={styles.modalCloseBtn}
                aria-label="Tutup Modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveProjectModal}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label>Nomor Urut ID</label>
                    <input
                      type="text"
                      placeholder="01"
                      value={projectFormData.id}
                      onChange={(e) =>
                        setProjectFormData({
                          ...projectFormData,
                          id: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Kategori / Tag</label>
                    <input
                      type="text"
                      placeholder="Web App, IoT Integration"
                      value={projectFormData.tag}
                      onChange={(e) =>
                        setProjectFormData({
                          ...projectFormData,
                          tag: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label>Nama Proyek *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: PH Monitor — Admin Dashboard"
                    value={projectFormData.name}
                    onChange={(e) =>
                      setProjectFormData({
                        ...projectFormData,
                        name: e.target.value,
                      })
                    }
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label>Deskripsi Proyek</label>
                  <textarea
                    rows={3}
                    placeholder="Tuliskan gambaran umum, fungsionalitas, atau teknologi proyek..."
                    value={projectFormData.desc}
                    onChange={(e) =>
                      setProjectFormData({
                        ...projectFormData,
                        desc: e.target.value,
                      })
                    }
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label>Teks Display URL</label>
                    <input
                      type="text"
                      placeholder="ph-monitor.nlabs.id/admin"
                      value={projectFormData.url}
                      onChange={(e) =>
                        setProjectFormData({
                          ...projectFormData,
                          url: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Link Target (Href)</label>
                    <input
                      type="text"
                      placeholder="https://ph-monitor.nlabs.id/admin"
                      value={projectFormData.href}
                      onChange={(e) =>
                        setProjectFormData({
                          ...projectFormData,
                          href: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                {/* Upload Image in Modal */}
                <div className={styles.uploadFieldWrap}>
                  <label>Gambar Preview Proyek (16:9 / 16:10)</label>
                  <div className={styles.uploadRow}>
                    <div
                      className={styles.uploadPreviewBox}
                      style={{ width: "100px", height: "64px" }}
                    >
                      {projectFormData.image ? (
                        <img
                          src={projectFormData.image}
                          alt="Preview"
                          className={styles.uploadPreviewImg}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <span className={styles.uploadPreviewEmpty}>
                          No Preview
                        </span>
                      )}
                    </div>
                    <div className={styles.uploadInputWrap}>
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          alignItems: "center",
                        }}
                      >
                        <input
                          type="text"
                          placeholder="/images/projects/nama-gambar.png"
                          value={projectFormData.image}
                          onChange={(e) =>
                            setProjectFormData({
                              ...projectFormData,
                              image: e.target.value,
                            })
                          }
                          style={{ flex: 1 }}
                        />
                        <label
                          className={`${styles.uploadBtn} ${
                            uploadingTarget === "modal-project"
                              ? styles.uploadBtnDisabled
                              : ""
                          }`}
                        >
                          <Upload size={13} />
                          <span>
                            {uploadingTarget === "modal-project"
                              ? "Mengunggah..."
                              : "Upload Gambar"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className={styles.hiddenFileInput}
                            disabled={uploadingTarget === "modal-project"}
                            onChange={(e) =>
                              handleImageUpload(e, "modal-project")
                            }
                          />
                        </label>
                      </div>
                      <span className={styles.fieldHint}>
                        Tersimpan otomatis ke folder /public/images/projects/
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pin Checkbox */}
                <div
                  className={styles.fieldGroupCheckbox}
                  style={{
                    marginTop: "4px",
                    padding: "12px 14px",
                    background: "#161616",
                    borderRadius: "8px",
                    border: "1px solid #222",
                  }}
                >
                  <label style={{ cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(projectFormData.pinned)}
                      onChange={(e) =>
                        setProjectFormData({
                          ...projectFormData,
                          pinned: e.target.checked,
                        })
                      }
                    />
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <Pin
                        size={14}
                        color={
                          projectFormData.pinned
                            ? "var(--accent, #e8ff5a)"
                            : "#666"
                        }
                      />
                      <span>
                        Pin ke Halaman Utama (Tampilkan di Beranda — Prioritas Max 3 Proyek)
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              {/* Modal Footer */}
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(false)}
                  className={styles.modalCancelBtn}
                >
                  Batal
                </button>
                <button type="submit" className={styles.modalSubmitBtn}>
                  <Check size={14} />
                  <span>
                    {projectModalMode === "edit"
                      ? "Perbarui Proyek"
                      : "Tambahkan Proyek"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>Memuat Panel Admin...</p>
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}