import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { Api, normalizeBaseUrl } from '../../../shared/api';
import { signInWithEmail } from '../../../shared/services/firebaseAuth';
import {
  signInWithGoogle,
  type GoogleSignInConfig,
} from '../../../shared/services/googleSignIn';
import type { SavedSession } from '../../../shared/services/session';
import type { Task } from '../../../shared/ui';
import { getCapabilities } from '../../system/systemApi';
import {
  completeSetupProfile,
  getGoogleSignInConfig,
  getProfileForSetup,
  requestOtp,
  revokeSession,
  verifyOtp,
  type OtpChallenge,
} from '../authApi';

export function useAuthFlow({
  initialUrl,
  onLogin,
  task,
}: {
  initialUrl: string;
  onLogin: (value: SavedSession) => Promise<void>;
  task: Task;
}) {
  const [intent, setIntent] = useState<'login' | 'register'>('register');
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [authOpen, setAuthOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [phone, setPhone] = useState('+84');
  const [otpCode, setOtpCode] = useState('');
  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(null);
  const [url, setUrl] = useState(initialUrl);
  const [consent, setConsent] = useState(false);
  const [provider, setProvider] = useState<GoogleSignInConfig | null>(null);
  const [otpAvailable, setOtpAvailable] = useState(false);
  const [pending, setPending] = useState<SavedSession | null>(null);
  const pendingRef = useRef<SavedSession | null>(null);
  const [name, setName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState('other');

  const connect = (value: string) =>
    task.run(async () => {
      setProvider(null);
      const client = new Api(normalizeBaseUrl(value));
      const [googleRes, capRes] = await Promise.all([
        getGoogleSignInConfig(client),
        getCapabilities(client).catch(() => null),
      ]);
      setProvider(googleRes.data);
      const otpCap = Array.isArray(capRes?.data)
        ? capRes.data.find(item => item.name === 'otp')
        : undefined;
      const canOtp = otpCap?.mode === 'demo' || otpCap?.mode === 'real';
      setOtpAvailable(canOtp);
      if (!canOtp) {
        setAuthMethod('email');
      }
    });

  useEffect(() => {
    void connect(initialUrl);
    // Initial probe only; edited URL uses explicit reconnect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      const value = pendingRef.current;
      if (value) {
        void revokeSession(new Api(value.baseUrl, value.session.token)).catch(
          () => { },
        );
      }
    },
    [],
  );

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pending || task.busy) {
        return true;
      }
      if (authOpen) {
        setAuthOpen(false);
        setPassword('');
        setConfirmation('');
        return true;
      }
      return false;
    });
    return () => listener.remove();
  }, [pending, authOpen, task.busy]);

  const finish = async (value: SavedSession) => {
    pendingRef.current = value;
    try {
      const { data: profile } = await getProfileForSetup(
        new Api(value.baseUrl, value.session.token),
      );
      if (!profile.dateOfBirth || !profile.displayName?.trim()) {
        setName(profile.displayName ?? '');
        setBirthday(profile.dateOfBirth ?? '');
        setGender(profile.gender || 'other');
        setPending(value);
        return;
      }
      await onLogin(value);
      pendingRef.current = null;
    } catch (error) {
      pendingRef.current = null;
      void revokeSession(new Api(value.baseUrl, value.session.token)).catch(
        () => { },
      );
      throw error;
    }
  };

  const google = () =>
    task.run(async () => {
      if (!consent) {
        throw new Error('Vui lòng xác nhận bạn đủ 18 tuổi để tiếp tục.');
      }
      const baseUrl = normalizeBaseUrl(url);
      const session = await signInWithGoogle(new Api(baseUrl));
      if (session) {
        await finish({ baseUrl, session });
      }
    });

  const emailAuth = () =>
    task.run(async () => {
      if (!consent) {
        throw new Error('Vui lòng xác nhận bạn đủ 18 tuổi để tiếp tục.');
      }
      if (intent === 'register' && password !== confirmation) {
        throw new Error('Hai mật khẩu chưa trùng nhau. Vui lòng kiểm tra lại.');
      }
      const baseUrl = normalizeBaseUrl(url);
      const session = await signInWithEmail(
        new Api(baseUrl),
        intent,
        email.trim(),
        password,
      );
      setPassword('');
      setConfirmation('');
      await finish({ baseUrl, session });
    });

  const submitSetup = () =>
    task.run(async () => {
      if (!pending) {
        return;
      }
      await completeSetupProfile(
        new Api(pending.baseUrl, pending.session.token),
        {
          displayName: name.trim(),
          dateOfBirth: birthday,
          gender,
        },
      );
      const value = {
        ...pending,
        session: {
          ...pending.session,
          user: { ...pending.session.user, displayName: name.trim() },
        },
      };
      try {
        await onLogin(value);
        pendingRef.current = null;
      } catch (error) {
        pendingRef.current = null;
        setPending(null);
        throw error;
      }
    });

  const leaveSetup = () =>
    task.run(async () => {
      const value = pendingRef.current;
      pendingRef.current = null;
      setPending(null);
      if (value) {
        try {
          await revokeSession(new Api(value.baseUrl, value.session.token));
        } catch {
          task.setNotice(
            'Đã thoát trên thiết bị. Chưa xác nhận thu hồi phiên máy chủ; phiên sẽ hết hạn tự động.',
          );
        }
      }
    });

  const requestPhoneOtp = () =>
    task.run(async () => {
      if (!consent) {
        throw new Error('Vui lòng xác nhận bạn đủ 18 tuổi để tiếp tục.');
      }
      const trimmed = phone.trim();
      const normalized = trimmed.startsWith('0')
        ? `+84${trimmed.slice(1)}`
        : trimmed;
      const baseUrl = normalizeBaseUrl(url);
      const { data } = await requestOtp(new Api(baseUrl), normalized);
      setPhone(normalized);
      setOtpChallenge(data);
      setOtpCode('');
      if (data.demoCode) {
        task.setNotice(
          `Chế độ demo (chưa nối SMS gateway) · Mã OTP: ${data.demoCode}`,
        );
      }
    });

  const verifyPhoneOtp = () =>
    task.run(async () => {
      if (!otpChallenge) {
        return;
      }
      const baseUrl = normalizeBaseUrl(url);
      const { data: session } = await verifyOtp(
        new Api(baseUrl),
        otpChallenge.challengeId,
        otpCode.trim(),
      );
      setOtpChallenge(null);
      setOtpCode('');
      await finish({ baseUrl, session });
    });

  const resetPhoneOtp = () => {
    setOtpChallenge(null);
    setOtpCode('');
  };

  return {
    intent,
    setIntent,
    authMethod,
    setAuthMethod,
    authOpen,
    setAuthOpen,
    email,
    setEmail,
    password,
    setPassword,
    confirmation,
    setConfirmation,
    phone,
    setPhone,
    otpCode,
    setOtpCode,
    otpChallenge,
    url,
    setUrl,
    consent,
    setConsent,
    provider,
    setProvider,
    otpAvailable,
    pending,
    name,
    setName,
    birthday,
    setBirthday,
    gender,
    setGender,
    connect,
    google,
    emailAuth,
    requestPhoneOtp,
    verifyPhoneOtp,
    resetPhoneOtp,
    submitSetup,
    leaveSetup,
  };
}
