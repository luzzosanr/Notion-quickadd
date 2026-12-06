/** Pont vers l'APK quand l'écran tourne dans le pop-up Android (WebView). */
interface NativeBridge {
  close(): void;
  setCode(code: string): void;
  sharedPayload(): string;
}

const bridge = (): NativeBridge | undefined => (window as unknown as { QuickAddNative?: NativeBridge }).QuickAddNative;

export const isPopup = () => Boolean(bridge());

export function closePopup() {
  bridge()?.close();
}

export function shareCodeWithNative(code: string) {
  bridge()?.setCode(code);
}

/** Contenu partagé via le menu Partager d'Android (pop-up). */
export function nativeShared(): { text: string; files: File[] } | null {
  const b = bridge();
  if (!b) return null;
  try {
    const data = JSON.parse(b.sharedPayload()) as { text: string; files: { name: string; type: string; b64: string }[] } | null;
    if (!data) return null;
    const files = data.files.map((f) => {
      const bin = atob(f.b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new File([bytes], f.name, { type: f.type });
    });
    return { text: data.text, files };
  } catch {
    return null;
  }
}
