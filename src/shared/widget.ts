import { daysUntil } from './dates.js';

export interface TaskRow {
  id: string;
  url: string;
  title: string;
  urgent: boolean;
  important: boolean;
  aujourdhui: boolean;
  fait: boolean;
  domaine?: string;
  duree?: number;
  deadline?: string;
  created: string;
}

export interface WidgetItem {
  id: string;
  url: string;
  title: string;
  urgent: boolean;
  important: boolean;
  deadline?: string;
  overdue: boolean;
  aujourdhui: boolean;
}

export interface WidgetData {
  /** Deadline dépassée : toujours en haut, sur les 2 faces, et retirées des autres sections. */
  retard: WidgetItem[];
  aujourdhui: WidgetItem[];
  inbox: WidgetItem[];
  urgent: WidgetItem[];
  deadlines: WidgetItem[];
  updatedAt: string;
}

export const DEADLINE_WINDOW_DAYS = 7;

function toItem(r: TaskRow, now: Date): WidgetItem {
  return {
    id: r.id,
    url: r.url,
    title: r.title,
    urgent: r.urgent,
    important: r.important,
    deadline: r.deadline,
    overdue: r.deadline ? daysUntil(r.deadline, now) < 0 : false,
    aujourdhui: r.aujourdhui,
  };
}

/** Tri : deadline la plus proche d'abord (sans deadline à la fin), puis date de création. */
function byDeadlineThenCreated(a: TaskRow, b: TaskRow): number {
  if (a.deadline && b.deadline && a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1;
  if (a.deadline && !b.deadline) return -1;
  if (!a.deadline && b.deadline) return 1;
  return a.created < b.created ? -1 : a.created > b.created ? 1 : 0;
}

export function isInbox(r: TaskRow): boolean {
  return !r.fait && (!r.domaine || !(typeof r.duree === 'number' && r.duree > 0));
}

/**
 * Les 2 faces du widget, précédées des tâches en retard (deadline dépassée).
 * Face 1 : Aujourd'hui, Inbox. Face 2 : Urgent (important ou non), Deadlines ≤ 7 j (hors urgentes).
 */
export function buildWidgetData(rows: TaskRow[], now: Date): WidgetData {
  const sorted = rows.filter((r) => !r.fait).sort(byDeadlineThenCreated);
  const late = (r: TaskRow) => Boolean(r.deadline && daysUntil(r.deadline, now) < 0);
  const open = sorted.filter((r) => !late(r));
  const map = (list: TaskRow[]) => list.map((r) => toItem(r, now));
  return {
    retard: map(sorted.filter(late)),
    aujourdhui: map(open.filter((r) => r.aujourdhui)),
    inbox: map(open.filter(isInbox)),
    urgent: map(open.filter((r) => r.urgent)),
    deadlines: map(
      open.filter((r) => !r.urgent && r.deadline && daysUntil(r.deadline, now) <= DEADLINE_WINDOW_DAYS),
    ),
    updatedAt: now.toISOString(),
  };
}
