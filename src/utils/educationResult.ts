/** "3.52 / 4.00" gets the label in front; results that already read well, like "Graduated" or "CGPA 3.52", stay as typed. */
export function labelResult(result: string, gradeLabel: string): string {
  return /^\d/.test(result.trim()) ? `${gradeLabel} ${result.trim()}` : result.trim();
}
