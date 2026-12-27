import { Supervisor } from '../types';

/** "Dr. A, Professor, HSTU; Dr. B, Lecturer, HSTU" */
export function formatSupervisors(people: Supervisor[]): string {
  return people.map(p => (p.designation ? `${p.name}, ${p.designation}` : p.name)).join('; ');
}
