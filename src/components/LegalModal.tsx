import React, {useEffect, useState} from 'react';
import {AlertTriangle, CheckCircle2, FileText, Mail, ShieldCheck, Trash2, X} from 'lucide-react';
import {getLegalCopy, type LegalTab} from '../data/legalContent';
import {useSwipeSheet} from '../hooks/useMobileGestures';
import type {LanguageCode} from '../types/atlas';

interface LegalModalProps {
  open: boolean;
  initialTab?: LegalTab;
  appLanguage: LanguageCode;
  onClose: () => void;
  onDeleteAllData: () => Promise<{ok: boolean; error?: string}>;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  open,
  initialTab = 'privacy',
  appLanguage,
  onClose,
  onDeleteAllData,
}) => {
  const copy = getLegalCopy(appLanguage);
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletedDone, setDeletedDone] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setConfirmingDelete(false);
      setDeleting(false);
      setDeletedDone(false);
      setDeleteError(null);
    }
  }, [open, initialTab]);

  const swipe = useSwipeSheet(onClose);

  if (!open) return null;

  const isRTL = appLanguage === 'ar' || appLanguage === 'ur';

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await onDeleteAllData();
      if (result.ok) {
        setDeletedDone(true);
        setConfirmingDelete(false);
      } else {
        setDeleteError(result.error || 'Unknown error');
      }
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={swipe.sheetStyle}
        className="w-full sm:max-w-2xl bg-[#1A1A1A] border border-[#FFC400]/35 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] pb-safe flex flex-col overflow-hidden"
      >
        {/* Mobile swipe-down grabber */}
        <div
          {...swipe.handleProps}
          className="sm:hidden pt-3 pb-2 flex justify-center touch-none cursor-grab"
        >
          <div className="w-12 h-1.5 rounded-full bg-white/30" />
        </div>

        {/* Header */}
        <div
          {...swipe.handleProps}
          className="flex items-center justify-between px-5 py-3.5 border-b border-[#333333] touch-none"
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#FFC400] shrink-0" />
              <span className="truncate">{copy.modalTitle}</span>
            </h2>
            <p className="text-xs text-[#CCCCCC] mt-0.5">{copy.effectiveDate}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label={copy.closeBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-[#333333] bg-[#000000]">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {id: 'privacy' as LegalTab, icon: ShieldCheck, label: copy.tabs.privacy},
                {id: 'terms' as LegalTab, icon: FileText, label: copy.tabs.terms},
                {id: 'delete-data' as LegalTab, icon: Trash2, label: copy.tabs['delete-data']},
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              const isDanger = tab.id === 'delete-data';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setConfirmingDelete(false);
                    setDeleteError(null);
                  }}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    selected
                      ? isDanger
                        ? 'bg-red-500/20 border-red-400/60 text-red-200'
                        : 'bg-[#2E2A12] border-[#FFC400] text-white'
                      : 'bg-[#1A1A1A] border-[#333333] text-[#CCCCCC] hover:border-white/25'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              {copy.privacySections.map((sec) => (
                <section
                  key={sec.heading}
                  className="rounded-2xl bg-[#000000] border border-[#333333] p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-[#FFC400]">{sec.heading}</h3>
                  <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed">{sec.body}</p>
                </section>
              ))}
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4">
              {copy.termsSections.map((sec) => (
                <section
                  key={sec.heading}
                  className="rounded-2xl bg-[#000000] border border-[#333333] p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-[#FFC400]">{sec.heading}</h3>
                  <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed">{sec.body}</p>
                </section>
              ))}
            </div>
          )}

          {activeTab === 'delete-data' && (
            <div className="space-y-4">
              {deletedDone ? (
                <div className="rounded-2xl bg-[#2E2A12] border border-[#FFC400]/45 p-5 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#FFC400] mx-auto" />
                  <h3 className="text-base font-extrabold text-white">
                    {copy.deleteAccount.successTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed">
                    {copy.deleteAccount.successBody}
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-6 rounded-xl bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] font-extrabold text-sm cursor-pointer"
                  >
                    {copy.deleteAccount.reloadBtn}
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-red-500/10 border border-red-400/35 p-4 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h3 className="text-sm sm:text-base font-extrabold text-white">
                          {copy.deleteAccount.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-white leading-relaxed">
                          {copy.deleteAccount.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#000000] border border-[#333333] p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#FFC400]">
                      {copy.deleteAccount.whatIsDeletedTitle}
                    </h4>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[#CCCCCC] list-disc ps-5">
                      {copy.deleteAccount.whatIsDeletedItems.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <p className="text-[11px] text-[#CCCCCC] leading-relaxed">
                    {copy.deleteAccount.playNote}
                  </p>

                  {deleteError && (
                    <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200">
                      {copy.deleteAccount.errorPrefix} {deleteError}
                    </div>
                  )}

                  {!confirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="w-full min-h-[50px] rounded-2xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{copy.deleteAccount.buttonLabel}</span>
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-[#1F1215] border border-red-500/50 p-4 space-y-3">
                      <div className="space-y-1">
                        <p className="text-sm font-extrabold text-red-200">
                          {copy.deleteAccount.confirmTitle}
                        </p>
                        <p className="text-xs text-white leading-relaxed">
                          {copy.deleteAccount.confirmBody}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => setConfirmingDelete(false)}
                          className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {copy.deleteAccount.cancelBtn}
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={handleConfirmDelete}
                          className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {deleting
                              ? copy.deleteAccount.deletingBtn
                              : copy.deleteAccount.confirmBtn}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Support email footer */}
          <div className="rounded-2xl bg-[#000000] border border-[#333333] px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#CCCCCC]">
            <span className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#FFC400] shrink-0" />
              <span>{copy.contactLabel}</span>
            </span>
            <a
              href={`mailto:${copy.contactEmail}`}
              className="font-mono text-[#FFC400] hover:underline"
              dir="ltr"
            >
              {copy.contactEmail}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
