export type PickedFile = { uri: string; name: string; size?: number; mimeType?: string };

// Aperçu de développement uniquement.
export async function uploadFile(_f: PickedFile): Promise<string> {
  throw new Error("l'envoi de fichiers n'est disponible que sur le téléphone");
}
