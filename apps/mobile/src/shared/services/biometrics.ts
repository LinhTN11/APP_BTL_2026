import * as Keychain from 'react-native-keychain';

const BIOMETRIC_FLAG_SERVICE = 'vn.gap.biometric.enabled';
const BIOMETRIC_SECRET_SERVICE = 'vn.gap.biometric.lock';

export type BiometryLabel = 'Vân tay' | 'Khuôn mặt' | 'Mống mắt' | 'Sinh trắc học';

export async function getSupportedBiometryLabel(): Promise<BiometryLabel | null> {
  try {
    if (typeof Keychain.getSupportedBiometryType !== 'function') {
      return null;
    }
    const type = await Keychain.getSupportedBiometryType();
    if (!type) {
      return null;
    }
    switch (type) {
      case Keychain.BIOMETRY_TYPE?.FINGERPRINT:
      case Keychain.BIOMETRY_TYPE?.TOUCH_ID:
        return 'Vân tay';
      case Keychain.BIOMETRY_TYPE?.FACE:
      case Keychain.BIOMETRY_TYPE?.FACE_ID:
        return 'Khuôn mặt';
      case Keychain.BIOMETRY_TYPE?.IRIS:
      case Keychain.BIOMETRY_TYPE?.OPTIC_ID:
        return 'Mống mắt';
      default:
        return 'Sinh trắc học';
    }
  } catch {
    return null;
  }
}

export async function isBiometricLockEnabled(): Promise<boolean> {
  try {
    const res = await Keychain.getGenericPassword({
      service: BIOMETRIC_FLAG_SERVICE,
    });
    return !!res && res.password === '1';
  } catch {
    return false;
  }
}

export async function enableBiometricLock(): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    const label = await getSupportedBiometryLabel();
    if (!label) {
      return {
        ok: false,
        message:
          'Thiết bị chưa đăng ký vân tay hoặc khuôn mặt trong Cài đặt Android.',
      };
    }
    const saved = await Keychain.setGenericPassword('gap-lock', 'unlocked', {
      service: BIOMETRIC_SECRET_SERVICE,
      accessible: Keychain.ACCESSIBLE?.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      accessControl:
        Keychain.ACCESS_CONTROL?.BIOMETRY_ANY_OR_DEVICE_PASSCODE,
      authenticationPrompt: {
        title: 'Bật khóa sinh trắc học',
        subtitle: `Xác nhận ${label.toLowerCase()} để kích hoạt khóa ứng dụng Gặp`,
        cancel: 'Hủy',
      },
    });
    if (!saved) {
      return {
        ok: false,
        message: 'Không thể lưu khóa sinh trắc học trên thiết bị này.',
      };
    }
    await Keychain.setGenericPassword('gap-lock-flag', '1', {
      service: BIOMETRIC_FLAG_SERVICE,
      accessible: Keychain.ACCESSIBLE?.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: 'Xác thực sinh trắc học bị hủy hoặc chưa khả dụng trên thiết bị.',
    };
  }
}

export async function disableBiometricLock(): Promise<void> {
  await Promise.allSettled([
    Keychain.resetGenericPassword({ service: BIOMETRIC_FLAG_SERVICE }),
    Keychain.resetGenericPassword({ service: BIOMETRIC_SECRET_SERVICE }),
  ]);
}

export async function authenticateBiometricLock(): Promise<{
  ok: boolean;
  cancelled?: boolean;
}> {
  try {
    const result = await Keychain.getGenericPassword({
      service: BIOMETRIC_SECRET_SERVICE,
      authenticationPrompt: {
        title: 'Mở khóa Gặp',
        subtitle: 'Xác thực vân tay, khuôn mặt hoặc mã PIN thiết bị để tiếp tục',
        cancel: 'Hủy',
      },
    });
    return { ok: !!result && result.password === 'unlocked' };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    return {
      ok: false,
      cancelled: msg.includes('cancel') || msg.includes('user'),
    };
  }
}
