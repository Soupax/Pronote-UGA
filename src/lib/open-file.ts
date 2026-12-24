import { File } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { newCacheDir, type CacheFolder } from './cache';
import { downloadCapped } from './download';
import { DOWNLOAD_TOO_LARGE, MAX_DOWNLOAD_BYTES } from './file-limits';
import { attachmentRequest } from './mail';
import { fileUrl, type Content } from './moodle';
import type { Attachment } from './zimbra';

async function open(folder: CacheFolder, name: string, mimetype: string | undefined, url: string, headers?: Record<string, string>, announcedSize?: number) {
  if (announcedSize !== undefined && announcedSize > MAX_DOWNLOAD_BYTES) throw new Error(DOWNLOAD_TOO_LARGE);
  let file: File;
  const dir = newCacheDir(folder);
  try {
    const safe = name.replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+/, '') || 'fichier';
    const download = await downloadCapped(url, new File(dir, safe), headers, MAX_DOWNLOAD_BYTES, DOWNLOAD_TOO_LARGE, true);
    file = download.file;
  } catch (e) {
    try {
      dir.delete();
    } catch {
      // Le cache sera vidé au prochain passage.
    }
    if (e instanceof Error && e.message === DOWNLOAD_TOO_LARGE) throw e;
    // Message volontairement générique : l'erreur d'origine peut contenir un jeton.
    throw new Error('Téléchargement impossible.');
  }
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: file.contentUri,
        type: mimetype,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      });
      return;
    } catch {
      // Aucune app pour ce format : on propose le partage.
    }
  }
  await Sharing.shareAsync(file.uri, { mimeType: mimetype });
}

export const openMoodleFile = async (token: string, c: Content): Promise<void> =>
  open('moodle', c.filename, c.mimetype, fileUrl(token, c.fileurl), undefined, c.filesize);

export async function openAttachment(id: string, a: Attachment): Promise<void> {
  const { url, headers } = await attachmentRequest(id, a.part);
  await open('mail', a.filename, a.mimetype, url, headers);
}
