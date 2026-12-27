import React, {useState} from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Cloud,
  CloudDownload,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  Loader2,
  LogIn,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {useHorizontalSwipe} from '../hooks/useMobileGestures';
import type {CloudUser} from '../services/cloudSync';
import type {
  ExportedVideoRecord,
  LanguageCode,
  SavedProjectSummary,
  StorageUsageInfo,
} from '../types/atlas';
import {getBackgroundById} from '../data/backgrounds';
import {BackgroundThumbnail} from './BackgroundThumbnail';

interface MyWorkScreenProps {
  appLanguage: LanguageCode;
  projects: SavedProjectSummary[];
  exportsHistory: ExportedVideoRecord[];
  storageUsage: StorageUsageInfo;
  storageWarning: string | null;
  onDismissStorageWarning: () => void;
  onOpenProject: (id: string) => void;
  onExportProject: (id: string) => void;
  onRenameProject: (id: string, newTitle: string) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onDeleteExport: (id: string) => Promise<void>;
  onGoCreate: () => void;
  firebaseConfigured?: boolean;
  cloudUser?: CloudUser | null;
  lastCloudSyncAt?: number | null;
  cloudSyncBusy?: boolean;
  cloudSyncStatusMsg?: string | null;
  onSyncNow?: () => Promise<void>;
  onRestoreFromCloud?: () => Promise<void>;
  onSignInGoogle?: () => Promise<void>;
  onOpenSettings?: () => void;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(ts: number, isAr: boolean): string {
  try {
    return new Date(ts).toLocaleDateString(isAr ? 'ar-MA' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export const MyWorkScreen: React.FC<MyWorkScreenProps> = ({
  appLanguage,
  projects,
  exportsHistory,
  storageUsage,
  storageWarning,
  onDismissStorageWarning,
  onOpenProject,
  onExportProject,
  onRenameProject,
  onDeleteProject,
  onDeleteExport,
  onGoCreate,
  firebaseConfigured = false,
  cloudUser = null,
  lastCloudSyncAt = null,
  cloudSyncBusy = false,
  cloudSyncStatusMsg = null,
  onSyncNow,
  onRestoreFromCloud,
  onSignInGoogle,
  onOpenSettings,
}) => {
  const isAr = appLanguage === 'ar' || appLanguage === 'ur';
  const formattedLastSync = lastCloudSyncAt
    ? new Date(lastCloudSyncAt).toLocaleString(isAr ? 'ar-MA' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : isAr
      ? 'لم تتم المزامنة بعد'
      : 'Not synced yet';
  const [activeTab, setActiveTab] = useState<'projects' | 'exports'>('projects');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [confirmDeleteExportId, setConfirmDeleteExportId] = useState<string | null>(null);
  const [previewExport, setPreviewExport] = useState<ExportedVideoRecord | null>(null);

  const storageBarColor =
    storageUsage.percent >= 92
      ? 'bg-red-500'
      : storageUsage.percent >= 75
        ? 'bg-amber-400'
        : 'bg-gradient-to-r from-[#FFC400] to-[#EAB308]';

  const handleStartRename = (p: SavedProjectSummary) => {
    setConfirmDeleteProjectId(null);
    setRenamingId(p.id);
    setRenameValue(p.title);
  };

  const handleSubmitRename = async (id: string) => {
    const clean = renameValue.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    await onRenameProject(id, clean);
    setRenamingId(null);
    setRenameValue('');
  };

  const handleDownloadExport = (item: ExportedVideoRecord) => {
    if (!item.videoUrl) return;
    const a = document.createElement('a');
    a.href = item.videoUrl;
    const safeTitle = (item.title || 'atlas-video').replace(/[^\p{L}\p{N}_-]+/gu, '_');
    a.download = `${safeTitle}.${item.format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const quotaText =
    storageUsage.quotaMB >= 1024
      ? `${(storageUsage.quotaMB / 1024).toFixed(1)} GB`
      : `${storageUsage.quotaMB} MB`;

  const swipeHandlers = useHorizontalSwipe(
    () => setActiveTab((t) => (t === 'projects' ? 'exports' : t)),
    () => setActiveTab((t) => (t === 'exports' ? 'projects' : t)),
  );

  return (
    <div {...swipeHandlers} className="space-y-6 pb-32 md:pb-12">
      {/* Header + Storage Usage Card */}
      <section className="rounded-3xl bg-[#1A1A1A] border border-[#FFC400]/35 p-5 sm:p-6 space-y-4 shadow-xl shadow-black/30">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#2E2A12] border border-[#FFC400]/50 flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5 text-[#FFC400]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white truncate">
                {isAr ? 'أعمالي' : 'My Work'}
              </h1>
              <p className="text-xs sm:text-sm text-[#CCCCCC]">
                {isAr
                  ? 'كل مشاريعك بفيديوهاتها وصورها وصوتها محفوظة محلياً بأمان'
                  : 'All your projects with full videos, photos, and audio saved locally'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoCreate}
            className="min-h-[42px] px-4 rounded-2xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-xs sm:text-sm font-bold flex items-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer shrink-0"
          >
            <Film className="w-4 h-4" />
            <span>{isAr ? 'مشروع جديد' : 'New Project'}</span>
          </button>
        </div>

        {/* Storage Usage Meter */}
        <div className="rounded-2xl bg-[#000000] border border-[#333333] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className="flex items-center gap-2 text-white">
              <HardDrive className="w-4 h-4 text-[#FFC400]" />
              <span>
                {isAr
                  ? `استعملتي ${storageUsage.usedMB} MB من ${quotaText}`
                  : `Used ${storageUsage.usedMB} MB of ${quotaText}`}
              </span>
            </span>
            <span
              className={
                storageUsage.percent >= 92
                  ? 'text-red-400'
                  : storageUsage.percent >= 75
                    ? 'text-amber-300'
                    : 'text-[#FFC400]'
              }
            >
              {storageUsage.percent}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${storageBarColor}`}
              style={{width: `${Math.max(storageUsage.usedMB > 0 ? 2 : 0, storageUsage.percent)}%`}}
            />
          </div>
          {storageUsage.percent >= 85 && (
            <p className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isAr
                  ? 'المساحة قريبة من الامتلاء. احذف بعض المشاريع أو الفيديوهات المصدّرة لتوفير مساحة.'
                  : 'Storage is almost full. Delete unused projects or exported videos to free space.'}
              </span>
            </p>
          )}
        </div>

        {storageWarning && (
          <div className="rounded-2xl bg-red-950/70 border border-red-400/50 px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-100">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <span className="font-semibold">{storageWarning}</span>
            </div>
            <button
              type="button"
              onClick={onDismissStorageWarning}
              className="text-red-200 hover:text-white cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Cloud Backup & Restore Bar (Backup only; IndexedDB stays primary offline storage) */}
        {firebaseConfigured && (
          <div className="rounded-2xl bg-[#000000] border border-[#FFC400]/30 p-3.5 space-y-2.5">
            {!cloudUser ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs text-[#CCCCCC] min-w-0">
                  <Cloud className="w-4 h-4 text-[#FFC400] shrink-0" />
                  <span className="truncate">
                    {isAr
                      ? 'احفظ نسخة احتياطية سحابية لأعمالك حتى لا تفقدها عند تغيير الهاتف'
                      : 'Back up your projects to the cloud so you never lose them on a new phone'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={cloudSyncBusy}
                  onClick={() => void (onSignInGoogle ? onSignInGoogle() : onOpenSettings?.())}
                  className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:brightness-110 shrink-0 disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تسجيل الدخول للمزامنة' : 'Sign In to Sync'}</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FFC400] min-w-0">
                    {cloudSyncBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Cloud className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {isAr
                        ? `آخر مزامنة: ${formattedLastSync}`
                        : `Last sync: ${formattedLastSync}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={cloudSyncBusy}
                      onClick={() => void onSyncNow?.()}
                      className="min-h-[38px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#312252] border border-[#FFC400]/50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncBusy ? 'animate-spin' : ''}`} />
                      <span>{isAr ? 'مزامنة سحابية' : 'Cloud Sync'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={cloudSyncBusy}
                      onClick={() => void onRestoreFromCloud?.()}
                      className="min-h-[38px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#FFC400]/35 border border-[#FFC400]/60 text-[#FFC400] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CloudDownload className="w-3.5 h-3.5" />
                      <span>{isAr ? 'استرجاع أعمالي من السحابة' : 'Restore from Cloud'}</span>
                    </button>
                  </div>
                </div>
                {cloudSyncStatusMsg && (
                  <p className="text-[11px] font-semibold text-[#CCCCCC]">
                    {cloudSyncStatusMsg}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Tabs: Saved Projects | Exported Videos History */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#1A1A1A] border border-[#333333]">
        <button
          type="button"
          onClick={() => setActiveTab('projects')}
          className={`min-h-[48px] px-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'projects'
              ? 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] shadow-md'
              : 'text-[#CCCCCC] hover:text-white'
          }`}
        >
          <FolderOpen className="w-4 h-4 shrink-0" />
          <span className="truncate">{isAr ? `المشاريع (${projects.length})` : `Projects (${projects.length})`}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('exports')}
          className={`min-h-[48px] px-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'exports'
              ? 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] shadow-md'
              : 'text-[#CCCCCC] hover:text-white'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="truncate">{isAr ? `المصدّرة (${exportsHistory.length})` : `Exports (${exportsHistory.length})`}</span>
        </button>
      </div>

      {/* SAVED PROJECTS GRID */}
      {activeTab === 'projects' && (
        <>
          {projects.length === 0 ? (
            <div className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-10 text-center space-y-3">
              <FolderOpen className="w-10 h-10 text-[#FFC400]/70 mx-auto" />
              <p className="text-sm sm:text-base font-bold text-white">
                {isAr ? 'لا توجد مشاريع محفوظة بعد' : 'No saved projects yet'}
              </p>
              <p className="text-xs text-[#CCCCCC]">
                {isAr
                  ? 'ابدأ مشروعاً جديداً وسيُحفظ تلقائياً كل 10 ثوانٍ مع كامل فيديوهاتك وصورك.'
                  : 'Start a new project and it will auto-save every 10 seconds with all media intact.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => {
                const isRenaming = renamingId === p.id;
                const isConfirmDelete = confirmDeleteProjectId === p.id;
                return (
                  <article
                    key={p.id}
                    className="rounded-3xl bg-[#1A1A1A] border border-[#333333] hover:border-[#FFC400]/55 overflow-hidden flex flex-col transition-all"
                  >
                    {/* Thumbnail */}
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      className="relative w-full aspect-video bg-[#000000] overflow-hidden cursor-pointer group"
                    >
                      {p.thumbnailDataUrl ? (
                        <img
                          src={p.thumbnailDataUrl}
                          alt={p.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <BackgroundThumbnail
                          bg={getBackgroundById(p.backgroundId)}
                          alt={p.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                      <span className="absolute bottom-2.5 start-2.5 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-sm text-[11px] font-bold text-white flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#FFC400]" />
                        {formatDuration(p.durationSec)}
                      </span>
                      <span className="absolute bottom-2.5 end-2.5 px-2 py-1 rounded-lg bg-black/75 backdrop-blur-sm text-[11px] font-bold text-[#FFC400]">
                        {p.aspectRatio}
                      </span>
                    </button>

                    {/* Body */}
                    <div className="p-4 flex-1 flex flex-col gap-3">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSubmitRename(p.id);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[#000000] border border-[#FFC400] text-sm text-white outline-none"
                            placeholder={isAr ? 'اكتب اسماً جديداً...' : 'Enter new name...'}
                          />
                          <button
                            type="submit"
                            className="w-9 h-9 rounded-xl bg-[#FFC400] text-[#000000] flex items-center justify-center shrink-0 cursor-pointer"
                            aria-label="Save name"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            className="w-9 h-9 rounded-xl bg-white/10 text-[#CCCCCC] flex items-center justify-center shrink-0 cursor-pointer"
                            aria-label="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </form>
                      ) : (
                        <div className="space-y-1">
                          <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                            {p.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#CCCCCC]">
                            <span>{formatDate(p.updatedAt, isAr)}</span>
                            {p.clipCount > 0 && (
                              <span>
                                {isAr ? `${p.clipCount} مقاطع` : `${p.clipCount} clips`}
                              </span>
                            )}
                            <span>{formatBytes(p.sizeBytes)}</span>
                          </div>
                        </div>
                      )}

                      {/* Confirm Delete Inline */}
                      {isConfirmDelete ? (
                        <div className="mt-auto pt-2 flex items-center gap-2">
                          <span className="text-[11px] font-bold text-red-300 flex-1">
                            {isAr ? 'حذف المشروع نهائياً؟' : 'Delete permanently?'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteProjectId(null);
                              void onDeleteProject(p.id);
                            }}
                            className="min-h-[34px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                          >
                            {isAr ? 'نعم' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProjectId(null)}
                            className="min-h-[34px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        /* 4 Action Buttons: [فتح] [تسمية] [حذف] [تصدير] */
                        <div className="mt-auto grid grid-cols-4 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenProject(p.id)}
                            className="min-h-[38px] px-1 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-[11px] font-bold flex items-center justify-center gap-1 hover:brightness-110 cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{isAr ? 'فتح' : 'Open'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartRename(p)}
                            className="min-h-[38px] px-1 rounded-xl bg-[#000000] border border-[#333333] hover:border-[#FFC400]/60 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0 text-[#FFC400]" />
                            <span className="truncate">{isAr ? 'تسمية' : 'Rename'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(null);
                              setConfirmDeleteProjectId(p.id);
                            }}
                            className="min-h-[38px] px-1 rounded-xl bg-[#000000] border border-[#333333] hover:border-red-400/60 text-red-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{isAr ? 'حذف' : 'Delete'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportProject(p.id)}
                            className="min-h-[38px] px-1 rounded-xl bg-[#2E2A12] border border-[#FFC400]/60 hover:bg-[#FFC400]/35 text-[#FFC400] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{isAr ? 'تصدير' : 'Export'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* EXPORTED VIDEOS HISTORY */}
      {activeTab === 'exports' && (
        <>
          {exportsHistory.length === 0 ? (
            <div className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-10 text-center space-y-3">
              <Download className="w-10 h-10 text-[#FFC400]/70 mx-auto" />
              <p className="text-sm sm:text-base font-bold text-white">
                {isAr ? 'لا توجد فيديوهات مصدّرة بعد' : 'No exported videos yet'}
              </p>
              <p className="text-xs text-[#CCCCCC]">
                {isAr
                  ? 'كل فيديو تصدّره بصيغة MP4 أو WebM سيظهر هنا تلقائياً للمشاهدة والتحميل.'
                  : 'Every MP4 or WebM you export will appear here for playback and download.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {exportsHistory.map((item) => {
                const isConfirmDelete = confirmDeleteExportId === item.id;
                return (
                  <article
                    key={item.id}
                    className="rounded-3xl bg-[#1A1A1A] border border-[#333333] hover:border-[#FFC400]/55 overflow-hidden flex flex-col"
                  >
                    <div className="relative w-full aspect-video bg-[#000000] flex items-center justify-center overflow-hidden">
                      {item.thumbnailDataUrl ? (
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.title}
                          className="w-full h-full object-cover opacity-80"
                        />
                      ) : (
                        <Film className="w-10 h-10 text-[#FFC400]/60" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
                      <span className="absolute top-2.5 start-2.5 px-2.5 py-1 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-extrabold uppercase">
                        {item.format} · {item.resolution}
                      </span>
                      <span className="absolute top-2.5 end-2.5 px-2 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold flex items-center gap-1">
                        {item.hasAudio && <Volume2 className="w-3 h-3 text-[#FFC400]" />}
                        {item.fps} FPS
                      </span>
                      <span className="absolute bottom-2.5 start-2.5 px-2 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#FFC400]" />
                        {formatDuration(item.durationSec)}
                      </span>
                      {item.videoUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewExport(item)}
                          className="absolute w-12 h-12 rounded-full bg-[#FFC400]/90 hover:bg-[#FFC400] text-[#000000] flex items-center justify-center shadow-lg cursor-pointer"
                          aria-label={isAr ? 'تشغيل' : 'Play'}
                        >
                          <Play className="w-5 h-5 fill-current ms-0.5" />
                        </button>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="space-y-1">
                        <h3 className="text-sm font-extrabold text-white truncate">
                          {item.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#CCCCCC]">
                          <span>{formatDate(item.createdAt, isAr)}</span>
                          <span>{formatBytes(item.sizeBytes)}</span>
                        </div>
                      </div>

                      {isConfirmDelete ? (
                        <div className="mt-auto pt-2 flex items-center gap-2">
                          <span className="text-[11px] font-bold text-red-300 flex-1">
                            {isAr ? 'حذف الفيديو؟' : 'Delete video?'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteExportId(null);
                              void onDeleteExport(item.id);
                            }}
                            className="min-h-[34px] px-3 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                          >
                            {isAr ? 'نعم' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExportId(null)}
                            className="min-h-[34px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-auto grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            disabled={!item.videoUrl}
                            onClick={() => setPreviewExport(item)}
                            className="min-h-[38px] px-2 rounded-xl bg-[#2E2A12] border border-[#FFC400]/60 text-[#FFC400] text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تشغيل' : 'Play'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!item.videoUrl}
                            onClick={() => handleDownloadExport(item)}
                            className="min-h-[38px] px-2 rounded-xl bg-[#2E2A12] border border-[#FFC400]/60 text-[#FFC400] text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تحميل' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExportId(item.id)}
                            className="min-h-[38px] px-2 rounded-xl bg-[#000000] border border-[#333333] text-red-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'حذف' : 'Delete'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Inline Video Preview Modal for Exported Videos */}
      {previewExport?.videoUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewExport(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-[#1A1A1A] border border-[#FFC400]/50 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#333333]">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                  {previewExport.title}
                </h3>
                <p className="text-[11px] text-[#CCCCCC]">
                  {previewExport.format.toUpperCase()} · {previewExport.resolution} · {previewExport.fps} FPS · {formatBytes(previewExport.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewExport(null)}
                className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black">
              <video
                src={previewExport.videoUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[65vh] mx-auto"
              />
            </div>
            <div className="p-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadExport(previewExport)}
                className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isAr ? 'تحميل الفيديو' : 'Download Video'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
