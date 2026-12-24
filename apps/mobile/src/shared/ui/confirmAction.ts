import { showAppAlert } from './AppAlertHost';

export function confirmAction(
  title: string,
  detail: string,
  action: () => void,
) {
  showAppAlert({
    title,
    message: detail,
    buttons: [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xác nhận', style: 'destructive', onPress: action },
    ],
  });
}
