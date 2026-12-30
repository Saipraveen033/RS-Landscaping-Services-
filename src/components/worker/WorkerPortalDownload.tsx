import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  HardHat,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { cn } from '../../lib/utils';
import { useToast } from '../Toast';

interface WorkerPortalDownloadProps {
  compact?: boolean;
  className?: string;
  label?: string;
}

export function WorkerPortalDownload({
  compact = false,
  className,
  label = 'Download Worker Portal',
}: WorkerPortalDownloadProps) {
  const { notify } = useToast();
  const { canPromptInstall, isIOS, isAndroid, promptInstall } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const portalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#worker`
      : 'https://www.rslandscapings.com/#worker';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      notify('Worker Portal link copied!', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Could not copy automatically. Copy the link shown below.', 'info');
    }
  };

  const handleDownloadLauncher = () => {
    const safeUrl = portalUrl.replace(/"/g, '&quot;');
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>RS Landscaping — Worker Portal</title>
  <meta http-equiv="refresh" content="0; url=${safeUrl}" />
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#164B35;color:#fff;padding:24px;text-align:center}
    .card{max-width:420px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);border-radius:20px;padding:32px}
    a{display:inline-block;margin-top:16px;padding:12px 22px;border-radius:12px;background:#A5D66D;color:#164B35;font-weight:700;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0 0 8px;font-size:22px">RS Landscaping Worker Portal</h1>
    <p style="margin:0;opacity:.85;font-size:14px">Opening your daily tasks & attendance portal...</p>
    <a href="${safeUrl}">Open Worker Portal Now</a>
  </div>
  <script>window.location.replace(${JSON.stringify(portalUrl)});</script>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = 'RS-Landscaping-Worker-Portal.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
    notify('Downloaded RS-Landscaping-Worker-Portal.html launcher!', 'success');
  };

  const handleInstallApp = async () => {
    if (canPromptInstall) {
      const result = await promptInstall();
      if (result === 'accepted') {
        notify('Installing RS Landscaping Worker Portal...', 'success');
        setOpen(false);
      }
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap',
          compact ? 'px-3 py-1.5 text-xs min-h-[36px]' : 'px-4 py-2 text-xs min-h-[40px]',
          className ||
            'border border-[#CBE0D0] bg-[#EEF6F0] text-[#164B35] hover:bg-[#DFEEE3]'
        )}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-[#0C2218]/65 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="worker-download-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white text-[#202820] rounded-t-3xl sm:rounded-2xl border border-[#DCE6DE] shadow-2xl overflow-hidden safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#164B35] text-white flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <HardHat className="w-6 h-6 text-[#A5D66D]" />
                </div>
                <div>
                  <h3 id="worker-download-title" className="text-base font-bold">
                    Download Worker Portal
                  </h3>
                  <p className="text-xs text-white/75 mt-0.5">
                    Save to any worker&apos;s phone for quick daily tasks &amp; attendance
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close download modal"
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="p-3 rounded-xl bg-[#F4F8F4] border border-[#D8E2DB] space-y-2">
                <p className="text-xs font-semibold text-[#164B35]">Worker Portal Link</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={portalUrl}
                    className="flex-1 min-w-0 px-2.5 py-2 text-xs font-mono bg-white border border-[#D8E2DB] rounded-lg text-[#202820]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#164B35] text-white text-xs font-semibold hover:bg-[#1E6045] cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {canPromptInstall && (
                  <button
                    type="button"
                    onClick={() => void handleInstallApp()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#164B35] text-white text-xs font-semibold hover:bg-[#1E6045] cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 shrink-0" />
                    Install Worker App
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadLauncher}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#164B35]/25 bg-[#E7F0EA] text-[#164B35] text-xs font-semibold hover:bg-[#D5E6DA] cursor-pointer',
                    !canPromptInstall && 'sm:col-span-2'
                  )}
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  Download Launcher (.html)
                </button>
              </div>

              <div className="rounded-xl border border-[#E7F0EA] bg-[#FAFBF9] p-4 space-y-2 text-xs text-[#2A3B31]">
                <p className="font-semibold text-[#164B35]">
                  Add to home screen as a separate Worker app:
                </p>
                {isIOS ? (
                  <ol className="space-y-1.5 list-decimal list-inside">
                    <li>
                      Open <strong>{portalUrl}</strong> in <strong>Safari</strong>.
                    </li>
                    <li>
                      Tap <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#164B35]" />{' '}
                      <strong>Share</strong> →{' '}
                      <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-[#164B35]" />{' '}
                      <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> — saves as <strong>RS Worker</strong>.
                    </li>
                  </ol>
                ) : isAndroid ? (
                  <ol className="space-y-1.5 list-decimal list-inside">
                    <li>
                      Open <strong>{portalUrl}</strong> in <strong>Chrome</strong>.
                    </li>
                    <li>
                      Tap <strong>⋮ Menu</strong> → <strong>Install app</strong> or{' '}
                      <strong>Add to Home screen</strong>.
                    </li>
                    <li>
                      Saves as <strong>RS Worker</strong> for instant daily access.
                    </li>
                  </ol>
                ) : (
                  <p className="leading-relaxed">
                    Open <span className="font-mono">/#worker</span> in <strong>Chrome</strong> or{' '}
                    <strong>Edge</strong> and click <strong>Install</strong> in the address bar, or
                    download the <strong>.html launcher</strong> above.
                  </p>
                )}
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#164B35] text-white text-sm font-semibold hover:bg-[#0F3324] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
