import type { Content } from './moodle';
import type { Attachment } from './zimbra';

const unavailable = async (): Promise<void> => {
  throw new Error("L'ouverture des fichiers n'est disponible que sur le téléphone.");
};
export const openMoodleFile = (_token: string, _c: Content) => unavailable();
export const openAttachment = (_id: string, _a: Attachment) => unavailable();
