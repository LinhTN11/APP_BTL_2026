import * as Keychain from 'react-native-keychain';
import {
  authenticateBiometricLock,
  disableBiometricLock,
  enableBiometricLock,
  getSupportedBiometryLabel,
  isBiometricLockEnabled,
} from '../src/shared/services/biometrics';

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only' },
  ACCESS_CONTROL: { BIOMETRY_ANY_OR_DEVICE_PASSCODE: 'bio-or-pass' },
  AUTHENTICATION_TYPE: { DEVICE_PASSCODE_OR_BIOMETRICS: 'auth-bio-or-pass' },
  BIOMETRY_TYPE: {
    FINGERPRINT: 'Fingerprint',
    FACE: 'Face',
    IRIS: 'Iris',
  },
  getSupportedBiometryType: jest.fn(),
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

test('detects Android Fingerprint label', async () => {
  (Keychain.getSupportedBiometryType as jest.Mock).mockResolvedValue('Fingerprint');
  expect(await getSupportedBiometryLabel()).toBe('Vân tay');
});

test('enables biometric lock using device-only keychain with biometry access control', async () => {
  (Keychain.getSupportedBiometryType as jest.Mock).mockResolvedValue('Fingerprint');
  (Keychain.setGenericPassword as jest.Mock).mockResolvedValue({ service: 'ok' });
  const res = await enableBiometricLock();
  expect(res.ok).toBe(true);
  expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
    'gap-lock',
    'unlocked',
    expect.objectContaining({
      service: 'vn.gap.biometric.lock',
      accessControl: 'bio-or-pass',
    }),
  );
});

test('returns false when biometry is unavailable on device', async () => {
  (Keychain.getSupportedBiometryType as jest.Mock).mockResolvedValue(null);
  const res = await enableBiometricLock();
  expect(res.ok).toBe(false);
});

test('authenticates and disables biometric lock cleanly', async () => {
  (Keychain.getGenericPassword as jest.Mock).mockResolvedValue({
    password: '1',
  });
  expect(await isBiometricLockEnabled()).toBe(true);

  (Keychain.getGenericPassword as jest.Mock).mockResolvedValue({
    password: 'unlocked',
  });
  expect(await authenticateBiometricLock()).toEqual({ ok: true });

  await disableBiometricLock();
  expect(Keychain.resetGenericPassword).toHaveBeenCalledTimes(2);
});
