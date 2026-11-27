import { Alert, type AlertButton } from 'react-native';

/** Boîte de dialogue du système, avec les mêmes boutons qu'`Alert.alert`. */
export const alert = (title: string, message?: string, buttons?: AlertButton[]): void => Alert.alert(title, message, buttons);
