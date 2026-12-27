import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWA';
import type {LanguageCode} from '../types/atlas';

interface MobileInstallBannerProps {
  appLanguage: LanguageCode;
}

const DISMISS_KEY = 'atlas_record_install_dismissed_v1';

export const MobileInstallBanner: React.FC<MobileInstallBannerProps> = ({
  appLanguage,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const isAr = appLanguage === 'ar' || appLanguage === 'ur';
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never show when already installed as standalone app or dismissed
  if (isInstalled || dismissed) return null;
  if (!isInstallable && !isIOS) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <>
      <div className="md:hidden fixed bottom-[76px] inset-x-3 z-40 pb-safe">
        <div className="rounded-2xl bg-[#1A1625]/96 border border-[#FFC400]/55 backdrop-blur-md shadow-2xl shadow-black/70 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="Atlas Record"
              className="w-10 h-10 rounded-xl shrink-0 border border-[#333333]"
            />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-white truncate">
                {isAr ? 'ثبت التطبيق' : 'Install App'}
              </p>
              <p className="text-xs text-[#FFC400] truncate">
                {isAr ? 'وصول سريع وبدون انترنت' : 'Fast & offline ready'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else {
                  setShowIOSGuide(true);
                }
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-sm font-extrabold flex items-center gap-1.5 active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'تثبيت' : 'Install'}</span>
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="min-w-[40px] min-h-[44px] rounded-xl text-white/60 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {showIOSGuide && (
        <div
          onClick={() => setShowIOSGuide(false)}
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-end justify-center p-0"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-[#1A1A1A] border-t border-[#FFC400]/45 p-5 pb-safe space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto" />
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Share className="w-5 h-5 text-[#FFC400]" />
              <span>
                {isAr ? 'تثبيت التطبيق على iPhone' : 'Install on iPhone / iPad'}
              </span>
            </h3>
            <p className="text-sm text-[#CCCCCC] leading-relaxed">
              {isAr
                ? '1. اضغط على زر المشاركة (Share) أسفل Safari.\n2. اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                : '1. Tap the Share button in Safari.\n2. Scroll down and tap "Add to Home Screen".'}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[48px] rounded-xl bg-[#FFC400] text-[#000000] text-base font-bold cursor-pointer"
            >
              {isAr ? 'حسناً' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
