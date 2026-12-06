/** Dates locales au format AAAA-MM-JJ (fuseau de l'appareil). */

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

export type DeadlinePreset = 'today' | 'tomorrow' | 'monday';

export const PRESET_LABELS: Record<DeadlinePreset, string> = {
  today: "Aujourd'hui",
  tomorrow: 'Demain',
  monday: 'Lundi',
};

/** Date d'un raccourci de deadline. « Lundi » = le prochain lundi (jamais aujourd'hui). */
export function presetDate(preset: DeadlinePreset, now: Date): string {
  if (preset === 'today') return toIsoDate(now);
  if (preset === 'tomorrow') return toIsoDate(addDays(now, 1));
  const dow = now.getDay(); // 0 = dimanche, 1 = lundi
  const delta = ((8 - dow) % 7) || 7;
  return toIsoDate(addDays(now, delta));
}

/** Raccourci correspondant à une date, s'il y en a un. */
export function presetOf(date: string | undefined, now: Date): DeadlinePreset | undefined {
  if (!date) return undefined;
  return (Object.keys(PRESET_LABELS) as DeadlinePreset[]).find((p) => presetDate(p, now) === date);
}

/** Nombre de jours entre aujourd'hui et une date AAAA-MM-JJ (négatif si dépassée). */
export function daysUntil(date: string, now: Date): number {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}

/** Horodatage d'une note : JJ/MM HH:MM. */
export function noteStamp(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(now.getDate())}/${p(now.getMonth() + 1)} ${p(now.getHours())}:${p(now.getMinutes())}`;
}
