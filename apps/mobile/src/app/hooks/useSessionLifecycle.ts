import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { getCurrentUser, revokeSession } from '../../features/auth/authApi';
import { Api, ApiError, readableError } from '../../shared/api';
import {
  clearSession,
  readSession,
  saveSession,
  type SavedSession,
} from '../../shared/services/session';

export function useSessionLifecycle() {
  const [saved, setSaved] = useState<SavedSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [welcome, setWelcome] = useState(false);
  const [initialUrl, setInitialUrl] = useState(
    __DEV__ ? 'http://127.0.0.1:3000' : 'https://app-btl-2026.onrender.com',
  );
  const [rootError, setRootError] = useState('');
  const current = useRef<SavedSession | null>(null);

  const expire = useCallback((token: string) => {
    if (current.current?.session.token !== token) {
      return;
    }
    current.current = null;
    setSaved(null);
    setRootError('Phiên đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.');
    void clearSession().catch(() =>
      setRootError(
        'Không xoá được phiên trong kho bảo mật. Hãy xoá dữ liệu ứng dụng trước khi bàn giao thiết bị.',
      ),
    );
  }, []);

  const sessionToken = saved?.session.token;
  const expireCurrentSession = useCallback(() => {
    if (sessionToken) {
      expire(sessionToken);
    }
  }, [expire, sessionToken]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const value = await readSession();
        if (!alive || !value) {
          return;
        }
        setInitialUrl(value.baseUrl);
        await getCurrentUser(new Api(value.baseUrl, value.session.token));
        if (alive) {
          current.current = value;
          setSaved(value);
        }
      } catch (e) {
        if (alive) {
          if (e instanceof ApiError && e.status === 401) {
            try {
              await clearSession();
              setRootError('Phiên cũ đã hết hạn. Đăng nhập lại để tiếp tục.');
            } catch {
              setRootError(
                'Không xoá được phiên cũ trong kho bảo mật. Hãy thử khởi động lại ứng dụng.',
              );
            }
          } else {
            setRootError(`Chưa khôi phục được phiên: ${readableError(e)}`);
          }
        }
      } finally {
        if (alive) {
          setRestoring(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!saved) {
      return;
    }
    const timer = setTimeout(
      () => expire(saved.session.token),
      Math.min(
        Math.max(0, Date.parse(saved.session.expiresAt) - Date.now()),
        2147483647,
      ),
    );
    const subscription = AppState.addEventListener('change', state => {
      if (
        state === 'active' &&
        Date.parse(saved.session.expiresAt) <= Date.now()
      ) {
        expire(saved.session.token);
      }
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [saved, expire]);

  const loggedIn = async (value: SavedSession) => {
    try {
      await saveSession(value);
    } catch (e) {
      void revokeSession(new Api(value.baseUrl, value.session.token)).catch(
        () => {},
      );
      throw new Error(`Không lưu được phiên bảo mật: ${readableError(e)}`);
    }
    current.current = value;
    setWelcome(true);
    setSaved(value);
    setInitialUrl(value.baseUrl);
    setRootError('');
  };

  const logout = async () => {
    const value = current.current;
    current.current = null;
    setSaved(null);
    setRootError('');
    try {
      await clearSession();
    } catch {
      setRootError(
        'Không xoá được kho phiên bảo mật. Hãy xoá dữ liệu ứng dụng trước khi bàn giao thiết bị.',
      );
    }
    if (value) {
      try {
        await revokeSession(new Api(value.baseUrl, value.session.token));
      } catch {
        setRootError(
          'Đã thoát trên thiết bị. Chưa thu hồi được phiên máy chủ do lỗi mạng; phiên cũ còn hiệu lực đến hạn.',
        );
      }
    }
  };

  return {
    saved,
    restoring,
    welcome,
    initialUrl,
    rootError,
    expireCurrentSession,
    loggedIn,
    logout,
  };
}
