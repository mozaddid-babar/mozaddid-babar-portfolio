import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Supervisor } from '../../../types';

/** Trims the entries and drops rows left without a name. */
export function cleanSupervisors(people: Supervisor[] = []): Supervisor[] {
  return people
    .map(p => ({ name: p.name.trim(), designation: p.designation?.trim() || '' }))
    .filter(p => p.name);
}

interface SupervisorsFieldProps {
  label: string;
  addLabel: string;
  people: Supervisor[];
  onChange: (people: Supervisor[]) => void;
}

const INPUT_CLASS = 'w-full min-w-0 px-3.5 py-2 text-xs sm:text-sm bg-slate-900 border border-slate-700 rounded-xl text-white';

export const SupervisorsField: React.FC<SupervisorsFieldProps> = ({ label, addLabel, people, onChange }) => {
  const update = (idx: number, patch: Partial<Supervisor>) =>
    onChange(people.map((person, i) => (i === idx ? { ...person, ...patch } : person)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-300">{label}</span>
        <button
          type="button"
          onClick={() => onChange([...people, { name: '', designation: '' }])}
          className="text-xs font-semibold text-brand-400 flex items-center space-x-1 hover:text-brand-300"
        >
          <Plus className="w-3 h-3" /> <span>{addLabel}</span>
        </button>
      </div>
      {people.length === 0 && <p className="text-xs text-slate-400">None added yet.</p>}
      {people.map((person, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              aria-label={`${label}: name ${idx + 1}`}
              placeholder="Name, e.g. Dr. Md. Arshad Ali"
              value={person.name}
              onChange={(e) => update(idx, { name: e.target.value })}
              className={INPUT_CLASS}
            />
            <input
              type="text"
              aria-label={`${label}: designation ${idx + 1}`}
              placeholder="Designation, e.g. Professor, Dept. of CSE, HSTU"
              value={person.designation || ''}
              onChange={(e) => update(idx, { designation: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <button
            type="button"
            onClick={() => onChange(people.filter((_, i) => i !== idx))}
            className="p-1.5 text-red-400 hover:text-red-300"
            aria-label={`Remove ${person.name || 'this person'}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
