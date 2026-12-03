import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, Share, PlusSquare, MoreVertical, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { EFootballLogo } from './EFootballLogo';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (showGuide) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [showGuide]);

  // Hide completely when already running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowGuide(true);
  };

  const modal = showGuide
    ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050842]/85 p-4 backdrop-blur-md"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl border-2 border-[#3ce7ff] bg-gradient-to-b from-[#0a0f52] to-[#040632] p-5 shadow-[0_0_35px_rgba(60,231,255,0.3)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="absolute right-3.5 top-3.5 rounded-lg p-1 text-[#8e9bd4] transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Close install instructions"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-[#3ce7ff]/20 pb-3.5">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[#eaff28] bg-[#000e8a] p-1.5 shadow-[0_0_15px_rgba(234,255,40,0.3)]">
                <EFootballLogo className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <h3 id="pwa-install-title" className="font-sports text-lg font-bold text-white leading-tight">
                  Add to Home Screen
                </h3>
                <p className="text-[11px] text-[#3ce7ff]">
                  Install eFootball as a fast shortcut app
                </p>
              </div>
            </div>

            {isInstallable ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-[#d5deff] leading-relaxed">
                  Your browser is ready to install <strong>EFOOTBALL Tournament Challenge</strong> directly to your home screen.
                </p>
                <button
                  type="button"
                  disabled={installing}
                  onClick={async () => {
                    setInstalling(true);
                    try {
                      const accepted = await install();
                      if (accepted) setShowGuide(false);
                    } finally {
                      setInstalling(false);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#eaff28] py-2.5 text-xs font-black uppercase tracking-wider text-[#050842] shadow-[0_0_18px_rgba(234,255,40,0.4)] transition-transform hover:scale-[1.02] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  <span>{installing ? 'Opening Install Prompt...' : 'Install App Now'}</span>
                </button>
              </div>
            ) : isIOS ? (
              <div className="mt-4 space-y-3 text-xs text-[#d5deff]">
                <p className="text-[#b9c4f0]">
                  Add this website to your iPhone or iPad Home Screen in Safari:
                </p>
                <ol className="space-y-2.5 rounded-xl border border-[#3ce7ff]/25 bg-[#050842]/80 p-3.5">
                  <li className="flex items-start gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#eaff28] text-[10px] font-black text-[#050842]">
                      1
                    </span>
                    <span className="leading-relaxed">
                      Tap the <Share className="inline h-3.5 w-3.5 text-[#3ce7ff] mx-0.5 -mt-0.5" />{' '}
                      <strong className="text-white">Share</strong> button in the Safari toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#eaff28] text-[10px] font-black text-[#050842]">
                      2
                    </span>
                    <span className="leading-relaxed">
                      Scroll down and tap <PlusSquare className="inline h-3.5 w-3.5 text-[#3ce7ff] mx-0.5 -mt-0.5" />{' '}
                      <strong className="text-white">Add to Home Screen</strong>, then tap{' '}
                      <strong className="text-[#eaff28]">Add</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-xs text-[#d5deff]">
                <p className="text-[#b9c4f0]">
                  {isAndroid
                    ? 'Add this website shortcut to your Android Home Screen:'
                    : 'Install this website as a shortcut app from your browser:'}
                </p>
                <ol className="space-y-2.5 rounded-xl border border-[#3ce7ff]/25 bg-[#050842]/80 p-3.5">
                  <li className="flex items-start gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#eaff28] text-[10px] font-black text-[#050842]">
                      1
                    </span>
                    <span className="leading-relaxed">
                      Open the browser menu{' '}
                      <MoreVertical className="inline h-3.5 w-3.5 text-[#3ce7ff] -mt-0.5" />{' '}
                      (top right of Chrome / Edge / Samsung Internet).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#eaff28] text-[10px] font-black text-[#050842]">
                      2
                    </span>
                    <span className="leading-relaxed">
                      Tap <strong className="text-white">Add to Home screen</strong> or{' '}
                      <strong className="text-[#eaff28]">Install app</strong> and confirm.
                    </span>
                  </li>
                </ol>
                <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-950/35 px-3 py-2 text-[11px] text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>Opens full-screen like a native app with instant access to standings & fixtures.</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl border border-[#3ce7ff]/40 bg-[#071056] py-2 text-xs font-bold text-white transition-colors hover:border-[#3ce7ff] hover:bg-[#0c1878]"
            >
              Got it
            </button>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        type="button"
        disabled={installing}
        onClick={handleClick}
        className={`flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
          isInstallable
            ? 'border border-[#eaff28] bg-[#eaff28] text-[#050842] shadow-[0_0_12px_rgba(234,255,40,0.4)] hover:bg-white'
            : 'border border-[#eaff28]/50 bg-[#071056] text-[#eaff28] hover:border-[#eaff28] hover:bg-[#eaff28] hover:text-[#050842]'
        }`}
        title="Install app shortcut to your home screen"
        aria-label="Install app shortcut to your home screen"
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
        )}
        <span className="text-[11px] font-extrabold whitespace-nowrap">
          {isInstallable ? 'Install App' : 'Add App'}
        </span>
      </button>
      {modal}
    </>
  );
};
