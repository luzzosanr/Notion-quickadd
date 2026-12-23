export interface TaskInput {
  title: string;
  urgent: boolean;
  important: boolean;
  domaine?: string;
  duree?: number;
  deadline?: string; // AAAA-MM-JJ
  apparait?: string; // AAAA-MM-JJ : rappel, arrive dans Aujourd'hui à cette date
  aujourdhui: boolean;
  details?: string;
}

export const DUREE_PRESETS = [15, 30, 60, 120] as const;

export type Destination = 'inbox' | 'planifier';

/** Inbox tant que la Durée ou le Domaine est vide. */
export function destinationOf(t: Pick<TaskInput, 'domaine' | 'duree'>): Destination {
  const hasDuree = typeof t.duree === 'number' && Number.isFinite(t.duree) && t.duree > 0;
  return hasDuree && t.domaine ? 'planifier' : 'inbox';
}

export function emptyTask(): TaskInput {
  return { title: '', urgent: true, important: true, aujourdhui: false };
}

/** Validation côté serveur : renvoie l'entrée nettoyée ou un message d'erreur. */
export function parseTaskInput(raw: unknown): TaskInput | string {
  if (!raw || typeof raw !== 'object') return 'Requête invalide';
  const r = raw as Record<string, unknown>;
  const title = typeof r.title === 'string' ? r.title.trim() : '';
  if (!title) return 'Titre obligatoire';
  const duree = r.duree === undefined || r.duree === null || r.duree === '' ? undefined : Number(r.duree);
  if (duree !== undefined && (!Number.isFinite(duree) || duree <= 0 || duree > 100_000)) return 'Durée invalide';
  const deadline = typeof r.deadline === 'string' && r.deadline ? r.deadline : undefined;
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return 'Deadline invalide';
  const apparait = typeof r.apparait === 'string' && r.apparait ? r.apparait : undefined;
  if (apparait && !/^\d{4}-\d{2}-\d{2}$/.test(apparait)) return 'Date « Apparaît le » invalide';
  const domaine = typeof r.domaine === 'string' && r.domaine.trim() ? r.domaine.trim() : undefined;
  const details = typeof r.details === 'string' && r.details.trim() ? r.details : undefined;
  return {
    title,
    urgent: r.urgent === true || r.urgent === 'true',
    important: r.important === true || r.important === 'true',
    aujourdhui: r.aujourdhui === true || r.aujourdhui === 'true',
    domaine,
    duree,
    deadline,
    apparait,
    details,
  };
}

/** Propriétés Notion de la base Tâches. `allowedDomaines` filtre une option supprimée entre-temps. */
export function taskProperties(t: TaskInput, allowedDomaines?: string[]) {
  const domaineOk = t.domaine && (!allowedDomaines || allowedDomaines.includes(t.domaine));
  return {
    properties: {
      Nom: { title: [{ type: 'text', text: { content: t.title.slice(0, 2000) } }] },
      Urgent: { checkbox: t.urgent },
      Important: { checkbox: t.important },
      "Aujourd'hui": { checkbox: t.aujourdhui },
      Fait: { checkbox: false },
      Domaine: domaineOk ? { select: { name: t.domaine } } : { select: null },
      Durée: { number: t.duree ?? null },
      Deadline: t.deadline ? { date: { start: t.deadline } } : { date: null },
      'Apparaît le': t.apparait ? { date: { start: t.apparait } } : { date: null },
    },
    droppedDomaine: Boolean(t.domaine && !domaineOk),
  };
}
