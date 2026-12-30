import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  Lock,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { cn } from '../../lib/utils';
import { useToast } from '../Toast';

interface AdminPortalDownloadProps {
  compact?: boolean;
  className?: string;
  label?: string;
}

export function AdminPortalDownload({
  compact = false,
  className,
  label = 'Download CRM Portal',
}: AdminPortalDownloadProps) {
  const { notify } = useToast();
  const { canPromptInstall, isIOS, isAndroid, promptInstall } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/#admin` : 'https://www.rslandscapings.com/#admin';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      notify('Admin CRM Portal link copied!', 'success');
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
  <title>RS Landscaping — Admin CRM Portal</title>
  <meta http-equiv="refresh" content="0; url=${safeUrl}" />
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#143A28;color:#fff;padding:24px;text-align:center}
    .card{max-width:420px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);border-radius:20px;padding:32px}
    a{display:inline-block;margin-top:16px;padding:12px 22px;border-radius:12px;background:#A5D66D;color:#143A28;font-weight:700;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0 0 8px;font-size:22px">RS Landscaping Admin CRM</h1>
    <p style="margin:0;opacity:.85;font-size:14px">Opening the private Admin CRM Portal...</p>
    <a href="${safeUrl}">Open Admin CRM Now</a>
  </div>
  <script>window.location.replace(${JSON.stringify(portalUrl)});</script>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = 'RS-Landscaping-Admin-CRM.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
    notify('Downloaded RS-Landscaping-Admin-CRM.html launcher!', 'success');
  };

  const handleInstallApp = async () => {
    if (canPromptInstall) {
      const result = await promptInstall();
      if (result === 'accepted') {
        notify('Installing RS Landscaping Admin CRM...', 'success');
        setOpen(false);
        return;
      }
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap',
          compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'px-4 py-2.5 text-sm min-h-[42px]',
          className ||
            'bg-[#A5D66D] text-[#143A28] hover:bg-[#b5e085] border border-[#8fbe59]'
        )}
      >
        <Download className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-[#0C2218]/65 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-download-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white text-[#142019] rounded-t-3xl sm:rounded-2xl border border-[#D8E2DB] shadow-2xl overflow-hidden safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#143A28] text-white flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="RS Admin CRM"
                  className="w-11 h-11 rounded-xl bg-white p-1 object-contain shrink-0"
                />
                <div>
                  <h3 id="admin-download-title" className="text-base font-bold">
                    Download Admin CRM Portal
                  </h3>
                  <p className="text-xs text-white/75 flex items-center gap-1 mt-0.5">
                    <Lock className="w-3 h-3 text-[#A5D66D]" />
                    Restricted to authorized admins only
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
              {/* Direct Link Box */}
              <div className="p-3 rounded-xl bg-[#F4F8F4] border border-[#D8E2DB] space-y-2">
                <p className="text-xs font-semibold text-[#143A28]">Private Portal URL</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={portalUrl}
                    className="flex-1 min-w-0 px-2.5 py-2 text-xs font-mono bg-white border border-[#D8E2DB] rounded-lg text-[#142019]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {canPromptInstall && (
                  <button
                    type="button"
                    onClick={() => void handleInstallApp()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 shrink-0" />
                    Install CRM App Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadLauncher}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#143A28]/25 bg-[#E7F0EA] text-[#143A28] text-xs font-semibold hover:bg-[#D5E6DA] cursor-pointer',
                    !canPromptInstall && 'sm:col-span-2'
                  )}
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  Download Desktop / Mobile Launcher (.html)
                </button>
              </div>

              {/* Install Instructions */}
              <div className="rounded-xl border border-[#E7F0EA] bg-[#FAFBF9] p-4 space-y-2.5 text-xs text-[#2A3B31]">
                <p className="font-semibold text-[#143A28]">
                  Save as its own standalone app icon:
                </p>
                {isIOS ? (
                  <ol className="space-y-2 list-decimal list-inside">
                    <li>
                      Open <strong>{portalUrl}</strong> in <strong>Safari</strong>.
                    </li>
                    <li>
                      Tap <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#143A28]" />{' '}
                      <strong>Share</strong> → <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-[#143A28]" />{' '}
                      <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> — the icon will be named <strong>RS Admin</strong> and open directly into the CRM Portal.
                    </li>
                  </ol>
                ) : isAndroid ? (
                  <ol className="space-y-2 list-decimal list-inside">
                    <li>
                      Open <strong>{portalUrl}</strong> in <strong>Chrome</strong>.
                    </li>
                    <li>
                      Tap the <strong>⋮ Menu</strong> → <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </li>
                    <li>
                      It saves as <strong>RS Admin</strong> and opens directly into the Admin CRM Portal.
                    </li>
                  </ol>
                ) : (
                  <p className="leading-relaxed">
                    In <strong>Chrome</strong> or <strong>Edge</strong>, click the{' '}
                    <strong>Install</strong> icon in the right side of the address bar while on{' '}
                    <span className="font-mono">/#admin</span>, or download the{' '}
                    <strong>.html launcher</strong> above and pin it to your desktop / phone home screen.
                  </p>
                )}
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#143A28] text-white text-sm font-semibold hover:bg-[#0C2218] cursor-pointer"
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
