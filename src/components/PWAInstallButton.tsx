import React, { useState } from 'react';
import { Download, ExternalLink, Github, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [repoSlug, setRepoSlug] = useState('');

  const cleanedSlug = repoSlug
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const validSlug = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(cleanedSlug);
  const directApkUrl = validSlug
    ? `https://github.com/${cleanedSlug}/releases/download/latest-apk/VoxelFury-NextGen.apk`
    : null;
  const actionsUrl = validSlug ? `https://github.com/${cleanedSlug}/actions` : null;

  if (isInstalled && compact) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        data-testid="install-apk-btn"
        onClick={() => setShowModal(true)}
        className={
          compact
            ? 'flex items-center gap-1.5 px-3 py-2 bg-[#111824]/95 hover:bg-[#1a2436] border border-emerald-500/60 text-emerald-300 text-xs font-black uppercase tracking-wider cursor-pointer'
            : 'w-full py-2.5 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-500/60 text-emerald-300 font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 cursor-pointer'
        }
      >
        <Download className="w-4 h-4" />
        <span>{compact ? 'APK / Install' : 'Install App & Android APK'}</span>
      </button>

      {showModal && (
        <div
          data-testid="install-apk-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06090f]/90 p-4 pointer-events-auto"
        >
          <div
            dir="rtl"
            className="w-full max-w-lg bg-[#0d121a] border border-slate-700 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#111827] border-b border-slate-700">
              <div className="flex items-center gap-2 text-emerald-400">
                <Smartphone className="w-5 h-5" />
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest">
                    ANDROID APK &amp; PWA INSTALL
                  </div>
                  <h3 className="text-base font-black text-white">
                    تثبيت اللعبة على الهاتف وتحميل ملف APK
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Install Modal"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs text-slate-200">
              {/* Option 1: Direct Instant Mobile App Install (PWA) */}
              {!isInstalled && (
                <div className="bg-[#121a27] border border-emerald-500/50 p-3.5 space-y-2">
                  <div className="font-black text-emerald-300 text-sm">
                    1. التثبيت الفوري على الأندرويد والآيفون (يعمل بدون إنترنت)
                  </div>
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={() => {
                        void install();
                      }}
                      className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>تثبيت Voxel Fury الآن على جهازك</span>
                    </button>
                  ) : isIOS ? (
                    <p className="text-slate-300 leading-relaxed">
                      في متصفح Safari اضغط على زر <strong>المشاركة (Share)</strong> ثم اختر{' '}
                      <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                    </p>
                  ) : (
                    <p className="text-slate-300 leading-relaxed">
                      افتح رابط اللعبة في Chrome على هاتفك واضغط قائمة المتصفح (⋮) ثم{' '}
                      <strong>تثبيت التطبيق / Install App</strong> لتشغيلها بملء الشاشة وبدون إنترنت.
                    </p>
                  )}
                </div>
              )}

              {/* Option 2: Automated GitHub -> Android APK Pipeline */}
              <div className="bg-[#121a27] border border-amber-500/50 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 font-black text-amber-300 text-sm">
                  <Github className="w-4 h-4" />
                  <span>2. تحويل ورفع تلقائي لملف Android APK عبر GitHub</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed">
                  <li>
                    اضغط على أيقونة <strong>Save to GitHub</strong> في الشريط العلوي لـ Google AI
                    Studio لرفع المشروع إلى مستودعك.
                  </li>
                  <li>
                    بمجرد الرفع، سيعمل ملف البناء التلقائي الجاهز (
                    <code className="text-amber-200" dir="ltr">
                      build-android-apk.yml
                    </code>
                    ) على خوادم GitHub لتحويل اللعبة عبر Capacitor إلى ملف{' '}
                    <strong className="text-white" dir="ltr">
                      VoxelFury-NextGen.apk
                    </strong>
                    .
                  </li>
                  <li>
                    بعد انتهاء البناء (~3 دقائق)، يصبح ملف الـ APK جاهزاً للتحميل المباشر من صفحة{' '}
                    <strong>Releases</strong> في مستودعك.
                  </li>
                </ol>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <label className="block text-[11px] font-bold text-slate-400">
                    أدخل اسم مستودعك على GitHub لتوليد رابط التحميل المباشر (مثال: username/voxel-fury):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="username/voxel-fury"
                    value={repoSlug}
                    onChange={(e) => setRepoSlug(e.target.value)}
                    className="w-full px-3 py-2 bg-[#090e16] border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-400"
                  />
                  {directApkUrl && actionsUrl && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <a
                        href={directApkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs text-center flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل VoxelFury.apk</span>
                      </a>
                      <a
                        href={actionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 font-bold text-xs text-center flex items-center justify-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>متابعة البناء (Actions)</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 px-3 py-1.5 bg-amber-600 border border-amber-400 text-xs font-black text-slate-950 shadow-lg">
      OFFLINE MODE · Cached Assets Active
    </div>
  );
};
