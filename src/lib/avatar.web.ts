import { getDocumentAsync } from 'expo-document-picker';

const MAX_PX = 256;

/** Redimensionne l'image en carré/miniature JPEG (data URL légère compatible CSP et localStorage). */
function toDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_PX / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('canvas indisponible');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image illisible.'));
    };
    img.src = url;
  });
}

/** Ouvre le sélecteur d'image et renvoie une data URL prête à afficher et stocker. */
export async function pickAvatar(): Promise<string | null> {
  const res = await getDocumentAsync({ type: 'image/*', multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0] as { uri: string; file?: Blob };
  const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
  return toDataUrl(blob);
}

/** Rien à supprimer sur disque côté web : la data URL est retirée du store. */
export function deleteAvatar(): void {}
