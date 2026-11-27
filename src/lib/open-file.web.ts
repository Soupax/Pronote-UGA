import { desktop, type Bridge } from './desktop';
import { attachmentRequest } from './mail';
import { fileUrl, type Content } from './moodle';
import type { Attachment } from './zimbra';

type Request = Parameters<Bridge['openFile']>[0];

/** Téléchargé par Electron, puis ouvert avec l'application habituelle de l'ordinateur. */
async function open(req: Request): Promise<void> {
  if (!desktop) throw new Error("L'ouverture des fichiers n'est disponible que dans l'app.");
  const r = await desktop.openFile(req).catch(() => {
    // Message volontairement générique : l'erreur d'origine peut contenir un jeton.
    throw new Error('Téléchargement impossible.');
  });
  if (r === 'risky') throw new Error('Par sécurité, ce type de fichier n’est pas ouvert : il est affiché dans son dossier.');
  if (r === 'noapp') throw new Error('Aucune application pour ouvrir ce fichier : il est affiché dans son dossier.');
}

export const openMoodleFile = (token: string, c: Content): Promise<void> =>
  open({ folder: 'moodle', name: c.filename, url: fileUrl(token, c.fileurl) });

export async function openAttachment(id: string, a: Attachment): Promise<void> {
  const { url, headers } = await attachmentRequest(id, a.part);
  await open({ folder: 'mail', name: a.filename, url, headers });
}
