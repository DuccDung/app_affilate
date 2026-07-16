import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { api, ApiError } from './api';
import { clearSession, loadSession, saveSession } from './sessionStore';
import { registerPushDevice, unregisterPushDevice } from './push';
import {
  Badge,
  BrandMark,
  Card,
  ChipGroup,
  DataBlock,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  MessageBanner,
  PrimaryButton,
  StatRow,
  TextField,
} from './components';
import { tokens } from './design';
import {
  compact,
  dateTime,
  isHttpUrl,
  isValidPhone,
  money,
  normalizePhone,
  payloadData,
  percent,
  readItems,
  readPagination,
  safeJson,
} from './format';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const NAV_ITEMS = [
  { key: 'home', label: 'Tổng quan', icon: 'home' },
  { key: 'account', label: 'Tài khoản', icon: 'user' },
  { key: 'orders', label: 'Đơn hàng', icon: 'package' },
  { key: 'withdrawals', label: 'Rút tiền', icon: 'credit-card' },
  { key: 'notifications', label: 'Thông báo', icon: 'bell' },
  { key: 'tasks', label: 'Nhiệm vụ', icon: 'gift' },
  { key: 'referrals', label: 'Giới thiệu', icon: 'share-2' },
  { key: 'balance', label: 'Biến động ví', icon: 'activity' },
  { key: 'logs', label: 'Nhật ký', icon: 'clock' },
  { key: 'security', label: 'Bảo mật', icon: 'shield' },
  { key: 'sessions', label: 'Phiên', icon: 'monitor' },
  { key: 'devices', label: 'Thiết bị', icon: 'smartphone' },
  { key: 'pages', label: 'Chính sách', icon: 'file-text' },
];

const CHAT_COMMANDS = [
  { command: '/huongdan', label: 'Hướng dẫn', description: 'xem hướng dẫn sử dụng', screen: 'home', icon: 'book-open' },
  { command: '/sodu', label: 'Số dư', description: 'xem số dư ví', screen: 'account', icon: 'credit-card' },
  { command: '/donhang', label: 'Đơn hàng', description: 'xem đơn hoàn tiền', screen: 'orders', icon: 'package' },
  { command: '/thongbao', label: 'Thông báo', description: 'xem thông báo chưa đọc', screen: 'notifications', icon: 'inbox' },
  { command: '/doctatca', label: 'Đọc tất cả', description: 'đánh dấu tất cả thông báo đã đọc', screen: 'notifications', icon: 'check-circle' },
  { command: '/lichsurut', label: 'Lịch sử rút', description: 'xem lịch sử rút tiền', screen: 'withdrawals', icon: 'clock' },
  { command: '/ruttien', label: 'Rút tiền', description: 'tạo yêu cầu rút tiền từng bước', screen: 'withdrawals', icon: 'send' },
  { command: '/capnhat', label: 'Cập nhật hồ sơ', description: 'cập nhật họ tên và số điện thoại', screen: 'account', icon: 'user' },
  { command: '/doimatkhau', label: 'Đổi mật khẩu', description: 'đổi mật khẩu tài khoản', screen: 'account', icon: 'lock' },
  { command: '/xoataikhoan', label: 'Xóa tài khoản', description: 'tự xóa tài khoản nếu hệ thống cho phép', screen: 'account', icon: 'trash-2' },
  { command: '/xoachat', label: 'Xóa chat', description: 'xóa nội dung chat hiện tại', screen: 'home', icon: 'trash' },
  { command: '/dangxuat', label: 'Đăng xuất', description: 'đăng xuất tài khoản hiện tại', screen: 'logout', icon: 'log-out' },
];

const QUICK_ACTIONS = [
  { key: 'home', label: 'Hướng dẫn', icon: 'book-open' },
  { key: 'account', label: 'Số dư', icon: 'credit-card' },
  { key: 'orders', label: 'Đơn hàng', icon: 'package' },
  { key: 'withdrawals', label: 'Rút tiền', icon: 'credit-card' },
];

const SCREEN_COMMANDS = {
  home: '/huongdan',
  account: '/sodu',
  orders: '/donhang',
  withdrawals: '/ruttien',
  notifications: '/thongbao',
  tasks: '/nhiemvu',
  referrals: '/gioithieu',
  balance: '/sodu',
  logs: '/nhatky',
  security: '/baomat',
  sessions: '/phien',
  devices: '/thietbi',
  pages: '/chinhsach',
};

const initialAuthForm = {
  email: 'test1@gmail.com',
  password: '',
  passwordConfirmation: '',
  name: '',
  phone: '',
  referralCode: '',
  otpCode: '',
  emailOtpCode: '',
  google2faCode: '',
  resetToken: '',
};

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return error?.message || 'Không thể xử lý yêu cầu.';
}

function makeSessionFromPayload(payload, email) {
  const data = payloadData(payload);
  const token = data.token || data.access_token;
  if (!token) {
    throw new Error('API không trả token đăng nhập.');
  }

  const user = data.user || {};
  return {
    token,
    user,
    email: user.email || email,
    tokenType: data.token_type || 'Bearer',
    pushToken: null,
  };
}

function sanitizeQuery(query) {
  return Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
}

function useApiResource(loader, deps, onUnauthorized) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);

  useEffect(() => {
    let alive = true;

    async function run() {
      setLoading(true);
      setError('');
      try {
        const payload = await loader();
        if (alive) setData(payload);
      } catch (error) {
        if (error?.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (alive) setError(getErrorMessage(error));
      } finally {
        if (alive) setLoading(false);
      }
    }

    run();
    return () => {
      alive = false;
    };
  }, [...deps, refreshKey]);

  return { data, setData, loading, error, reload };
}

export default function AppRoot() {
  const [booting, setBooting] = useState(true);
  const [config, setConfig] = useState(null);
  const [session, setSession] = useState(null);
  const [activeScreen, setActiveScreen] = useState('home');
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState(initialAuthForm);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState({ type: '', text: '' });
  const [authContext, setAuthContext] = useState({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [pageViewer, setPageViewer] = useState(null);
  const [globalMessage, setGlobalMessage] = useState({ type: '', text: '' });
  const [composerText, setComposerText] = useState('');
  const [composerBusy, setComposerBusy] = useState(false);
  const [composerCashback, setComposerCashback] = useState(null);

  useEffect(() => {
    let alive = true;

    async function boot() {
      try {
        const [configPayload, savedSession] = await Promise.all([
          api.config().catch(() => null),
          loadSession(),
        ]);
        if (!alive) return;
        setConfig(configPayload ? payloadData(configPayload) : null);
        if (savedSession?.token) {
          setSession(savedSession);
        }
      } finally {
        if (alive) setBooting(false);
      }
    }

    boot();
    return () => {
      alive = false;
    };
  }, []);

  const handleUnauthorized = useCallback(async () => {
    await clearSession();
    setSession(null);
    setActiveScreen('home');
    setGlobalMessage({
      type: 'error',
      text: 'Phiên đăng nhập đã hết hạn hoặc token không hợp lệ. Vui lòng đăng nhập lại.',
    });
  }, []);

  const finalizeSession = useCallback(async (payload, email) => {
    const nextSession = makeSessionFromPayload(payload, email);
    setSession(nextSession);
    await saveSession(nextSession);
    setAuthMode('login');
    setAuthForm({ ...initialAuthForm, email: nextSession.email });
    setAcceptedTerms(false);
    setAuthContext({});
    setAuthMessage({ type: '', text: '' });
    setGlobalMessage({ type: 'success', text: 'Đăng nhập thành công.' });
  }, []);

  const updateSession = useCallback(async (patch) => {
    setSession((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      saveSession(next).catch(() => {});
      return next;
    });
  }, []);

  const handleLogout = useCallback(async () => {
    if (session?.token && session?.pushToken) {
      unregisterPushDevice(session.token, session.pushToken).catch(() => {});
    }
    await clearSession();
    setSession(null);
    setActiveScreen('home');
    setGlobalMessage({ type: '', text: '' });
  }, [session]);

  const handleComposerSubmit = useCallback(async () => {
    const value = composerText.trim();
    if (!value || composerBusy) return;

    setGlobalMessage({ type: '', text: '' });
    const normalized = value.toLowerCase();
    const command = CHAT_COMMANDS.find(
      (item) => normalized === item.command || normalized.startsWith(`${item.command} `)
    );

    if (command) {
      if (command.command === '/dangxuat') {
        setComposerText('');
        await handleLogout();
        return;
      }
      if (command.command === '/xoachat') {
        setComposerCashback(null);
        setGlobalMessage({ type: 'success', text: 'Đã xóa nội dung chat hiện tại.' });
      }
      setActiveScreen(command.screen);
      setComposerText('');
      return;
    }

    if (!isHttpUrl(value)) {
      setGlobalMessage({
        type: 'info',
        text: 'Dán link sản phẩm Shopee hoặc TikTok Shop, hoặc dùng một lệnh nhanh bên dưới.',
      });
      return;
    }

    if (!session?.token) {
      setGlobalMessage({ type: 'error', text: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.' });
      return;
    }

    setComposerBusy(true);
    setComposerCashback(null);
    setActiveScreen('home');
    try {
      const payload = await api.cashback.link(session.token, { url: value });
      setComposerCashback(payload);
      setComposerText('');
      setGlobalMessage({ type: 'success', text: 'Đã tạo link hoàn tiền.' });
    } catch (error) {
      if (error?.status === 401) {
        handleUnauthorized();
        return;
      }
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setComposerBusy(false);
    }
  }, [composerBusy, composerText, handleLogout, handleUnauthorized, session?.token]);

  const handleAuthSubmit = async () => {
    setAuthMessage({ type: '', text: '' });
    const email = authForm.email.trim();
    const phone = normalizePhone(authForm.phone);

    if (authMode === 'forgot') {
      if (!EMAIL_PATTERN.test(email)) {
        setAuthMessage({ type: 'error', text: 'Email không hợp lệ.' });
        return;
      }
      setAuthBusy(true);
      try {
        const payload = await api.auth.forgotPassword({ email });
        setAuthMessage({ type: 'success', text: payload.message || 'Đã gửi email đặt lại mật khẩu.' });
        setAuthMode('reset');
      } catch (error) {
        setAuthMessage({ type: 'error', text: getErrorMessage(error) });
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (authMode === 'reset') {
      if (!email || !authForm.resetToken || !authForm.password || !authForm.passwordConfirmation) {
        setAuthMessage({ type: 'error', text: 'Vui lòng nhập đầy đủ email, token và mật khẩu mới.' });
        return;
      }
      setAuthBusy(true);
      try {
        const payload = await api.auth.resetPassword({
          email,
          token: authForm.resetToken.trim(),
          password: authForm.password,
          password_confirmation: authForm.passwordConfirmation,
        });
        setAuthMessage({ type: 'success', text: payload.message || 'Đặt lại mật khẩu thành công.' });
        setAuthMode('login');
      } catch (error) {
        setAuthMessage({ type: 'error', text: getErrorMessage(error) });
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (authMode === 'twoFactor') {
      if (!authContext.challengeToken) {
        setAuthMessage({ type: 'error', text: 'Thiếu challenge_token.' });
        return;
      }
      if (!authForm.google2faCode && !authForm.emailOtpCode) {
        setAuthMessage({ type: 'error', text: 'Vui lòng nhập mã Google Authenticator hoặc OTP email.' });
        return;
      }
      setAuthBusy(true);
      try {
        const payload = await api.auth.login2fa({
          challenge_token: authContext.challengeToken,
          google2fa_code: authForm.google2faCode.trim() || undefined,
          email_otp_code: authForm.emailOtpCode.trim() || undefined,
        });
        await finalizeSession(payload, authContext.email || email);
      } catch (error) {
        setAuthMessage({ type: 'error', text: getErrorMessage(error) });
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (authMode === 'verifyEmail') {
      if (!email || !authForm.otpCode) {
        setAuthMessage({ type: 'error', text: 'Vui lòng nhập email và mã OTP xác minh.' });
        return;
      }
      setAuthBusy(true);
      try {
        const payload = await api.auth.verifyEmail({
          email,
          otp_code: authForm.otpCode.trim(),
          verification_token: authContext.verificationToken,
        });
        await finalizeSession(payload, email);
      } catch (error) {
        setAuthMessage({ type: 'error', text: getErrorMessage(error) });
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (!email || !authForm.password) {
      setAuthMessage({ type: 'error', text: 'Vui lòng nhập email và mật khẩu.' });
      return;
    }

    if (authMode === 'register') {
      if (!EMAIL_PATTERN.test(email)) {
        setAuthMessage({ type: 'error', text: 'Email không hợp lệ.' });
        return;
      }
      if (phone && !isValidPhone(phone)) {
        setAuthMessage({ type: 'error', text: 'Số điện thoại không hợp lệ. Vui lòng nhập 9-15 chữ số.' });
        return;
      }
      if (!PASSWORD_PATTERN.test(authForm.password)) {
        setAuthMessage({
          type: 'error',
          text: 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
        });
        return;
      }
      if (authForm.password !== authForm.passwordConfirmation) {
        setAuthMessage({ type: 'error', text: 'Mật khẩu nhập lại chưa khớp.' });
        return;
      }
      if (!acceptedTerms) {
        setAuthMessage({ type: 'error', text: 'Bạn cần đồng ý điều khoản và chính sách trước khi đăng ký.' });
        return;
      }
    }

    setAuthBusy(true);
    try {
      const body =
        authMode === 'register'
          ? {
              email,
              password: authForm.password,
              password_confirmation: authForm.passwordConfirmation,
              name: authForm.name.trim() || undefined,
              phone: phone || undefined,
              referral_code: authForm.referralCode.trim() || undefined,
              device_name: `Expo ${Platform.OS}`,
            }
          : {
              email,
              password: authForm.password,
              device_name: `Expo ${Platform.OS}`,
            };

      const payload =
        authMode === 'register' ? await api.auth.register(body) : await api.auth.login(body);
      const data = payloadData(payload);

      if (data.email_verification_required) {
        setAuthContext({
          email,
          verificationToken: data.verification_token,
        });
        setAuthMode('verifyEmail');
        setAuthMessage({ type: 'info', text: 'Tài khoản cần xác minh email trước khi sử dụng.' });
        return;
      }

      if (data.challenge_token) {
        setAuthContext({
          email,
          challengeToken: data.challenge_token,
          methods: data.methods || [],
        });
        setAuthMode('twoFactor');
        setAuthMessage({ type: 'info', text: 'Tài khoản đang bật bảo mật 2 lớp. Vui lòng nhập OTP.' });
        return;
      }

      await finalizeSession(payload, email);
    } catch (error) {
      setAuthMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendAuthCode = async () => {
    setAuthBusy(true);
    setAuthMessage({ type: '', text: '' });
    try {
      if (authMode === 'twoFactor') {
        const payload = await api.auth.resend2fa({
          challenge_token: authContext.challengeToken,
          email: authContext.email || authForm.email.trim(),
        });
        setAuthMessage({ type: 'success', text: payload.message || 'Đã gửi lại mã OTP.' });
      }
      if (authMode === 'verifyEmail') {
        const payload = await api.auth.resendVerifyEmail({
          email: authContext.email || authForm.email.trim(),
        });
        setAuthMessage({ type: 'success', text: payload.message || 'Đã gửi lại mã xác minh email.' });
      }
    } catch (error) {
      setAuthMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setAuthBusy(false);
    }
  };

  const activeTitle = useMemo(
    () => NAV_ITEMS.find((item) => item.key === activeScreen)?.label || 'Tổng quan',
    [activeScreen]
  );
  const activeCommand = SCREEN_COMMANDS[activeScreen] || `/${activeScreen}`;

  if (pageViewer) {
    return (
      <PolicyViewer
        slug={pageViewer.slug}
        title={pageViewer.title}
        onClose={() => setPageViewer(null)}
      />
    );
  }

  if (booting) {
    return (
      <SafeAreaView style={styles.bootRoot}>
        <StatusBar style="dark" />
        <BrandMark size={82} />
        <Text style={styles.bootTitle}>Hoàn Tiền Mua Hàng</Text>
        <LoadingState label="Đang khởi động ứng dụng..." />
      </SafeAreaView>
    );
  }

  if (!session?.token) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={(mode) => {
          setAuthMode(mode);
          setAuthMessage({ type: '', text: '' });
        }}
        form={authForm}
        setForm={setAuthForm}
        acceptedTerms={acceptedTerms}
        setAcceptedTerms={setAcceptedTerms}
        busy={authBusy}
        message={authMessage}
        onSubmit={handleAuthSubmit}
        onResendCode={handleResendAuthCode}
        onOpenPolicy={(slug, title) => setPageViewer({ slug, title })}
        config={config}
      />
    );
  }

  return (
    <ChatApp
      session={session}
      config={config}
      onLogout={handleLogout}
      onUnauthorized={handleUnauthorized}
      onOpenPolicy={(slug, title) => setPageViewer({ slug, title })}
    />
  );
}

function ChatApp({ session, config, onLogout, onUnauthorized, onOpenPolicy }) {
  const [messages, setMessages] = useState(() => makeInitialChatMessages(session.email));
  const [composer, setComposer] = useState('');
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = React.useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd?.({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [messages.length, busy]);

  const appendMessages = useCallback((nextMessages) => {
    const list = Array.isArray(nextMessages) ? nextMessages : [nextMessages];
    const stamp = Date.now();
    setMessages((current) => [
      ...current,
      ...list.map((message, index) => ({
        id: `${stamp}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        ...message,
      })),
    ]);
  }, []);

  const resetChat = useCallback(() => {
    setMessages(makeInitialChatMessages(session.email));
  }, [session.email]);

  const runApi = useCallback(
    async (action, onSuccess) => {
      setBusy(true);
      try {
        const payload = await action();
        onSuccess(payload);
      } catch (error) {
        if (error?.status === 401) {
          onUnauthorized();
          return;
        }
        appendMessages({ from: 'bot', kind: 'error', text: getErrorMessage(error) });
      } finally {
        setBusy(false);
      }
    },
    [appendMessages, onUnauthorized]
  );

  const executeCommand = useCallback(
    async (rawValue, options = {}) => {
      const value = rawValue.trim();
      if (!value || busy) return;

      const lower = value.toLowerCase();
      const command = lower.split(/\s+/)[0];

      if (!options.skipUserBubble && command !== '/xoachat') {
        appendMessages({ from: 'user', kind: 'text', text: value });
      }

      if (isHttpUrl(value)) {
        await runApi(
          () => api.cashback.link(session.token, { url: value }),
          (payload) => appendMessages({ from: 'bot', kind: 'cashback', payload })
        );
        return;
      }

      switch (command) {
        case '/huongdan':
        case '/help':
          appendMessages({ from: 'bot', kind: 'guide' });
          return;
        case '/taikhoan':
        case '/sodu':
          await runApi(
            () => api.account.get(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'account', payload })
          );
          return;
        case '/donhang':
          await runApi(
            () => api.orders.list(session.token, { per_page: 20 }),
            (payload) => appendMessages({ from: 'bot', kind: 'orders', payload })
          );
          return;
        case '/ruttien':
        case '/lichsurut':
          await runApi(
            () => api.withdrawals.list(session.token, { per_page: 20 }),
            (payload) => appendMessages({ from: 'bot', kind: 'withdrawals', payload, config })
          );
          return;
        case '/thongbao':
          await runApi(
            () => api.notifications.list(session.token, { per_page: 20 }),
            (payload) => appendMessages({ from: 'bot', kind: 'notifications', payload })
          );
          return;
        case '/doctatca':
          await runApi(
            () => api.notifications.readAll(session.token),
            () => appendMessages({ from: 'bot', kind: 'text', text: 'Đã đánh dấu tất cả thông báo đã đọc.' })
          );
          return;
        case '/nhiemvu':
          await runApi(
            () => api.tasks.list(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'tasks', payload })
          );
          return;
        case '/gioithieu':
          await runApi(
            () => api.referrals.get(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'referrals', payload })
          );
          return;
        case '/baomat':
          await runApi(
            () => api.security.get(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'security', payload })
          );
          return;
        case '/chinhsach':
          await runApi(
            () => api.pages.list(),
            (payload) => appendMessages({ from: 'bot', kind: 'pages', payload })
          );
          return;
        case '/capnhat':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Để cập nhật hồ sơ, dùng cú pháp /capnhat Họ tên|Số điện thoại trên hệ thống web hoặc liên hệ hỗ trợ nếu tài khoản cần xác minh.',
          });
          return;
        case '/doimatkhau':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Để đổi mật khẩu, vào mục tài khoản trên hệ thống hoặc dùng chức năng quên mật khẩu ở màn hình đăng nhập.',
          });
          return;
        case '/xoataikhoan':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Yêu cầu xóa tài khoản chỉ thực hiện khi server cho phép và số dư bằng 0. Vui lòng liên hệ hỗ trợ để xác nhận.',
          });
          return;
        case '/hotro':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Hỗ trợ: hãy gửi nội dung cần xử lý hoặc truy cập hoantienmuahang.vn để được hướng dẫn chi tiết.',
          });
          return;
        case '/xoachat':
          resetChat();
          return;
        case '/dangxuat':
          await onLogout();
          return;
        default:
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Mình chưa hiểu lệnh này. Bạn có thể dán link sản phẩm hoặc dùng /huongdan để xem lệnh nhanh.',
          });
      }
    },
    [appendMessages, busy, config, onLogout, resetChat, runApi, session.token]
  );

  const submitComposer = useCallback(() => {
    const value = composer.trim();
    if (!value) return;
    setComposer('');
    executeCommand(value);
  }, [composer, executeCommand]);

  const runQuickCommand = useCallback(
    (command) => {
      executeCommand(command);
    },
    [executeCommand]
  );

  return (
    <View style={styles.botScreenRoot}>
      <StatusBar style="light" backgroundColor={tokens.color.primary} translucent={false} />
      <SafeAreaView style={styles.botTopSafeArea} />
      <View style={styles.botRoot}>
      <View style={styles.botHeader}>
        <View style={styles.botHeaderIdentity}>
          <BrandMark size={42} />
          <View style={styles.botHeaderText}>
            <Text style={styles.botHeaderTitle} numberOfLines={1}>Bot Hoàn tiền Shope...</Text>
            <Text style={styles.botHeaderSubtitle} numberOfLines={1}>Đang dùng: {session.email}</Text>
          </View>
        </View>
        <View style={styles.botHeaderActions}>
          <HeaderAction icon="shield" label="Bảo mật" onPress={() => runQuickCommand('/baomat')} />
          <HeaderAction framed icon="rotate-ccw" label="Lịch sử rút" onPress={() => runQuickCommand('/lichsurut')} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Menu"
            onPress={() => setMenuOpen(true)}
            style={({ pressed }) => [styles.botMenuButton, pressed && styles.pressed]}
          >
            <Feather name="menu" size={24} color={tokens.color.primary} />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.botBody}>
          <ScrollView
            ref={scrollRef}
            style={styles.botScroll}
            contentContainerStyle={styles.botScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                onCommand={runQuickCommand}
                onOpenPolicy={onOpenPolicy}
              />
            ))}
            {busy && <TypingMessage />}
          </ScrollView>
        </View>

        <View style={styles.botFooter}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.botQuickRow}>
            {[
              ['Hướng dẫn', '/huongdan', 'book-open'],
              ['Số dư', '/taikhoan', 'credit-card'],
              ['Đơn hàng', '/donhang', 'package'],
              ['Rút tiền', '/ruttien', 'inbox'],
            ].map(([label, command, icon]) => (
              <Pressable
                key={command}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => runQuickCommand(command)}
                style={({ pressed }) => [styles.botQuickButton, pressed && styles.pressed]}
              >
                <Feather name={icon} size={16} color={tokens.color.primary} />
                <Text style={styles.botQuickText} numberOfLines={1}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.botComposerRow}>
            <View style={styles.botComposerShell}>
              <TextInput
                value={composer}
                onChangeText={setComposer}
                placeholder="Dán link Shopee hoặc TikTok Sho"
                placeholderTextColor="#9ba3b4"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={submitComposer}
                style={styles.botComposerInput}
              />
              <Feather name="clipboard" size={20} color={tokens.color.primary} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gửi"
              disabled={!composer.trim() || busy}
              onPress={submitComposer}
              style={({ pressed }) => [
                styles.botSendButton,
                composer.trim() && !busy && styles.botSendButtonActive,
                (!composer.trim() || busy) && styles.disabled,
                pressed && composer.trim() && !busy && styles.pressed,
              ]}
            >
              {busy ? <ActivityIndicator color="#fff" size="small" /> : <Feather name="send" size={23} color="#fff" />}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <BotMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onChat={() => {
          setMenuOpen(false);
          runQuickCommand('/huongdan');
        }}
        onSupport={() => {
          setMenuOpen(false);
          runQuickCommand('/hotro');
        }}
        onLogout={async () => {
          setMenuOpen(false);
          await onLogout();
        }}
      />
    </View>
    </View>
  );
}

function HeaderAction({ icon, label, onPress, framed = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.botHeaderAction, framed && styles.botHeaderActionFramed, pressed && styles.pressed]}
    >
      <Feather name={icon} size={20} color="#fff" />
    </Pressable>
  );
}

function makeInitialChatMessages(email) {
  return [
    { id: 'login-banner', from: 'system', kind: 'text', text: `Đang đăng nhập: ${email}` },
    { id: 'login-success', from: 'bot', kind: 'success', text: 'Đăng nhập thành công!' },
    {
      id: 'login-intro',
      from: 'bot',
      kind: 'success',
      text: 'Bạn đã đăng nhập thành công. Hãy dán link sản phẩm Shopee hoặc TikTok Shop để tạo link hoàn tiền.',
    },
  ];
}

function ChatMessage({ message, onCommand, onOpenPolicy }) {
  if (message.from === 'system') {
    return (
      <View style={styles.botLoginBanner}>
        <Text style={styles.botLoginText}>{message.text}</Text>
      </View>
    );
  }

  if (message.from === 'user') {
    return (
      <View style={styles.botUserRow}>
        <View style={styles.botUserBubble}>
          <Text style={styles.botUserText}>{message.text}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.botMessageRow}>
      <BrandMark size={42} />
      <View style={styles.botBubble}>
        <BotMessageContent message={message} onCommand={onCommand} onOpenPolicy={onOpenPolicy} />
      </View>
    </View>
  );
}

function TypingMessage() {
  return (
    <View style={styles.botMessageRow}>
      <BrandMark size={42} />
      <View style={[styles.botBubble, styles.botTypingBubble]}>
        <ActivityIndicator color={tokens.color.primary} size="small" />
        <Text style={styles.botText}>Đang xử lý...</Text>
      </View>
    </View>
  );
}

function BotMessageContent({ message, onCommand, onOpenPolicy }) {
  const data = payloadData(message.payload);
  const items = readItems(message.payload);

  if (message.kind === 'guide') return <GuideMessage onCommand={onCommand} />;
  if (message.kind === 'account') return <AccountMessage data={data} />;
  if (message.kind === 'orders') return <OrdersMessage items={items} />;
  if (message.kind === 'withdrawals') return <WithdrawalsMessage items={items} config={message.config} />;
  if (message.kind === 'notifications') return <NotificationsMessage items={items} />;
  if (message.kind === 'tasks') return <TasksMessage payload={message.payload} items={items} />;
  if (message.kind === 'referrals') return <ReferralsMessage data={data} items={items} />;
  if (message.kind === 'security') return <SecurityMessage data={data} />;
  if (message.kind === 'pages') return <PagesMessage items={items} onOpenPolicy={onOpenPolicy} />;
  if (message.kind === 'cashback') return <CashbackChatMessage payload={message.payload} />;
  if (message.kind === 'error') return <Text style={styles.botErrorText}>{message.text}</Text>;

  return (
    <View style={styles.botInlineRow}>
      {message.kind === 'success' && <View style={styles.botStatusDot} />}
      <Text style={styles.botText}>{message.text}</Text>
    </View>
  );
}

function GuideMessage({ onCommand }) {
  return (
    <View>
      <Text style={styles.botTitle}>Hướng dẫn sử dụng</Text>
      {[
        'Đăng nhập hoặc đăng ký tài khoản.',
        'Dán link sản phẩm Shopee hoặc TikTok Shop vào ô chat.',
        'Bấm nút đỏ trong kết quả để quay lại sàn mua hàng.',
        'Khi mua hàng, hãy để giỏ hàng trống và ấn 2 lần link để bảo đảm chuyển đổi.',
      ].map((text, index) => (
        <View key={text} style={styles.botGuideLine}>
          <View style={styles.botGuideIcon}>
            <Feather name="check" size={12} color={tokens.color.accent} />
          </View>
          <Text style={styles.botText}>{index + 1}. {text}</Text>
        </View>
      ))}
      <Text style={styles.botCommandTitle}>Lệnh nhanh:</Text>
      {[
        ['/huongdan', 'xem hướng dẫn'],
        ['/donhang', 'xem đơn hoàn tiền'],
        ['/taikhoan', 'xem thông tin tài khoản'],
        ['/thongbao', 'xem thông báo chưa đọc'],
        ['/doctatca', 'đánh dấu tất cả thông báo đã đọc'],
        ['/lichsurut', 'xem lịch sử rút tiền'],
        ['/ruttien', 'tạo yêu cầu rút tiền từng bước'],
        ['/xoachat', 'xóa nội dung chat hiện tại'],
      ].map(([command, description]) => (
        <Text key={command} style={styles.botCommandLine} onPress={() => onCommand(command)}>
          {command} - {description}
        </Text>
      ))}
    </View>
  );
}

function AccountMessage({ data }) {
  const wallet = data.wallet || {};
  const user = data.user || {};
  const stats = data.stats || {};
  return (
    <View style={styles.botAccountContent}>
      <Text style={styles.botTitle}>Thông tin tài khoản</Text>
      <AccountInfoRow label="Email:" value={compact(data.email || user.email)} />
      <AccountInfoRow label="Họ tên:" value={compact(data.name || user.name)} />
      <AccountInfoRow label="Số dư ví:" value={money(wallet.balance ?? data.balance ?? user.balance)} danger />
      <AccountInfoRow label="Đơn đã duyệt:" value={compact(stats.orders_approved ?? stats.approved_orders ?? 0, '0')} danger />
      <AccountInfoRow label="Người giới thiệu:" value={compact(stats.referrals ?? data.referrals_count ?? 0, '0')} danger />
    </View>
  );
}

function OrdersMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Chưa có đơn hàng phù hợp.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Đơn hàng hoàn tiền</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || item.order_id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.product_name || item.name || item.order_id, 'Đơn hàng')}</Text>
          <Text style={styles.botMeta}>Mã đơn: {compact(item.order_id || item.id || item.transaction_id, '-')}</Text>
          <InfoRow label="Hoàn tiền:" value={money(item.cashback_amount || item.amount)} danger />
          <Text style={styles.botMeta}>{compact(item.status, 'pending')} - {dateTime(item.created_at)}</Text>
        </View>
      ))}
    </View>
  );
}

function WithdrawalsMessage({ items, config }) {
  return (
    <View>
      <Text style={styles.botTitle}>Rút tiền</Text>
      <Text style={styles.botText}>Số tiền rút tối thiểu: {money(config?.withdraw?.min_amount || 0)}</Text>
      {!items.length ? (
        <Text style={styles.botText}>Chưa có lịch sử rút tiền.</Text>
      ) : (
        items.slice(0, 5).map((item, index) => (
          <View key={item.id || index} style={styles.botListItem}>
            <InfoRow label="Số tiền:" value={money(item.amount)} danger />
            <Text style={styles.botMeta}>{compact(item.payment_method || item.method, 'bank')} - {compact(item.bank_name || item.wallet_name || item.account_number, '-')}</Text>
            <Text style={styles.botMeta}>{compact(item.status, 'pending')} - {dateTime(item.created_at)}</Text>
          </View>
        ))
      )}
    </View>
  );
}

function NotificationsMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Không có thông báo phù hợp.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Thông báo</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.title || item.type, 'Thông báo')}</Text>
          <Text style={styles.botText}>{compact(item.message || item.content || item.body, '')}</Text>
          <Text style={styles.botMeta}>{item.read_at ? 'Đã đọc' : 'Chưa đọc'}</Text>
        </View>
      ))}
    </View>
  );
}

function TasksMessage({ payload, items }) {
  const root = payloadData(payload);
  const stats = root.stats || {};
  return (
    <View>
      <Text style={styles.botTitle}>Nhiệm vụ</Text>
      <InfoRow label="Đã nhận:" value={compact(stats.claimed ?? 0, '0')} />
      <InfoRow label="Hoàn thành:" value={compact(stats.completed ?? 0, '0')} />
      <InfoRow label="Tổng thưởng:" value={money(stats.total_earned || 0)} danger />
      {!items.length && <Text style={styles.botText}>Không có nhiệm vụ đang hoạt động.</Text>}
    </View>
  );
}

function ReferralsMessage({ data, items }) {
  const stats = data.stats || {};
  const members = data.f1_members || data.f2_members || items;
  return (
    <View>
      <Text style={styles.botTitle}>Giới thiệu</Text>
      <InfoRow label="Mã:" value={compact(data.referral_code, '-')} danger />
      <Text style={styles.botLinkText}>{compact(data.referral_link, 'Chưa có link')}</Text>
      <InfoRow label="F1:" value={compact(stats.f1_count ?? members.length ?? 0, '0')} />
      <InfoRow label="Hoa hồng:" value={money(stats.total_commission || 0)} danger />
    </View>
  );
}

function SecurityMessage({ data }) {
  return (
    <View>
      <Text style={styles.botTitle}>Bảo mật</Text>
      <InfoRow label="2FA:" value={compact(data.two_factor_enabled ?? data.google2fa_enabled ?? false)} />
      <InfoRow label="Email OTP:" value={compact(data.email_otp_enabled ?? false)} />
    </View>
  );
}

function PagesMessage({ items, onOpenPolicy }) {
  if (!items.length) return <Text style={styles.botText}>Server chưa trả danh sách trang.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Chính sách</Text>
      {items.slice(0, 6).map((item, index) => (
        <Text
          key={item.slug || item.id || index}
          style={styles.botCommandLine}
          onPress={() => onOpenPolicy(item.slug, item.title || 'Trang tĩnh')}
        >
          /{compact(item.slug, 'page')} - {compact(item.title || item.name, 'Trang')}
        </Text>
      ))}
    </View>
  );
}

function CashbackChatMessage({ payload }) {
  const data = payloadData(payload);
  const affiliateUrl = data.affiliate_url || data.short_url || data.url;
  return (
    <View>
      <Text style={styles.botTitle}>Link hoàn tiền đã sẵn sàng</Text>
      <InfoRow label="Mã giao dịch:" value={compact(data.trans_id || data.transaction_id, '-')} />
      <InfoRow label="Hoàn tiền dự kiến:" value={money(data.cashback_amount || data.amount)} danger />
      {!!affiliateUrl && (
        <>
          <Text style={styles.botLinkText} numberOfLines={3}>{affiliateUrl}</Text>
          <PrimaryButton title="Mở link mua hàng" icon="external-link" onPress={() => Linking.openURL(affiliateUrl)} />
        </>
      )}
    </View>
  );
}

function InfoRow({ label, value, danger = false }) {
  return (
    <View style={styles.botInfoRow}>
      <Text style={styles.botInfoLabel}>{label}</Text>
      <Text style={[styles.botInfoValue, danger && styles.botInfoDanger]}>{value}</Text>
    </View>
  );
}

function AccountInfoRow({ label, value, danger = false }) {
  return (
    <View style={styles.botAccountRow}>
      <Text style={styles.botAccountLabel} numberOfLines={1}>{label}</Text>
      <Text
        style={[styles.botAccountValue, danger && styles.botInfoDanger]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.82}
      >
        {value}
      </Text>
    </View>
  );
}

function BotMenu({ visible, onClose, onChat, onSupport, onLogout }) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.menuOverlay}>
        <Pressable style={styles.menuScrim} onPress={onClose} />
        <View style={styles.menuPanel}>
          <View style={styles.menuHeader}>
            <BrandMark size={50} />
            <Text style={styles.menuTitle}>Menu</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng menu" onPress={onClose} style={styles.menuCloseButton}>
              <Feather name="x" size={26} color="#fff" />
            </Pressable>
          </View>
          <View style={styles.menuItems}>
            <MenuItem icon="message-circle" label="Chat" onPress={onChat} />
            <MenuItem icon="headphones" label="Hỗ trợ" onPress={onSupport} />
            <MenuItem icon="log-out" label="Đăng xuất" onPress={onLogout} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function MenuItem({ icon, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
      <Feather name={icon} size={25} color={tokens.color.primary} />
      <Text style={styles.menuItemText}>{label}</Text>
    </Pressable>
  );
}

function AuthScreen({
  mode,
  setMode,
  form,
  setForm,
  acceptedTerms,
  setAcceptedTerms,
  busy,
  message,
  onSubmit,
  onResendCode,
  onOpenPolicy,
  config,
}) {
  const siteName = config?.site?.name || 'Hoàn Tiền Mua Hàng';
  const isRegister = mode === 'register';
  const isLogin = mode === 'login';

  return (
    <SafeAreaView style={styles.authRoot}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="handled">
          <Card style={styles.authCard}>
            <View style={styles.authBrand}>
              <BrandMark size={92} />
              <Text style={styles.authTitle}>{siteName}</Text>
              <Text style={styles.authSubtitle}>Đăng nhập hệ thống hoàn tiền, ví và đơn hàng.</Text>
            </View>

            <MessageBanner type={message.type || 'info'} message={message.text} />

            {(isLogin || isRegister || mode === 'forgot' || mode === 'reset' || mode === 'verifyEmail') && (
              <TextField
                label="Email"
                value={form.email}
                keyboardType="email-address"
                onChangeText={(email) => setForm((prev) => ({ ...prev, email }))}
              />
            )}

            {isRegister && (
              <>
                <TextField
                  label="Họ tên"
                  value={form.name}
                  autoCapitalize="words"
                  onChangeText={(name) => setForm((prev) => ({ ...prev, name }))}
                />
                <TextField
                  label="Số điện thoại"
                  value={form.phone}
                  keyboardType="phone-pad"
                  onChangeText={(phone) => setForm((prev) => ({ ...prev, phone }))}
                />
              </>
            )}

            {(isLogin || isRegister || mode === 'reset') && (
              <TextField
                label={mode === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu'}
                value={form.password}
                secureTextEntry
                onChangeText={(password) => setForm((prev) => ({ ...prev, password }))}
              />
            )}

            {(isRegister || mode === 'reset') && (
              <TextField
                label="Nhập lại mật khẩu"
                value={form.passwordConfirmation}
                secureTextEntry
                onChangeText={(passwordConfirmation) =>
                  setForm((prev) => ({ ...prev, passwordConfirmation }))
                }
              />
            )}

            {isRegister && (
              <>
                <TextField
                  label="Mã giới thiệu"
                  value={form.referralCode}
                  onChangeText={(referralCode) => setForm((prev) => ({ ...prev, referralCode }))}
                />
                <Pressable
                  onPress={() => setAcceptedTerms((current) => !current)}
                  style={styles.termsBox}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: acceptedTerms }}
                >
                  <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
                    {acceptedTerms && <Feather name="check" size={15} color="#fff" />}
                  </View>
                  <Text style={styles.termsText}>
                    Tôi đồng ý với{' '}
                    <Text
                      style={styles.textLink}
                      onPress={() => onOpenPolicy('dieu-khoan-su-dung', 'Điều khoản sử dụng')}
                    >
                      Điều khoản
                    </Text>{' '}
                    và{' '}
                    <Text
                      style={styles.textLink}
                      onPress={() => onOpenPolicy('chinh-sach-bao-mat', 'Chính sách bảo mật')}
                    >
                      Chính sách bảo mật
                    </Text>
                    .
                  </Text>
                </Pressable>
              </>
            )}

            {mode === 'twoFactor' && (
              <>
                <Text style={styles.authHint}>Nhập một trong các mã xác thực đang bật trên tài khoản.</Text>
                <TextField
                  label="Google Authenticator"
                  value={form.google2faCode}
                  keyboardType="number-pad"
                  onChangeText={(google2faCode) => setForm((prev) => ({ ...prev, google2faCode }))}
                />
                <TextField
                  label="OTP email"
                  value={form.emailOtpCode}
                  keyboardType="number-pad"
                  onChangeText={(emailOtpCode) => setForm((prev) => ({ ...prev, emailOtpCode }))}
                />
              </>
            )}

            {mode === 'verifyEmail' && (
              <TextField
                label="Mã OTP xác minh email"
                value={form.otpCode}
                keyboardType="number-pad"
                onChangeText={(otpCode) => setForm((prev) => ({ ...prev, otpCode }))}
              />
            )}

            {mode === 'reset' && (
              <TextField
                label="Token đặt lại mật khẩu"
                value={form.resetToken}
                onChangeText={(resetToken) => setForm((prev) => ({ ...prev, resetToken }))}
              />
            )}

            <PrimaryButton
              title={authButtonTitle(mode)}
              icon={isRegister ? 'user-plus' : mode === 'forgot' ? 'mail' : 'log-in'}
              busy={busy}
              onPress={onSubmit}
              disabled={isRegister && !acceptedTerms}
            />

            {(mode === 'twoFactor' || mode === 'verifyEmail') && (
              <PrimaryButton
                title="Gửi lại mã"
                icon="refresh-cw"
                variant="ghost"
                busy={busy}
                onPress={onResendCode}
              />
            )}

            <View style={styles.authLinks}>
              {mode !== 'login' && (
                <Text style={styles.textLink} onPress={() => setMode('login')}>
                  Quay lại đăng nhập
                </Text>
              )}
              {isLogin && (
                <>
                  <Text style={styles.textLink} onPress={() => setMode('register')}>
                    Đăng ký tài khoản
                  </Text>
                  <Text style={styles.textLink} onPress={() => setMode('forgot')}>
                    Quên mật khẩu
                  </Text>
                </>
              )}
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function authButtonTitle(mode) {
  if (mode === 'register') return 'Đăng ký';
  if (mode === 'forgot') return 'Gửi email đặt lại';
  if (mode === 'reset') return 'Đặt lại mật khẩu';
  if (mode === 'twoFactor') return 'Xác thực 2FA';
  if (mode === 'verifyEmail') return 'Xác minh email';
  return 'Đăng nhập';
}

function ActiveScreen(props) {
  switch (props.activeScreen) {
    case 'account':
      return <AccountScreen {...props} />;
    case 'orders':
      return <OrdersScreen {...props} />;
    case 'withdrawals':
      return <WithdrawalsScreen {...props} />;
    case 'notifications':
      return <NotificationsScreen {...props} />;
    case 'tasks':
      return <TasksScreen {...props} />;
    case 'referrals':
      return <ReferralsScreen {...props} />;
    case 'balance':
      return <BalanceLogsScreen {...props} />;
    case 'logs':
      return <ActivityLogsScreen {...props} />;
    case 'security':
      return <SecurityScreen {...props} />;
    case 'sessions':
      return <SessionsScreen {...props} />;
    case 'devices':
      return <DevicesScreen {...props} />;
    case 'pages':
      return <PagesScreen {...props} />;
    default:
      return <HomeScreen {...props} />;
  }
}

function HomeScreen({ session, config, setActiveScreen, onUnauthorized, onLogout, cashback, onClearChat }) {
  const account = useApiResource(
    useCallback(() => api.account.get(session.token), [session.token]),
    [session.token],
    onUnauthorized
  );
  const accountData = payloadData(account.data);
  const wallet = accountData.wallet || {};
  const stats = accountData.stats || {};

  return (
    <View style={styles.chatMessageStack}>
      <ChatBubble>
        <View style={styles.chatBulletRow}>
          <View style={styles.statusDot} />
          <Text style={styles.chatText}>Đăng nhập thành công!</Text>
        </View>
      </ChatBubble>

      <ChatBubble>
        <View style={styles.chatBulletRow}>
          <View style={styles.statusDot} />
          <Text style={styles.chatText}>
            Bạn đã đăng nhập thành công. Hãy dán link sản phẩm Shopee hoặc TikTok Shop để tạo link hoàn tiền.
          </Text>
        </View>
      </ChatBubble>

      <ChatBubble from="user">
        <Text style={styles.userCommand}>/huongdan</Text>
      </ChatBubble>

      <ChatBubble>
        <Text style={styles.chatBubbleTitle}>Hướng dẫn sử dụng</Text>
        <InstructionLine index="1" text="Đăng nhập hoặc đăng ký tài khoản." />
        <InstructionLine index="2" text="Dán link sản phẩm Shopee hoặc TikTok Shop vào ô chat." />
        <InstructionLine index="3" text="Bấm nút đỏ trong kết quả để quay lại sàn mua hàng." />
        <InstructionLine index="4" text="Khi mua hàng, hãy để giỏ hàng trống và ấn 2 lần link để bảo đảm chuyển đổi." />

        <Text style={styles.commandTitle}>Lệnh nhanh:</Text>
        <View style={styles.commandList}>
          {CHAT_COMMANDS.map((item) => (
            <CommandPill
              key={item.command}
              item={item}
              onPress={() => {
                if (item.command === '/xoachat') {
                  onClearChat();
                  return;
                }
                if (item.command === '/dangxuat') {
                  onLogout();
                  return;
                }
                setActiveScreen(item.screen);
              }}
            />
          ))}
        </View>
      </ChatBubble>

      {cashback && <CashbackResult payload={cashback} />}

      <ChatBubble>
        <Text style={styles.chatBubbleTitle}>Ví của bạn</Text>
        {account.loading ? (
          <Text style={styles.chatText}>Đang tải số dư...</Text>
        ) : account.error ? (
          <ErrorState message={account.error} onRetry={account.reload} />
        ) : (
          <>
            <StatRow label="Số dư ví" value={money(wallet.balance ?? accountData.balance)} accent />
            <StatRow label="Đơn đã duyệt" value={compact(stats.orders_approved ?? stats.approved_orders ?? 0, '0')} />
            <StatRow label="Người giới thiệu" value={compact(stats.referrals ?? accountData.referrals_count ?? 0, '0')} />
          </>
        )}
      </ChatBubble>

      <ChatBubble>
        <Text style={styles.chatBubbleTitle}>Cấu hình hệ thống</Text>
        <StatRow label="Tỉ lệ Shopee" value={compact(config?.cashback?.shopee_rate, 'Theo cấu hình server')} />
        <StatRow label="Rút tối thiểu" value={money(config?.withdraw?.min_amount || 0)} />
      </ChatBubble>
    </View>
  );
}

function CashbackResult({ payload }) {
  const data = payloadData(payload);
  const affiliateUrl = data.affiliate_url || data.short_url || data.url;

  return (
    <ChatBubble>
      <Text style={styles.chatBubbleTitle}>Link hoàn tiền đã sẵn sàng</Text>
      <StatRow label="Mã giao dịch" value={compact(data.trans_id || data.transaction_id, '-')} />
      <StatRow label="Hoàn tiền dự kiến" value={money(data.cashback_amount || data.amount)} accent />
      {!!affiliateUrl && (
        <>
          <Text style={styles.urlText} numberOfLines={3}>{affiliateUrl}</Text>
          <PrimaryButton
            title="Mở link mua hàng"
            icon="external-link"
            onPress={() => Linking.openURL(affiliateUrl)}
          />
        </>
      )}
    </ChatBubble>
  );
}

function ChatBubble({ children, from = 'bot' }) {
  const user = from === 'user';
  return (
    <View style={[styles.chatBubble, user ? styles.userBubble : styles.botBubble]}>
      {children}
    </View>
  );
}

function InstructionLine({ index, text }) {
  return (
    <View style={styles.instructionRow}>
      <View style={styles.instructionIcon}>
        <Feather name="check" size={12} color={tokens.color.accent} />
      </View>
      <Text style={styles.instructionText}>{index}. {text}</Text>
    </View>
  );
}

function CommandPill({ item, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      onPress={onPress}
      style={({ pressed }) => [styles.commandPill, pressed && styles.pressed]}
    >
      <Feather name={item.icon} size={14} color={tokens.color.primary} />
      <View style={styles.commandTextWrap}>
        <Text style={styles.commandPillText} numberOfLines={1}>{item.command}</Text>
        <Text style={styles.commandDescription} numberOfLines={2}>- {item.description}</Text>
      </View>
    </Pressable>
  );
}

function AccountScreen({ session, onUnauthorized, onLogout, setGlobalMessage }) {
  const resource = useApiResource(
    useCallback(() => api.account.get(session.token), [session.token]),
    [session.token],
    onUnauthorized
  );
  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [busyKey, setBusyKey] = useState('');

  useEffect(() => {
    const data = payloadData(resource.data);
    if (data?.id || data?.email) {
      setProfile({
        name: data.name || data.user?.name || '',
        phone: data.phone || data.user?.phone || '',
      });
    }
  }, [resource.data]);

  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState message={resource.error} onRetry={resource.reload} />;

  const data = payloadData(resource.data);
  const wallet = data.wallet || {};
  const stats = data.stats || {};

  const run = async (key, action, success) => {
    setBusyKey(key);
    try {
      await action();
      setGlobalMessage({ type: 'success', text: success });
      resource.reload();
    } catch (error) {
      if (error?.status === 401) onUnauthorized();
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setBusyKey('');
    }
  };

  return (
    <View>
      <Card>
        <Text style={styles.cardTitle}>Hồ sơ và ví</Text>
        <StatRow label="Email" value={compact(data.email || data.user?.email || session.email)} />
        <StatRow label="Họ tên" value={compact(data.name || data.user?.name)} />
        <StatRow label="Số dư ví" value={money(wallet.balance ?? data.balance ?? data.user?.balance)} accent />
        <StatRow label="Đơn đã duyệt" value={compact(stats.orders_approved ?? stats.approved_orders ?? 0, '0')} />
        <StatRow label="Hoa hồng" value={money(stats.total_commission || data.total_commission || 0)} />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Cập nhật hồ sơ</Text>
        <TextField label="Họ tên" value={profile.name} autoCapitalize="words" onChangeText={(name) => setProfile((prev) => ({ ...prev, name }))} />
        <TextField label="Số điện thoại" value={profile.phone} keyboardType="phone-pad" onChangeText={(phone) => setProfile((prev) => ({ ...prev, phone }))} />
        <PrimaryButton
          title="Lưu hồ sơ"
          icon="save"
          busy={busyKey === 'profile'}
          onPress={() =>
            run(
              'profile',
              () => api.account.updateProfile(session.token, { name: profile.name.trim(), phone: normalizePhone(profile.phone) }),
              'Đã cập nhật hồ sơ.'
            )
          }
        />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Đổi mật khẩu</Text>
        <TextField label="Mật khẩu hiện tại" value={passwordForm.current} secureTextEntry onChangeText={(current) => setPasswordForm((prev) => ({ ...prev, current }))} />
        <TextField label="Mật khẩu mới" value={passwordForm.next} secureTextEntry onChangeText={(next) => setPasswordForm((prev) => ({ ...prev, next }))} />
        <TextField label="Nhập lại mật khẩu mới" value={passwordForm.confirm} secureTextEntry onChangeText={(confirm) => setPasswordForm((prev) => ({ ...prev, confirm }))} />
        <PrimaryButton
          title="Đổi mật khẩu"
          icon="lock"
          busy={busyKey === 'password'}
          onPress={() =>
            run(
              'password',
              () =>
                api.account.changePassword(session.token, {
                  current_password: passwordForm.current,
                  password: passwordForm.next,
                  password_confirmation: passwordForm.confirm,
                }),
              'Đã đổi mật khẩu. Các phiên khác có thể bị thu hồi.'
            )
          }
        />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Xóa tài khoản</Text>
        <Text style={styles.bodyText}>Chỉ thực hiện được khi server cho phép tự xóa và số dư bằng 0.</Text>
        <TextField label="Nhập XOA để xác nhận" value={deleteConfirm} autoCapitalize="characters" onChangeText={setDeleteConfirm} />
        <PrimaryButton
          title="Xóa tài khoản"
          icon="trash-2"
          variant="danger"
          disabled={deleteConfirm !== 'XOA'}
          busy={busyKey === 'delete'}
          onPress={() =>
            run(
              'delete',
              async () => {
                await api.account.delete(session.token, { confirm: deleteConfirm });
                await onLogout();
              },
              'Đã gửi yêu cầu xóa tài khoản.'
            )
          }
        />
      </Card>
    </View>
  );
}

function OrdersScreen({ session, onUnauthorized }) {
  const [query, setQuery] = useState({ status: '', platform: '', search: '', page: 1 });
  const resource = useApiResource(
    useCallback(
      () => api.orders.list(session.token, sanitizeQuery({ ...query, per_page: 20 })),
      [session.token, query.status, query.platform, query.search, query.page]
    ),
    [session.token, query.status, query.platform, query.search, query.page],
    onUnauthorized
  );

  return (
    <ListShell
      resource={resource}
      title="Đơn hàng hoàn tiền"
      empty="Chưa có đơn hàng phù hợp."
      filters={
        <>
          <ChipGroup
            value={query.status}
            onChange={(status) => setQuery((prev) => ({ ...prev, status, page: 1 }))}
            options={[
              { label: 'Tất cả', value: '' },
              { label: 'Chờ duyệt', value: 'pending' },
              { label: 'Đã duyệt', value: 'approved' },
              { label: 'Từ chối', value: 'rejected' },
            ]}
          />
          <ChipGroup
            value={query.platform}
            onChange={(platform) => setQuery((prev) => ({ ...prev, platform, page: 1 }))}
            options={[
              { label: 'Mọi sàn', value: '' },
              { label: 'Shopee', value: 'shopee' },
              { label: 'TikTok', value: 'tiktok' },
            ]}
          />
          <TextField label="Tìm kiếm" value={query.search} onChangeText={(search) => setQuery((prev) => ({ ...prev, search, page: 1 }))} />
        </>
      }
      renderItem={(item, index) => (
        <Card key={item.id || item.order_id || index}>
          <Text style={styles.itemTitle}>{compact(item.product_name || item.name || item.order_id, 'Đơn hàng')}</Text>
          <Text style={styles.itemMeta}>Mã đơn: {compact(item.order_id || item.id || item.transaction_id, '-')}</Text>
          <StatRow label="Hoàn tiền" value={money(item.cashback_amount || item.amount)} accent />
          <View style={styles.rowBetween}><Badge value={item.status} /><Text style={styles.itemMeta}>{dateTime(item.created_at)}</Text></View>
        </Card>
      )}
      page={query.page}
      onPage={(page) => setQuery((prev) => ({ ...prev, page }))}
    />
  );
}

function WithdrawalsScreen({ session, config, onUnauthorized, setGlobalMessage }) {
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({
    amount: '',
    payment_method: 'bank',
    bank_name: '',
    wallet_name: '',
    account_number: '',
    account_name: '',
    otp_code: '',
  });
  const [busyKey, setBusyKey] = useState('');
  const resource = useApiResource(
    useCallback(() => api.withdrawals.list(session.token, { page, per_page: 20 }), [session.token, page]),
    [session.token, page],
    onUnauthorized
  );

  const run = async (key, action, success) => {
    setBusyKey(key);
    try {
      await action();
      setGlobalMessage({ type: 'success', text: success });
      resource.reload();
    } catch (error) {
      if (error?.status === 401) onUnauthorized();
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setBusyKey('');
    }
  };

  return (
    <View>
      <Card>
        <Text style={styles.cardTitle}>Tạo lệnh rút tiền</Text>
        <Text style={styles.bodyText}>Số tiền rút tối thiểu: {money(config?.withdraw?.min_amount || 0)}</Text>
        <TextField label="Số tiền" value={form.amount} keyboardType="numeric" onChangeText={(amount) => setForm((prev) => ({ ...prev, amount }))} />
        <ChipGroup
          value={form.payment_method}
          onChange={(payment_method) => setForm((prev) => ({ ...prev, payment_method }))}
          options={[
            { label: 'Ngân hàng', value: 'bank' },
            { label: 'Ví điện tử', value: 'wallet' },
            { label: 'Momo', value: 'momo' },
          ]}
        />
        {form.payment_method === 'bank' ? (
          <TextField label="Tên ngân hàng" value={form.bank_name} onChangeText={(bank_name) => setForm((prev) => ({ ...prev, bank_name }))} />
        ) : (
          <TextField label="Tên ví" value={form.wallet_name} onChangeText={(wallet_name) => setForm((prev) => ({ ...prev, wallet_name }))} />
        )}
        <TextField label="Số tài khoản / ví" value={form.account_number} onChangeText={(account_number) => setForm((prev) => ({ ...prev, account_number }))} />
        <TextField label="Tên chủ tài khoản" value={form.account_name} autoCapitalize="characters" onChangeText={(account_name) => setForm((prev) => ({ ...prev, account_name }))} />
        <TextField label="OTP nếu hệ thống yêu cầu" value={form.otp_code} keyboardType="number-pad" onChangeText={(otp_code) => setForm((prev) => ({ ...prev, otp_code }))} />
        <View style={styles.actionRow}>
          <PrimaryButton title="Gửi OTP" icon="mail" variant="ghost" compact busy={busyKey === 'otp'} onPress={() => run('otp', () => api.withdrawals.sendOtp(session.token), 'Đã gửi OTP rút tiền.')} />
          <PrimaryButton
            title="Tạo lệnh"
            icon="send"
            compact
            busy={busyKey === 'create'}
            onPress={() =>
              run(
                'create',
                () =>
                  api.withdrawals.create(session.token, {
                    amount: Number(form.amount),
                    payment_method: form.payment_method,
                    bank_name: form.bank_name || undefined,
                    wallet_name: form.wallet_name || undefined,
                    account_number: form.account_number,
                    account_name: form.account_name,
                    otp_code: form.otp_code || undefined,
                  }),
                'Đã tạo lệnh rút tiền.'
              )
            }
          />
        </View>
      </Card>

      <ListShell
        resource={resource}
        title="Lịch sử rút tiền"
        empty="Chưa có lịch sử rút tiền."
        renderItem={(item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{money(item.amount)}</Text>
            <Text style={styles.itemMeta}>{compact(item.payment_method || item.method, 'bank')} - {compact(item.bank_name || item.wallet_name || item.account_number, '-')}</Text>
            <View style={styles.rowBetween}><Badge value={item.status} /><Text style={styles.itemMeta}>{dateTime(item.created_at)}</Text></View>
          </Card>
        )}
        page={page}
        onPage={setPage}
      />
    </View>
  );
}

function NotificationsScreen({ session, onUnauthorized, setGlobalMessage }) {
  const [filter, setFilter] = useState('');
  const [refresh, setRefresh] = useState(0);
  const resource = useApiResource(
    useCallback(() => api.notifications.list(session.token, sanitizeQuery({ filter, per_page: 20 })), [session.token, filter]),
    [session.token, filter, refresh],
    onUnauthorized
  );
  const unread = useApiResource(
    useCallback(() => api.notifications.unreadCount(session.token), [session.token]),
    [session.token, refresh],
    onUnauthorized
  );

  const markRead = async (id) => {
    try {
      await api.notifications.read(session.token, id);
      setRefresh((value) => value + 1);
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    }
  };

  const markAll = async () => {
    try {
      await api.notifications.readAll(session.token);
      setGlobalMessage({ type: 'success', text: 'Đã đánh dấu tất cả thông báo đã đọc.' });
      setRefresh((value) => value + 1);
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    }
  };

  const unreadData = payloadData(unread.data);
  return (
    <View>
      <Card tone="soft">
        <Text style={styles.cardTitle}>Thông báo chưa đọc</Text>
        <StatRow label="Số lượng" value={compact(unreadData.count ?? unreadData.unread_count ?? 0, '0')} accent />
        <PrimaryButton title="Đánh dấu tất cả đã đọc" icon="check-circle" compact onPress={markAll} />
      </Card>
      <ChipGroup
        value={filter}
        onChange={setFilter}
        options={[
          { label: 'Tất cả', value: '' },
          { label: 'Chưa đọc', value: 'unread' },
        ]}
      />
      <ListShell
        resource={resource}
        title="Danh sách thông báo"
        empty="Không có thông báo phù hợp."
        renderItem={(item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{compact(item.title || item.type, 'Thông báo')}</Text>
            <Text style={styles.bodyText}>{compact(item.message || item.content || item.body, '')}</Text>
            <View style={styles.rowBetween}>
              <Badge value={item.read_at ? 'read' : 'unread'} />
              {!!item.id && <PrimaryButton title="Đã đọc" icon="check" compact variant="ghost" onPress={() => markRead(item.id)} />}
            </View>
          </Card>
        )}
      />
    </View>
  );
}

function TasksScreen({ session, onUnauthorized, setGlobalMessage }) {
  const [refresh, setRefresh] = useState(0);
  const resource = useApiResource(
    useCallback(() => api.tasks.list(session.token), [session.token]),
    [session.token, refresh],
    onUnauthorized
  );

  const runTaskAction = async (action, id, success) => {
    try {
      await action(session.token, id);
      setGlobalMessage({ type: 'success', text: success });
      setRefresh((value) => value + 1);
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    }
  };

  const root = payloadData(resource.data);
  const stats = root.stats || {};

  return (
    <View>
      <Card tone="soft">
        <Text style={styles.cardTitle}>Thống kê nhiệm vụ</Text>
        <StatRow label="Đã nhận" value={compact(stats.claimed ?? 0, '0')} />
        <StatRow label="Hoàn thành" value={compact(stats.completed ?? 0, '0')} />
        <StatRow label="Đang làm" value={compact(stats.in_progress ?? 0, '0')} />
        <StatRow label="Tổng thưởng" value={money(stats.total_earned || 0)} accent />
      </Card>
      <ListShell
        resource={resource}
        title="Nhiệm vụ"
        empty="Không có nhiệm vụ đang hoạt động."
        renderItem={(item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{compact(item.title || item.name, 'Nhiệm vụ')}</Text>
            <Text style={styles.itemMeta}>Tiến độ: {compact(item.progress ?? 0, '0')}/{compact(item.target_count ?? '-', '-')} - thưởng {money(item.reward_amount || 0)}</Text>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: percent(item.percent || 0) }]} /></View>
            <View style={styles.actionRow}>
              {!!item.id && <PrimaryButton title="Sync" icon="refresh-cw" compact variant="ghost" onPress={() => runTaskAction(api.tasks.sync, item.id, 'Đã đồng bộ nhiệm vụ.')} />}
              {!!item.id && <PrimaryButton title="Nhận thưởng" icon="gift" compact onPress={() => runTaskAction(api.tasks.claim, item.id, 'Đã nhận thưởng nhiệm vụ.')} />}
            </View>
          </Card>
        )}
      />
    </View>
  );
}

function ReferralsScreen({ session, onUnauthorized }) {
  const [query, setQuery] = useState({ level: '', status: '' });
  const resource = useApiResource(
    useCallback(() => api.referrals.get(session.token, sanitizeQuery(query)), [session.token, query.level, query.status]),
    [session.token, query.level, query.status],
    onUnauthorized
  );

  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState message={resource.error} onRetry={resource.reload} />;

  const data = payloadData(resource.data);
  const stats = data.stats || {};
  const members = data.f1_members || data.f2_members || readItems(resource.data);
  const commissions = readItems(data.commissions || {});

  return (
    <View>
      <ChipGroup
        value={query.level}
        onChange={(level) => setQuery((prev) => ({ ...prev, level }))}
        options={[
          { label: 'Tất cả tuyến', value: '' },
          { label: 'F1', value: '1' },
          { label: 'F2', value: '2' },
        ]}
      />
      <ChipGroup
        value={query.status}
        onChange={(status) => setQuery((prev) => ({ ...prev, status }))}
        options={[
          { label: 'Mọi trạng thái', value: '' },
          { label: 'Chờ duyệt', value: 'pending' },
          { label: 'Đã duyệt', value: 'approved' },
        ]}
      />
      <Card>
        <Text style={styles.cardTitle}>Mã giới thiệu</Text>
        <StatRow label="Mã" value={compact(data.referral_code, '-')} accent />
        <Text style={styles.urlText}>{compact(data.referral_link, 'Chưa có link')}</Text>
        <StatRow label="F1" value={compact(stats.f1_count ?? 0, '0')} />
        <StatRow label="F2" value={compact(stats.f2_count ?? 0, '0')} />
        <StatRow label="Hoa hồng" value={money(stats.total_commission || 0)} accent />
      </Card>
      <DataBlock title="Thành viên tuyến dưới">
        {!members.length ? <EmptyState message="Chưa có thành viên tuyến dưới." /> : members.map((item, index) => (
          <Card key={item.id || item.email || index}>
            <Text style={styles.itemTitle}>{compact(item.email || item.name, 'Thành viên')}</Text>
            <Text style={styles.itemMeta}>Cấp: {compact(item.level || item.referral_level, '-')}</Text>
            <Badge value={item.status} />
          </Card>
        ))}
      </DataBlock>
      <DataBlock title="Lịch sử hoa hồng">
        {!commissions.length ? <EmptyState message="Chưa có hoa hồng." /> : commissions.map((item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{money(item.amount || item.commission_amount)}</Text>
            <Text style={styles.itemMeta}>{compact(item.description || item.order_id, '')}</Text>
            <Badge value={item.status} />
          </Card>
        ))}
      </DataBlock>
    </View>
  );
}

function BalanceLogsScreen({ session, onUnauthorized }) {
  const [query, setQuery] = useState({ type: '', search: '', page: 1 });
  const resource = useApiResource(
    useCallback(() => api.balanceLogs.list(session.token, sanitizeQuery({ ...query, per_page: 20 })), [session.token, query.type, query.search, query.page]),
    [session.token, query.type, query.search, query.page],
    onUnauthorized
  );

  return (
    <ListShell
      resource={resource}
      title="Biến động số dư"
      empty="Chưa có biến động số dư."
      filters={
        <>
          <TextField label="Loại giao dịch" value={query.type} placeholder="checkin, withdraw_request..." onChangeText={(type) => setQuery((prev) => ({ ...prev, type, page: 1 }))} />
          <TextField label="Tìm kiếm" value={query.search} onChangeText={(search) => setQuery((prev) => ({ ...prev, search, page: 1 }))} />
        </>
      }
      renderItem={(item, index) => (
        <Card key={item.id || index}>
          <Text style={styles.itemTitle}>{item.is_credit ? '+' : ''}{money(item.amount_change || item.amount)}</Text>
          <Text style={styles.bodyText}>{compact(item.description || item.type, '')}</Text>
          <StatRow label="Sau giao dịch" value={money(item.amount_after || item.balance_after)} />
          <Text style={styles.itemMeta}>{dateTime(item.created_at)}</Text>
        </Card>
      )}
      page={query.page}
      onPage={(page) => setQuery((prev) => ({ ...prev, page }))}
    />
  );
}

function ActivityLogsScreen({ session, onUnauthorized }) {
  const [query, setQuery] = useState({ search: '', page: 1 });
  const resource = useApiResource(
    useCallback(() => api.logs.list(session.token, sanitizeQuery({ ...query, per_page: 20 })), [session.token, query.search, query.page]),
    [session.token, query.search, query.page],
    onUnauthorized
  );

  return (
    <ListShell
      resource={resource}
      title="Nhật ký hoạt động"
      empty="Chưa có nhật ký hoạt động."
      filters={<TextField label="Tìm kiếm" value={query.search} onChangeText={(search) => setQuery((prev) => ({ ...prev, search, page: 1 }))} />}
      renderItem={(item, index) => (
        <Card key={item.id || index}>
          <Text style={styles.itemTitle}>{compact(item.activity || item.action || item.description, 'Hoạt động')}</Text>
          <Text style={styles.itemMeta}>IP: {compact(item.ip_address, '-')}</Text>
          <Text style={styles.itemMeta}>{dateTime(item.created_at)}</Text>
        </Card>
      )}
      page={query.page}
      onPage={(page) => setQuery((prev) => ({ ...prev, page }))}
    />
  );
}

function PagesScreen({ onOpenPolicy }) {
  const resource = useApiResource(useCallback(() => api.pages.list(), []), [], undefined);

  return (
    <ListShell
      resource={resource}
      title="Trang tĩnh và chính sách"
      empty="Server chưa trả danh sách trang."
      renderItem={(item, index) => (
        <Card key={item.slug || item.id || index}>
          <Text style={styles.itemTitle}>{compact(item.title || item.name, 'Trang')}</Text>
          <Text style={styles.itemMeta}>{compact(item.slug, '')}</Text>
          <PrimaryButton
            title="Mở nội dung"
            icon="external-link"
            compact
            onPress={() => onOpenPolicy(item.slug, item.title || 'Trang tĩnh')}
          />
        </Card>
      )}
    />
  );
}

function DevicesScreen({ session, updateSession, onUnauthorized, setGlobalMessage }) {
  const [busyKey, setBusyKey] = useState('');
  const resource = useApiResource(
    useCallback(() => api.devices.list(session.token), [session.token]),
    [session.token],
    onUnauthorized
  );

  const register = async () => {
    setBusyKey('register');
    try {
      const pushToken = await registerPushDevice(session.token);
      await updateSession({ pushToken });
      setGlobalMessage({ type: 'success', text: 'Đã đăng ký thiết bị nhận push notification.' });
      resource.reload();
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setBusyKey('');
    }
  };

  const unregister = async () => {
    setBusyKey('unregister');
    try {
      await unregisterPushDevice(session.token, session.pushToken);
      await updateSession({ pushToken: null });
      setGlobalMessage({ type: 'success', text: 'Đã hủy token thiết bị hiện tại.' });
      resource.reload();
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setBusyKey('');
    }
  };

  return (
    <View>
      <Card>
        <Text style={styles.cardTitle}>Thiết bị hiện tại</Text>
        <Text style={styles.bodyText}>Push token: {compact(session.pushToken, 'Chưa đăng ký')}</Text>
        <View style={styles.actionRow}>
          <PrimaryButton title="Đăng ký push" icon="bell" compact busy={busyKey === 'register'} onPress={register} />
          <PrimaryButton title="Hủy token" icon="bell-off" compact variant="ghost" disabled={!session.pushToken} busy={busyKey === 'unregister'} onPress={unregister} />
        </View>
      </Card>
      <ListShell
        resource={resource}
        title="Thiết bị đã đăng ký"
        empty="Chưa có thiết bị đăng ký."
        renderItem={(item, index) => (
          <Card key={item.id || item.token || index}>
            <Text style={styles.itemTitle}>{compact(item.device_name || item.name, 'Thiết bị')}</Text>
            <Text style={styles.itemMeta}>{compact(item.platform, Platform.OS)}</Text>
            <Text style={styles.itemMeta}>{dateTime(item.created_at || item.updated_at)}</Text>
          </Card>
        )}
      />
    </View>
  );
}

function SecurityScreen({ session, onUnauthorized, setGlobalMessage }) {
  const [busyKey, setBusyKey] = useState('');
  const [setup, setSetup] = useState(null);
  const [form, setForm] = useState({
    secret: '',
    otp: '',
    password: '',
    emailOtp: '',
  });
  const resource = useApiResource(
    useCallback(() => api.security.get(session.token), [session.token]),
    [session.token],
    onUnauthorized
  );

  const run = async (key, action, success) => {
    setBusyKey(key);
    try {
      const payload = await action();
      setGlobalMessage({ type: 'success', text: success });
      resource.reload();
      return payload;
    } catch (error) {
      if (error?.status === 401) onUnauthorized();
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
      return null;
    } finally {
      setBusyKey('');
    }
  };

  const status = payloadData(resource.data);
  const setupData = payloadData(setup);

  return (
    <View>
      <Card>
        <Text style={styles.cardTitle}>Trạng thái bảo mật</Text>
        {resource.loading ? <LoadingState /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.reload} /> : (
          <>
            <StatRow label="2FA" value={compact(status.two_factor_enabled ?? status.google2fa_enabled ?? false)} />
            <StatRow label="Email OTP" value={compact(status.email_otp_enabled ?? false)} />
          </>
        )}
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Google Authenticator</Text>
        <PrimaryButton
          title="Tạo cấu hình 2FA"
          icon="qr-code"
          compact
          busy={busyKey === 'setup2fa'}
          onPress={async () => {
            const payload = await run('setup2fa', () => api.security.setup2fa(session.token), 'Đã tạo cấu hình 2FA.');
            if (payload) {
              setSetup(payload);
              const data = payloadData(payload);
              setForm((prev) => ({ ...prev, secret: data.secret_key || data.secret || '' }));
            }
          }}
        />
        {!!setupData.qr_code_url && <Image source={{ uri: setupData.qr_code_url }} style={styles.qrImage} />}
        {!!setupData.otpauth_url && <Text style={styles.urlText}>{setupData.otpauth_url}</Text>}
        <TextField label="Secret" value={form.secret} onChangeText={(secret) => setForm((prev) => ({ ...prev, secret }))} />
        <TextField label="OTP" value={form.otp} keyboardType="number-pad" onChangeText={(otp) => setForm((prev) => ({ ...prev, otp }))} />
        <View style={styles.actionRow}>
          <PrimaryButton
            title="Bật 2FA"
            icon="shield"
            compact
            busy={busyKey === 'enable2fa'}
            onPress={() => run('enable2fa', () => api.security.enable2fa(session.token, { secret: form.secret, otp_code: form.otp }), 'Đã bật 2FA.')}
          />
          <PrimaryButton
            title="Tắt 2FA"
            icon="shield-off"
            compact
            variant="ghost"
            busy={busyKey === 'disable2fa'}
            onPress={() => run('disable2fa', () => api.security.disable2fa(session.token, { password: form.password, otp_code: form.otp }), 'Đã tắt 2FA.')}
          />
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Email OTP</Text>
        <TextField label="Mật khẩu" value={form.password} secureTextEntry onChangeText={(password) => setForm((prev) => ({ ...prev, password }))} />
        <TextField label="Mã OTP email" value={form.emailOtp} keyboardType="number-pad" onChangeText={(emailOtp) => setForm((prev) => ({ ...prev, emailOtp }))} />
        <View style={styles.actionRow}>
          <PrimaryButton title="Gửi OTP" icon="mail" compact variant="ghost" busy={busyKey === 'sendEmailOtp'} onPress={() => run('sendEmailOtp', () => api.security.sendEmailOtp(session.token), 'Đã gửi OTP email.')} />
          <PrimaryButton title="Bật OTP" icon="check-circle" compact busy={busyKey === 'enableEmailOtp'} onPress={() => run('enableEmailOtp', () => api.security.enableEmailOtp(session.token, { otp_code: form.emailOtp }), 'Đã bật email OTP.')} />
          <PrimaryButton title="Tắt OTP" icon="x-circle" compact variant="ghost" busy={busyKey === 'disableEmailOtp'} onPress={() => run('disableEmailOtp', () => api.security.disableEmailOtp(session.token, { password: form.password, otp_code: form.emailOtp }), 'Đã tắt email OTP.')} />
        </View>
      </Card>
    </View>
  );
}

function SessionsScreen({ session, onUnauthorized, setGlobalMessage }) {
  const resource = useApiResource(
    useCallback(() => api.sessions.list(session.token), [session.token]),
    [session.token],
    onUnauthorized
  );

  const revoke = async (id) => {
    try {
      await api.sessions.revoke(session.token, id);
      setGlobalMessage({ type: 'success', text: 'Đã thu hồi phiên.' });
      resource.reload();
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    }
  };

  const revokeOthers = async () => {
    try {
      await api.sessions.revokeOthers(session.token);
      setGlobalMessage({ type: 'success', text: 'Đã đăng xuất tất cả thiết bị khác.' });
      resource.reload();
    } catch (error) {
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    }
  };

  return (
    <View>
      <Card>
        <PrimaryButton title="Đăng xuất thiết bị khác" icon="log-out" onPress={revokeOthers} />
      </Card>
      <ListShell
        resource={resource}
        title="Phiên đăng nhập"
        empty="Không có phiên đăng nhập."
        renderItem={(item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{compact(item.device_name, 'Thiết bị')}</Text>
            <Text style={styles.itemMeta}>IP: {compact(item.last_ip, '-')}</Text>
            <Text style={styles.itemMeta}>Dùng lần cuối: {dateTime(item.last_used_at)}</Text>
            <View style={styles.rowBetween}>
              <Badge value={item.is_current ? 'current' : 'active'} />
              {!!item.id && !item.is_current && <PrimaryButton title="Thu hồi" icon="x" compact variant="ghost" onPress={() => revoke(item.id)} />}
            </View>
          </Card>
        )}
      />
    </View>
  );
}

function ListShell({ resource, title, empty, renderItem, filters, page, onPage }) {
  const items = readItems(resource.data);
  const pagination = readPagination(resource.data);
  const currentPage = Number(page || pagination.current_page || 1);
  const hasNext =
    pagination.next_page_url ||
    (pagination.total && pagination.per_page && currentPage * Number(pagination.per_page) < Number(pagination.total));

  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState message={resource.error} onRetry={resource.reload} />;

  return (
    <View>
      {!!filters && <Card tone="soft">{filters}</Card>}
      <Text style={styles.sectionLabel}>{title}</Text>
      {!items.length ? <EmptyState title={empty} /> : items.map(renderItem)}
      {!!onPage && (
        <View style={styles.pagination}>
          <PrimaryButton title="Trước" icon="chevron-left" compact variant="ghost" disabled={currentPage <= 1} onPress={() => onPage(currentPage - 1)} />
          <Text style={styles.pageText}>Trang {currentPage}</Text>
          <PrimaryButton title="Sau" icon="chevron-right" compact variant="ghost" disabled={!hasNext} onPress={() => onPage(currentPage + 1)} />
        </View>
      )}
    </View>
  );
}

function PolicyViewer({ slug, title, onClose }) {
  const resource = useApiResource(useCallback(() => api.pages.get(slug), [slug]), [slug], undefined);
  const page = payloadData(resource.data);
  const html = buildPolicyHtml({
    title: page.title || title,
    content: page.content || '<p>Nội dung chính sách chưa có dữ liệu.</p>',
    updatedAt: page.updated_at,
  });

  return (
    <SafeAreaView style={styles.policyRoot}>
      <StatusBar style="light" backgroundColor={tokens.color.primary} />
      <View style={styles.policyHeader}>
        <IconButton icon="arrow-left" label="Quay lại" onPress={onClose} />
        <Text style={styles.policyTitle} numberOfLines={1}>{title}</Text>
      </View>
      {resource.loading ? (
        <LoadingState label="Đang tải nội dung chính sách..." />
      ) : resource.error ? (
        <View style={styles.policyFallback}>
          <ErrorState message={resource.error} onRetry={resource.reload} />
          <PrimaryButton title="Mở trên trình duyệt" icon="external-link" onPress={() => Linking.openURL(`https://hoantienmuahang.vn/${slug}`)} />
        </View>
      ) : (
        <WebView
          style={styles.webview}
          originWhitelist={['*']}
          source={{ html }}
          startInLoadingState
          renderLoading={() => <LoadingState label="Đang dựng nội dung..." />}
        />
      )}
    </SafeAreaView>
  );
}

function buildPolicyHtml({ title, content, updatedAt }) {
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 0; padding: 22px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #111827; line-height: 1.65; background: #fff; }
    h1 { font-size: 24px; line-height: 1.25; margin: 0 0 8px; color: #0f172a; font-weight: 600; }
    .updated { color: #6b7280; font-size: 13px; margin-bottom: 22px; }
    h2, h3 { color: #0f172a; margin-top: 24px; font-weight: 600; }
    strong, b { font-weight: 600; }
    p, li { font-size: 16px; }
    a { color: #ed1530; }
    img, table { max-width: 100%; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title || 'Chính sách')}</h1>
  <div class="updated">Cập nhật: ${escapeHtml(dateTime(updatedAt))}</div>
  ${content || '<p>Nội dung chưa được cập nhật.</p>'}
</body>
</html>`;
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: '#e8edf5',
  },
  botScreenRoot: {
    flex: 1,
    backgroundColor: tokens.color.primary,
  },
  botTopSafeArea: {
    flex: 0,
    backgroundColor: tokens.color.primary,
  },
  botRoot: {
    flex: 1,
    backgroundColor: '#fff',
  },
  botHeader: {
    minHeight: 66,
    backgroundColor: tokens.color.primary,
    paddingHorizontal: 18,
    paddingTop: 0,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  botHeaderIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  botHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  botHeaderTitle: {
    color: '#fff',
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '600',
  },
  botHeaderSubtitle: {
    color: '#fff',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 1,
  },
  botHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botHeaderAction: {
    width: 34,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botHeaderActionFramed: {
    width: 42,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  botMenuButton: {
    width: 40,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  botBody: {
    flex: 1,
    backgroundColor: '#e8edf5',
  },
  botScroll: {
    flex: 1,
  },
  botScrollContent: {
    paddingTop: 20,
    paddingHorizontal: 14,
    paddingBottom: 22,
    gap: 14,
  },
  botLoginBanner: {
    minHeight: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ffd7dc',
    backgroundColor: '#fff0f2',
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginHorizontal: 2,
  },
  botLoginText: {
    color: tokens.color.ink,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
  },
  botMessageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    maxWidth: '100%',
  },
  botUserRow: {
    alignItems: 'flex-end',
    paddingLeft: 58,
  },
  botUserBubble: {
    maxWidth: '82%',
    borderRadius: 15,
    borderBottomRightRadius: 5,
    borderWidth: 1,
    borderColor: '#b8e8fb',
    backgroundColor: '#dff5ff',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  botUserText: {
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 22,
  },
  botTypingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botInlineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  botStatusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10b981',
    marginTop: 7,
  },
  botText: {
    flex: 1,
    color: tokens.color.text,
    fontSize: 16,
    lineHeight: 26,
  },
  botErrorText: {
    color: '#b91c1c',
    fontSize: 16,
    lineHeight: 24,
  },
  botTitle: {
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    marginBottom: 8,
  },
  botAccountContent: {
    minWidth: 0,
    gap: 2,
  },
  botAccountRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 5,
  },
  botAccountLabel: {
    width: 118,
    color: tokens.color.ink,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  botAccountValue: {
    flex: 1,
    minWidth: 0,
    color: tokens.color.text,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'left',
  },
  botGuideLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 8,
  },
  botGuideIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  botCommandTitle: {
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  botCommandLine: {
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 28,
  },
  botInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 7,
  },
  botInfoLabel: {
    flex: 1,
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  botInfoValue: {
    flex: 1.2,
    color: tokens.color.text,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'right',
  },
  botInfoDanger: {
    color: tokens.color.primary,
  },
  botListItem: {
    borderTopWidth: 1,
    borderTopColor: '#eef1f6',
    paddingTop: 10,
    marginTop: 10,
    gap: 3,
  },
  botListTitle: {
    color: tokens.color.ink,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  botMeta: {
    color: tokens.color.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  botLinkText: {
    color: tokens.color.primary,
    backgroundColor: tokens.color.primarySoft,
    borderRadius: 10,
    padding: 12,
    lineHeight: 20,
    marginVertical: 8,
  },
  botFooter: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#ffd7dc',
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 10,
  },
  botQuickRow: {
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  botQuickButton: {
    minWidth: 102,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ffd0d8',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  botQuickText: {
    color: tokens.color.text,
    fontSize: 13,
    fontWeight: '600',
  },
  botComposerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  botComposerShell: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#ffd0d8',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  botComposerInput: {
    flex: 1,
    minWidth: 0,
    color: tokens.color.ink,
    fontSize: 15,
    lineHeight: 20,
    paddingVertical: 7,
  },
  botSendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3a0ab',
  },
  botSendButtonActive: {
    backgroundColor: tokens.color.primary,
  },
  menuOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15,23,42,0.36)',
  },
  menuScrim: {
    flex: 1,
  },
  menuPanel: {
    width: '76%',
    maxWidth: 360,
    backgroundColor: '#fff',
  },
  menuHeader: {
    minHeight: 82,
    backgroundColor: tokens.color.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
  },
  menuTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
  },
  menuCloseButton: {
    width: 43,
    height: 43,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItems: {
    paddingTop: 28,
    paddingHorizontal: 28,
    gap: 30,
  },
  menuItem: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  menuItemText: {
    color: tokens.color.text,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
  },
  bootRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.lg,
    backgroundColor: tokens.color.subtle,
    padding: tokens.space.xl,
  },
  bootTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: tokens.color.ink,
  },
  authRoot: {
    flex: 1,
    backgroundColor: tokens.color.subtle,
  },
  authScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: tokens.space.xl,
  },
  authCard: {
    marginBottom: 0,
  },
  authBrand: {
    alignItems: 'center',
    gap: tokens.space.sm,
    marginBottom: tokens.space.xl,
  },
  authTitle: {
    color: tokens.color.ink,
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
  authSubtitle: {
    color: tokens.color.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  authHint: {
    color: tokens.color.muted,
    lineHeight: 20,
    marginBottom: tokens.space.md,
  },
  authLinks: {
    gap: tokens.space.md,
    alignItems: 'center',
    marginTop: tokens.space.lg,
  },
  termsBox: {
    flexDirection: 'row',
    gap: tokens.space.md,
    alignItems: 'flex-start',
    marginBottom: tokens.space.lg,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.color.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  checkboxActive: {
    backgroundColor: tokens.color.primary,
    borderColor: tokens.color.primary,
  },
  termsText: {
    flex: 1,
    color: tokens.color.text,
    lineHeight: 20,
  },
  textLink: {
    color: tokens.color.primary,
    fontWeight: '600',
  },
  chatHeader: {
    minHeight: 80,
    backgroundColor: tokens.color.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  headerIconButton: {
    width: 42,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconButtonFramed: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  headerMenuButton: {
    width: 42,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  chatShell: {
    flex: 1,
    backgroundColor: '#e8edf5',
  },
  chatTranscript: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#e8edf5',
  },
  chatRail: {
    width: 68,
    alignItems: 'center',
    backgroundColor: '#e3e9f2',
    paddingTop: 34,
    paddingBottom: 18,
    gap: tokens.space.md,
  },
  railLine: {
    width: 1,
    height: 94,
    backgroundColor: '#cfd7e5',
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    paddingTop: 10,
    paddingRight: 14,
    paddingBottom: 24,
    paddingLeft: 0,
  },
  chatMessageStack: {
    gap: 14,
  },
  chatBubble: {
    maxWidth: '96%',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  botBubble: {
    flex: 1,
    maxWidth: '88%',
    borderRadius: 16,
    borderBottomLeftRadius: 5,
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingVertical: 14,
    ...tokens.shadow.card,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#dff5ff',
    borderWidth: 1,
    borderColor: '#b8e8fb',
    borderBottomRightRadius: 5,
  },
  chatBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space.sm,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10b981',
    marginTop: 6,
  },
  chatText: {
    flex: 1,
    color: tokens.color.text,
    fontSize: 16,
    lineHeight: 25,
  },
  userCommand: {
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 22,
  },
  chatBubbleTitle: {
    color: tokens.color.ink,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: tokens.space.sm,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space.sm,
    marginTop: tokens.space.sm,
  },
  instructionIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  instructionText: {
    flex: 1,
    color: tokens.color.text,
    fontSize: 15,
    lineHeight: 25,
  },
  commandTitle: {
    color: tokens.color.ink,
    fontSize: 15,
    fontWeight: '600',
    marginTop: tokens.space.md,
    marginBottom: tokens.space.sm,
  },
  commandList: {
    gap: tokens.space.sm,
  },
  commandPill: {
    maxWidth: '100%',
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#ffd0d8',
    backgroundColor: tokens.color.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.sm,
  },
  commandTextWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  commandPillText: {
    color: tokens.color.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  commandDescription: {
    flex: 1,
    color: tokens.color.primary,
    fontSize: 14,
    lineHeight: 19,
  },
  chatFooter: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#edf0f5',
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 18 : 10,
  },
  quickCommandRow: {
    gap: tokens.space.sm,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  quickCommand: {
    minWidth: 124,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#ffd0d8',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
  },
  quickCommandActive: {
    backgroundColor: tokens.color.primarySoft,
  },
  quickCommandText: {
    color: tokens.color.text,
    fontSize: 14,
    fontWeight: '600',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    paddingHorizontal: 16,
  },
  composerInputShell: {
    flex: 1,
    minHeight: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: '#ffd0d8',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    paddingHorizontal: 18,
  },
  composerInput: {
    flex: 1,
    color: tokens.color.ink,
    fontSize: 16,
    paddingVertical: tokens.space.sm,
  },
  sendButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef7f8e',
  },
  header: {
    backgroundColor: tokens.color.primary,
    paddingHorizontal: tokens.space.lg,
    paddingTop: tokens.space.md,
    paddingBottom: tokens.space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space.md,
  },
  headerIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  headerSubtitle: {
    color: '#ffe6ea',
    marginTop: 2,
  },
  navWrap: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: tokens.color.border,
  },
  navContent: {
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.md,
  },
  navItem: {
    minHeight: 40,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    backgroundColor: tokens.color.subtle,
    borderWidth: 1,
    borderColor: tokens.color.border,
  },
  navItemActive: {
    backgroundColor: tokens.color.primary,
    borderColor: tokens.color.primary,
  },
  navText: {
    color: tokens.color.text,
    fontWeight: '600',
  },
  navTextActive: {
    color: '#fff',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: tokens.space.lg,
    paddingBottom: 48,
  },
  cardTitle: {
    color: tokens.color.ink,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: tokens.space.md,
  },
  bodyText: {
    color: tokens.color.text,
    lineHeight: 21,
    marginBottom: tokens.space.md,
  },
  urlText: {
    color: tokens.color.primary,
    backgroundColor: tokens.color.primarySoft,
    borderRadius: tokens.radius.md,
    padding: tokens.space.md,
    lineHeight: 20,
    marginVertical: tokens.space.md,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space.md,
    marginBottom: tokens.space.md,
  },
  quickCard: {
    width: '47.5%',
    minHeight: 74,
    borderRadius: tokens.radius.lg,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: tokens.color.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  quickText: {
    color: tokens.color.ink,
    fontWeight: '600',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space.md,
    marginTop: tokens.space.md,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space.sm,
    alignItems: 'center',
    marginTop: tokens.space.sm,
  },
  itemTitle: {
    color: tokens.color.ink,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: tokens.space.sm,
  },
  itemMeta: {
    color: tokens.color.muted,
    lineHeight: 20,
  },
  sectionLabel: {
    color: tokens.color.ink,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: tokens.space.md,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space.md,
    marginTop: tokens.space.md,
  },
  pageText: {
    color: tokens.color.text,
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: tokens.color.border,
    overflow: 'hidden',
    marginVertical: tokens.space.md,
  },
  progressFill: {
    height: '100%',
    backgroundColor: tokens.color.primary,
  },
  qrImage: {
    width: 180,
    height: 180,
    alignSelf: 'center',
    marginVertical: tokens.space.md,
  },
  policyRoot: {
    flex: 1,
    backgroundColor: '#fff',
  },
  policyHeader: {
    minHeight: 62,
    backgroundColor: tokens.color.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    paddingHorizontal: tokens.space.md,
  },
  policyTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  webview: {
    flex: 1,
  },
  policyFallback: {
    flex: 1,
    padding: tokens.space.lg,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.86,
  },
});
