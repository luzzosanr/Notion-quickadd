import { MAX_UPLOAD_BYTES } from './config.js';
import { calloutWarning, uploadFileBlock } from './notion.js';

export interface RawInput {
  fields: Record<string, unknown>;
  files: File[];
}

/** Lit un corps JSON ou multipart (champs + fichiers « files »). */
export async function readInput(request: Request): Promise<RawInput | null> {
  const type = request.headers.get('content-type') ?? '';
  try {
    if (type.includes('multipart/form-data')) {
      const form = await request.formData();
      const fields: Record<string, unknown> = {};
      const files: File[] = [];
      for (const [key, value] of form.entries()) {
        if (typeof value === 'string') fields[key] = value;
        else if (key === 'files') files.push(value);
      }
      return { fields, files };
    }
    return { fields: (await request.json()) as Record<string, unknown>, files: [] };
  } catch {
    return null;
  }
}

/** Envoie les pièces jointes ; un fichier refusé devient un bloc d'alerte au lieu de tout faire échouer. */
export async function attachmentBlocks(files: File[]) {
  const blocks: Record<string, unknown>[] = [];
  const warnings: string[] = [];
  for (const f of files) {
    const name = f.name || 'fichier';
    if (f.size > MAX_UPLOAD_BYTES) {
      const msg = `Pièce jointe non envoyée : ${name}, trop lourde`;
      warnings.push(msg);
      blocks.push(calloutWarning(msg));
      continue;
    }
    try {
      blocks.push(await uploadFileBlock(f));
    } catch (e) {
      console.error('upload failed', (e as { status?: number }).status);
      const msg = `Pièce jointe non envoyée : ${name}`;
      warnings.push(msg);
      blocks.push(calloutWarning(msg));
    }
  }
  return { blocks, warnings };
}
