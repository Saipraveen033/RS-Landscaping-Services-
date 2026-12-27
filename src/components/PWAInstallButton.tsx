import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { cn } from '../lib/utils';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
  label?: string;
}

export function PWAInstallButton({
  compact = false,
  className,
  label = 'Install App',
}: PWAInstallButtonProps) {
  const { isInstalled, canPromptInstall, isIOS, isAndroid, promptInstall } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
      return;
    }
    setShowInstructions(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#143A28]/20 bg-[#E7F0EA] text-[#143A28] font-semibold transition hover:bg-[#D5E6DA] active:scale-[0.98] cursor-pointer whitespace-nowrap',
          compact ? 'px-2.5 py-2 text-xs min-h-[38px]' : 'px-3.5 py-2.5 text-sm min-h-[44px]',
          className
        )}
        aria-label="Install RS Landscaping App"
      >
        <Download className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        <span>{label}</span>
      </button>

      {showInstructions && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-[#0C2218]/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#D8E2DB] shadow-2xl overflow-hidden safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[#E7F0EA]">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="RS Landscaping"
                  className="w-11 h-11 rounded-xl border border-[#D8E2DB] object-contain p-1 bg-white shrink-0"
                />
                <div>
                  <h3 id="pwa-install-title" className="text-base font-bold text-[#0C2218]">
                    Install RS Landscaping
                  </h3>
                  <p className="text-xs text-[#5A6B60]">Add to your home screen for quick app access</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="p-2 rounded-lg text-[#5A6B60] hover:bg-[#F2F7F3] cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-3 text-sm text-[#2A3B31]">
              {isIOS ? (
                <>
                  <p className="font-semibold text-[#143A28] flex items-center gap-2">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    On iPhone / iPad (Safari)
                  </p>
                  <ol className="space-y-3">
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#143A28] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Tap the <Share className="w-4 h-4 inline mx-0.5 text-[#143A28]" /> <strong>Share</strong> button at the bottom (or top) of Safari.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#143A28] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Scroll down and tap <PlusSquare className="w-4 h-4 inline mx-0.5 text-[#143A28]" /> <strong>Add to Home Screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#143A28] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        Tap <strong>Add</strong> in the top right corner. Launch <strong>RS Landscape</strong> anytime like a native app.
                      </span>
                    </li>
                  </ol>
                </>
              ) : isAndroid ? (
                <>
                  <p className="font-semibold text-[#143A28] flex items-center gap-2">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    On Android (Chrome / Samsung Internet)
                  </p>
                  <ol className="space-y-3">
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#143A28] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Tap the <strong>⋮ Menu</strong> icon in the top-right corner of your browser.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#143A28] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#143A28] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        Confirm <strong>Install</strong> to place RS Landscaping on your home screen.
                      </span>
                    </li>
                  </ol>
                </>
              ) : (
                <p className="leading-relaxed">
                  Open this site in <strong>Chrome</strong> or <strong>Edge</strong> on desktop or Android and select the <strong>Install</strong> icon in the address bar. On iPhone or iPad, open in <strong>Safari</strong>, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
                </p>
              )}
            </div>

            <div className="px-5 pb-5 pt-2">
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="w-full min-h-[46px] rounded-xl bg-[#143A28] text-white text-sm font-semibold hover:bg-[#0C2218] transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
