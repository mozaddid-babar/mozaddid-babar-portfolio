import React, { useState } from 'react';
import { DEFAULT_ENTRY_HEADINGS, EntryHeadings, SectionConfig } from '../../../types';
import { updateSectionsAPI } from '../../../api';

const FIELDS: { key: keyof EntryHeadings; label: string }[] = [
  { key: 'supervisor', label: 'Supervisor' },
  { key: 'project', label: 'Project' },
  { key: 'description', label: 'Description' },
  { key: 'contributions', label: 'Key contributions' },
  { key: 'skills', label: 'Technologies' },
  { key: 'roles', label: 'Transition roles' },
  { key: 'proof', label: 'Proof documents' },
  { key: 'thesis', label: 'Thesis' },
  { key: 'advisor', label: 'Advisor' },
  { key: 'synopsis', label: 'Synopsis' },
  { key: 'coursework', label: 'Coursework' }
];

interface EntryHeadingsFormProps {
  sections: SectionConfig[];
  onRefresh: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const EntryHeadingsForm: React.FC<EntryHeadingsFormProps> = ({ sections, onRefresh, showToast }) => {
  const [headings, setHeadings] = useState<EntryHeadings>({
    ...DEFAULT_ENTRY_HEADINGS,
    ...sections.find(s => s.id === 'experience')?.entryHeadings
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSectionsAPI(sections.map(s => (s.id === 'experience' ? { ...s, entryHeadings: headings } : s)));
      showToast('Heading labels saved!');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Failed to save heading labels', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-5">
      <p className="text-sm text-slate-300">
        Rename a heading here and it changes on every card on the website. A heading only shows when its field has content.
        Leave a box empty to use the original wording.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FIELDS.map(({ key, label }) => (
          <div key={key}>
            <label htmlFor={`heading-${key}`} className="block text-xs font-semibold text-slate-300 mb-1">{label}</label>
            <input
              id={`heading-${key}`}
              type="text"
              placeholder={DEFAULT_ENTRY_HEADINGS[key]}
              value={headings[key]}
              onChange={(e) => setHeadings({ ...headings, [key]: e.target.value })}
              className="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-900 border border-slate-700 rounded-xl text-white"
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end pt-4 border-t border-slate-700">
        <button type="submit" disabled={saving || sections.length === 0} className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-brand-600 hover:bg-brand-500 disabled:opacity-60 rounded-xl">
          {saving ? 'Saving...' : 'Save Headings'}
        </button>
      </div>
    </form>
  );
};
