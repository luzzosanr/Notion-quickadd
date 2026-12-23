import { describe, expect, it } from 'vitest';
import { daysUntil, noteStamp, presetDate, presetOf } from './dates.js';
import { chunkText, isBlank, splitShared } from './text.js';
import { destinationOf, emptyTask, parseTaskInput, taskProperties } from './task.js';
import { buildWidgetData, type TaskRow } from './widget.js';

// Samedi 5 décembre 2026, 10:07
const SAT = new Date(2026, 11, 5, 10, 7);
const MON = new Date(2026, 11, 7, 9, 0);

describe('dates', () => {
  it('raccourcis de deadline', () => {
    expect(presetDate('today', SAT)).toBe('2026-12-05');
    expect(presetDate('tomorrow', SAT)).toBe('2026-12-06');
    expect(presetDate('monday', SAT)).toBe('2026-12-07');
    expect(presetDate('monday', MON)).toBe('2026-12-14'); // lundi → lundi suivant
    expect(presetDate('tomorrow', new Date(2026, 11, 31))).toBe('2027-01-01');
    expect(presetOf('2026-12-06', SAT)).toBe('tomorrow');
    expect(presetOf('2026-12-20', SAT)).toBeUndefined();
  });
  it('jours restants', () => {
    expect(daysUntil('2026-12-05', SAT)).toBe(0);
    expect(daysUntil('2026-12-12', SAT)).toBe(7);
    expect(daysUntil('2026-12-04', SAT)).toBe(-1);
  });
  it('horodatage de note', () => {
    expect(noteStamp(SAT)).toBe('05/12 10:07');
  });
});

describe('texte', () => {
  it('titre vide', () => {
    expect(isBlank('   ')).toBe(true);
    expect(isBlank(' a ')).toBe(false);
  });
  it('partage court → titre', () => {
    expect(splitShared('  Appeler Bruno  ')).toEqual({ title: 'Appeler Bruno' });
  });
  it('partage long → titre tronqué + détails', () => {
    const long = 'x'.repeat(120);
    const r = splitShared(long);
    expect(r.title.length).toBe(80);
    expect(r.title.endsWith('…')).toBe(true);
    expect(r.details).toBe(long);
  });
  it('partage multiligne → première ligne en titre', () => {
    expect(splitShared('Ligne 1\nLigne 2')).toEqual({ title: 'Ligne 1', details: 'Ligne 1\nLigne 2' });
  });
  it('découpage 2000 sans perte ni emoji coupé', () => {
    const s = '😀'.repeat(4500);
    const parts = chunkText(s);
    expect(parts.length).toBe(3);
    expect(parts.join('')).toBe(s);
    expect(Array.from(parts[0]).length).toBe(2000);
  });
});

describe('tâche', () => {
  it('par défaut : urgent + important cochés, aujourd’hui décoché', () => {
    expect(emptyTask()).toMatchObject({ urgent: true, important: true, aujourdhui: false });
  });
  it('destination', () => {
    expect(destinationOf({})).toBe('inbox');
    expect(destinationOf({ domaine: 'Admin' })).toBe('inbox');
    expect(destinationOf({ duree: 30 })).toBe('inbox');
    expect(destinationOf({ domaine: 'Admin', duree: 30 })).toBe('planifier');
  });
  it('validation', () => {
    expect(parseTaskInput({ title: '  ' })).toBe('Titre obligatoire');
    expect(parseTaskInput({ title: 'a', duree: -3 })).toBe('Durée invalide');
    expect(parseTaskInput({ title: 'a', deadline: 'demain' })).toBe('Deadline invalide');
    expect(parseTaskInput({ title: 'a', apparait: 'lundi' })).toBe('Date « Apparaît le » invalide');
    expect(parseTaskInput({ title: 'a', apparait: '2026-12-26' })).toMatchObject({ apparait: '2026-12-26' });
    expect(parseTaskInput({ title: ' "a" 😀 ', urgent: 'true', duree: '45' })).toMatchObject({
      title: '"a" 😀',
      urgent: true,
      important: false,
      duree: 45,
    });
  });
  it('domaine supprimé entre-temps → envoyé sans domaine', () => {
    const t = { ...emptyTask(), title: 'a', domaine: 'Ancien' };
    const r = taskProperties(t, ['Maison', 'Admin']);
    expect(r.droppedDomaine).toBe(true);
    expect(r.properties.Domaine).toEqual({ select: null });
  });
});

describe('widget', () => {
  const base = (p: Partial<TaskRow>): TaskRow => ({
    id: p.title ?? 'x',
    url: 'u',
    title: 'x',
    urgent: false,
    important: false,
    aujourdhui: false,
    fait: false,
    created: '2026-12-01T00:00:00Z',
    ...p,
  });
  const rows: TaskRow[] = [
    base({ title: 'jour', aujourdhui: true, domaine: 'Admin', duree: 30 }),
    base({ title: 'inbox', domaine: 'Admin' }),
    base({ title: 'urgent-seul', urgent: true, domaine: 'Admin', duree: 15 }),
    base({ title: 'important-seul', important: true, domaine: 'Admin', duree: 15 }),
    base({ title: 'deadline-proche', deadline: '2026-12-12', domaine: 'Admin', duree: 15 }),
    base({ title: 'deadline-loin', deadline: '2026-12-13', domaine: 'Admin', duree: 15 }),
    base({ title: 'depassee', deadline: '2026-12-01', domaine: 'Admin', duree: 15 }),
    base({ title: 'faite', fait: true, aujourdhui: true, urgent: true }),
    base({ title: 'rappel-arrive', apparait: '2026-12-05', domaine: 'Admin', duree: 15 }),
    base({ title: 'rappel-futur', apparait: '2026-12-06', urgent: true, deadline: '2026-12-07', domaine: 'Admin', duree: 15 }),
    base({ title: 'rappel-futur-inbox', apparait: '2026-12-20' }),
  ];
  const w = buildWidgetData(rows, SAT);
  const names = (l: { title: string }[]) => l.map((i) => i.title);
  it('en retard : à part, en haut, retiré des autres sections', () => {
    expect(names(w.retard)).toEqual(['depassee']);
    expect(w.retard[0].overdue).toBe(true);
  });
  it('face 1', () => {
    expect(names(w.aujourdhui)).toEqual(['jour', 'rappel-arrive']);
    expect(w.aujourdhui.every((i) => i.aujourdhui)).toBe(true);
    expect(names(w.inbox)).toEqual(['inbox']);
  });
  it('face 2 : urgent (important ou non), deadlines ≤ 7 j non dépassées', () => {
    expect(names(w.urgent)).toEqual(['urgent-seul']);
    expect(names(w.deadlines)).toEqual(['deadline-proche']);
  });
  it('rappel futur : caché de toutes les sections', () => {
    const all = [...w.retard, ...w.aujourdhui, ...w.inbox, ...w.urgent, ...w.deadlines];
    expect(names(all).filter((n) => n.startsWith('rappel-futur'))).toEqual([]);
  });
});
