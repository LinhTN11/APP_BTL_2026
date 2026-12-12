import { Alert } from 'react-native';

export function confirmAction(
  title: string,
  detail: string,
  action: () => void,
) {
  Alert.alert(title, detail, [
    { text: 'Hủy', style: 'cancel' },
    { text: 'Xác nhận', style: 'destructive', onPress: action },
  ]);
}
