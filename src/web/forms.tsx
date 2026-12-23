import { useRef, useState } from 'react';
import { PRESET_LABELS, daysUntil, presetDate, presetOf, type DeadlinePreset } from '../shared/dates';
import { DUREE_PRESETS, destinationOf, type TaskInput } from '../shared/task';
import { Chip, Row, Switch, inputClass } from './ui';

export function TaskForm(props: { value: TaskInput; onChange: (t: TaskInput) => void; domaines: string[] }) {
  const t = props.value;
  const set = (p: Partial<TaskInput>) => props.onChange({ ...t, ...p });
  const [showDetails, setShowDetails] = useState(Boolean(t.details));
  const now = new Date();
  const customDuree = t.duree !== undefined && !DUREE_PRESETS.includes(t.duree as never);

  return (
    <div className="space-y-5">
      <input
        autoFocus
        className={inputClass}
        placeholder="Tâche…"
        value={t.title}
        onChange={(e) => set({ title: e.target.value })}
        enterKeyHint="done"
      />

      <div className="flex gap-2">
        <Chip tone="red" active={t.urgent} onClick={() => set({ urgent: !t.urgent })}>
          Urgent
        </Chip>
        <Chip tone="amber" active={t.important} onClick={() => set({ important: !t.important })}>
          Important
        </Chip>
      </div>

      <Row label="Domaine">
        {props.domaines.map((d) => (
          <Chip key={d} active={t.domaine === d} onClick={() => set({ domaine: t.domaine === d ? undefined : d })}>
            {d}
          </Chip>
        ))}
        {!props.domaines.length && <span className="text-sm text-zinc-500">Chargement…</span>}
      </Row>

      <Row label="Durée (min)">
        {DUREE_PRESETS.map((d) => (
          <Chip key={d} active={t.duree === d} onClick={() => set({ duree: t.duree === d ? undefined : d })}>
            {d}
          </Chip>
        ))}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="autre"
          className={`w-24 rounded-full border px-3 py-2 text-sm bg-zinc-900 outline-none ${
            customDuree ? 'border-zinc-100' : 'border-zinc-700'
          }`}
          value={customDuree ? t.duree : ''}
          onChange={(e) => set({ duree: e.target.value ? Number(e.target.value) : undefined })}
        />
      </Row>

      <DateRow label="Deadline" value={t.deadline} onChange={(deadline) => set({ deadline })} now={now} />

      <DateRow label="Apparaît le" value={t.apparait} onChange={(apparait) => set({ apparait })} now={now} />

      <Switch label="Aujourd'hui" checked={t.aujourdhui} onChange={(v) => set({ aujourdhui: v })} />

      {showDetails ? (
        <textarea
          className={`${inputClass} min-h-28`}
          placeholder="Détails…"
          value={t.details ?? ''}
          onChange={(e) => set({ details: e.target.value })}
        />
      ) : (
        <button type="button" className="text-sm text-zinc-400" onClick={() => setShowDetails(true)}>
          + Détails
        </button>
      )}
    </div>
  );
}

/** Ligne de date : raccourcis Aujourd'hui / Demain / Lundi + calendrier. */
function DateRow(props: { label: string; value?: string; onChange: (v?: string) => void; now: Date }) {
  const { value, onChange, now } = props;
  const dateRef = useRef<HTMLInputElement>(null);
  const activePreset = presetOf(value, now);
  return (
    <Row label={props.label}>
      {(Object.keys(PRESET_LABELS) as DeadlinePreset[]).map((p) => (
        <Chip key={p} active={activePreset === p} onClick={() => onChange(activePreset === p ? undefined : presetDate(p, now))}>
          {PRESET_LABELS[p]}
        </Chip>
      ))}
      <Chip
        active={Boolean(value && !activePreset)}
        onClick={() => {
          const el = dateRef.current;
          if (!el) return;
          if (typeof el.showPicker === 'function') el.showPicker();
          else el.click();
        }}
      >
        📅 {value && !activePreset ? shortDate(value) : ''}
      </Chip>
      {value && !activePreset && (
        <button type="button" className="text-sm text-zinc-400" onClick={() => onChange(undefined)}>
          ✕
        </button>
      )}
      <input
        ref={dateRef}
        type="date"
        className="sr-only"
        tabIndex={-1}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
      />
    </Row>
  );
}

const shortDate = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

export function taskButtonLabel(t: TaskInput) {
  if (t.apparait && daysUntil(t.apparait, new Date()) > 0) return `Envoyer → Rappel du ${shortDate(t.apparait)}`;
  return destinationOf(t) === 'inbox' ? 'Envoyer → Inbox' : 'Envoyer → Planifier';
}

export function NoteForm(props: { value: string; onChange: (v: string) => void }) {
  return (
    <textarea
      autoFocus
      className={`${inputClass} min-h-48`}
      placeholder="Note à garder (email, numéro, info…)"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

export interface IdeaInput {
  title: string;
  details: string;
  type: string;
  status: string;
}

export const emptyIdea = (): IdeaInput => ({ title: '', details: '', type: 'App', status: 'Idea' });

export function IdeaForm(props: {
  value: IdeaInput;
  onChange: (v: IdeaInput) => void;
  types: string[];
  statuses: string[];
}) {
  const v = props.value;
  return (
    <div className="space-y-4">
      <input
        autoFocus
        className={inputClass}
        placeholder="Idée…"
        value={props.value.title}
        onChange={(e) => props.onChange({ ...props.value, title: e.target.value })}
      />
      <Row label="Type">
        {props.types.map((t) => (
          <Chip key={t} active={v.type === t} onClick={() => props.onChange({ ...v, type: t })}>
            {t}
          </Chip>
        ))}
      </Row>
      <Row label="Statut">
        {props.statuses.map((t) => (
          <Chip key={t} active={v.status === t} onClick={() => props.onChange({ ...v, status: t })}>
            {t}
          </Chip>
        ))}
      </Row>
      <textarea
        className={`${inputClass} min-h-36`}
        placeholder="Détails (facultatif)"
        value={props.value.details}
        onChange={(e) => props.onChange({ ...props.value, details: e.target.value })}
      />
    </div>
  );
}
