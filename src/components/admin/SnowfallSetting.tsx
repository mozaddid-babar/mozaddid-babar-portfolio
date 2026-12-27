import React, { useState } from 'react';
import { updateProfileAPI } from '../../api';

interface SnowfallSettingProps {
  enabled: boolean;
  onRefresh: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const SnowfallSetting: React.FC<SnowfallSettingProps> = ({ enabled, onRefresh, showToast }) => {
  const [saving, setSaving] = useState(false);

  const handleToggle = async () => {
    setSaving(true);
    try {
      await updateProfileAPI({ snowfallEnabled: !enabled });
      showToast(enabled ? 'Snowfall is now off.' : 'Snowfall is now on.');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to change the snowfall setting', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between gap-6">
      <div>
        <h3 id="snowfall-setting-title" className="text-sm font-bold text-white">Snowfall effect</h3>
        <p className="mt-1 text-xs text-slate-300">
          Snow falls over the whole public website and drifts the way visitors move their mouse.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby="snowfall-setting-title"
        onClick={handleToggle}
        disabled={saving}
        className="flex items-center gap-2.5 shrink-0 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-60"
      >
        <span>{enabled ? 'On' : 'Off'}</span>
        <span className={`relative block w-10 h-6 rounded-full transition-colors ${enabled ? 'bg-brand-600' : 'bg-slate-600'}`}>
          <span className={`absolute left-1 top-1 w-4 h-4 rounded-full bg-white transition-transform ${enabled ? 'translate-x-4' : ''}`} />
        </span>
      </button>
    </div>
  );
};
