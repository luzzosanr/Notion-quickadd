import type { ReactNode } from 'react';

export function Chip(props: { active: boolean; onClick: () => void; children: ReactNode; tone?: 'red' | 'amber' }) {
  const on =
    props.tone === 'red'
      ? 'bg-red-500/90 border-red-400 text-white'
      : props.tone === 'amber'
        ? 'bg-amber-500/90 border-amber-400 text-black'
        : 'bg-zinc-100 border-zinc-100 text-zinc-900';
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`px-3 py-2 rounded-full border text-sm font-medium transition active:scale-95 ${
        props.active ? on : 'border-zinc-700 text-zinc-300 bg-zinc-900'
      }`}
    >
      {props.children}
    </button>
  );
}

export function Row(props: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-xs uppercase tracking-wide text-zinc-500">{props.label}</div>
      <div className="flex flex-wrap gap-2 items-center">{props.children}</div>
    </div>
  );
}

export function Switch(props: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      onClick={() => props.onChange(!props.checked)}
      className="flex items-center gap-3 py-1"
    >
      <span className={`w-11 h-6 rounded-full p-0.5 transition ${props.checked ? 'bg-emerald-500' : 'bg-zinc-700'}`}>
        <span className={`block w-5 h-5 rounded-full bg-white transition ${props.checked ? 'translate-x-5' : ''}`} />
      </span>
      <span className="text-sm">{props.label}</span>
    </button>
  );
}

export const inputClass =
  'w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-3 text-base outline-none focus:border-zinc-400';

export function Files(props: { files: File[]; onRemove: (i: number) => void }) {
  if (!props.files.length) return null;
  return (
    <Row label="Pièces jointes">
      {props.files.map((f, i) => (
        <span key={i} className="flex items-center gap-2 rounded-full bg-zinc-800 px-3 py-1.5 text-sm">
          {f.type.startsWith('audio/') ? '🎙️' : f.type.startsWith('image/') ? '🖼️' : '📎'}
          <span className="max-w-40 truncate">{f.name}</span>
          <button type="button" aria-label="Retirer" onClick={() => props.onRemove(i)} className="text-zinc-400">
            ✕
          </button>
        </span>
      ))}
    </Row>
  );
}
