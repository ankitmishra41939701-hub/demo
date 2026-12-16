import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { platform, promptInstall, useInstalled, type Platform } from '../../utils/install';

const STEPS: Record<Platform, string[]> = {
  ios: [
    'Open this page in Safari.',
    'Tap the Share button (a square with an arrow).',
    'Choose "Add to Home Screen", then tap "Add".',
  ],
  android: [
    'Open this page in Chrome, not inside WhatsApp or Instagram.',
    'Tap the three-dot menu at the top right.',
    'Choose "Install app" or "Add to Home screen".',
  ],
  desktop: [
    'Open this page in Chrome or Edge.',
    'Click the install icon at the right of the address bar, or find "Install" in the menu.',
  ],
};

export function InstallButton() {
  const installed = useInstalled();
  const [help, setHelp] = useState(false);
  if (installed) return null;

  return (
    <>
      <button
        type="button"
        className="btn w-full border-2 border-gold/70 bg-gold/10 text-gold hover:bg-gold/20"
        onClick={async () => {
          if (!(await promptInstall())) setHelp(true);
        }}
      >
        <Download size={18} /> Download app
      </button>

      {help && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center" onClick={() => setHelp(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="install-title" className="panel w-full max-w-md rounded-b-none p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h2 id="install-title" className="font-display text-2xl font-bold">Add Bullseye to your phone</h2>
              <button type="button" className="btn-ghost px-3" aria-label="Close" onClick={() => setHelp(false)}>
                <X size={20} />
              </button>
            </div>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              {STEPS[platform()].map((step) => <li key={step}>{step}</li>)}
            </ol>
            {platform() === 'ios' && (
              <p className="mt-3 flex items-center gap-2 text-sm text-mist">
                <Share size={16} /> iPhone and iPad do not allow a one-tap install.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
