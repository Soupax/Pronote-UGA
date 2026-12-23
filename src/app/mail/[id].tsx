import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { goBack as back, useGoBack } from '@/components/form-screen';
import { MailReader } from '@/components/mail-reader';
import { Header, IconBtn } from '@/components/ui';
import { useTheme } from '@/theme';

export default function MailView() {
  const goBack = useGoBack();
  const C = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Message" hideNav left={<IconBtn name="arrow-back" label="Retour" onPress={back} />} />
      <MailReader id={id} onDeleted={() => goBack()} />
    </View>
  );
}
