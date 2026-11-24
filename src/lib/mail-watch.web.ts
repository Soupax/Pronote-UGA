export const mailNotifyOn = (): boolean => false;
export const canNotifyMail = (): boolean => false;
export const markMailSeen = (_list: unknown[]): void => {};
export const setMailNotify = async (_on: boolean): Promise<string> => 'Disponible uniquement sur le téléphone.';
export const startMailWatch = (_openMail: () => void) => () => {};
