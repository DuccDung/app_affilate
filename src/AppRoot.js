import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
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
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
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
  points,
  payloadData,
  percent,
  readItems,
  readPagination,
  safeJson,
} from './format';

const HOME_BACKGROUND = require('../assets/rewards-home.png');
const AUTH_BACKGROUND = require('../assets/auth_bg.png');
const WITHDRAWAL_WEBVIEW_URL = 'https://qbot.vn/apps/doidiem';
const WITHDRAWAL_ALLOWED_ORIGIN = 'https://qbot.vn';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const LOCAL_POLICIES = {
  'chinh-sach-bao-mat': {
    title: 'Chính sách quyền riêng tư',
    updated_at: '2026-07-23',
    content: `
      <h2>1. Dữ liệu chúng tôi thu thập</h2>
      <p>Ứng dụng yêu cầu địa chỉ email để tạo, xác thực, đăng nhập, khôi phục và bảo vệ tài khoản. Tên hiển thị là không bắt buộc.</p>
      <p>Ứng dụng xử lý liên kết sản phẩm do bạn nhập, mã đơn hàng, trạng thái đơn, số điểm, lịch sử điểm, quà đã chọn, yêu cầu đổi quà, nhật ký bảo mật và thông tin thiết bị cần thiết để vận hành dịch vụ.</p>
      <p>Nếu bạn đồng ý nhận thông báo, ứng dụng lưu mã push của thiết bị. Bạn có thể từ chối hoặc tắt quyền này bất cứ lúc nào mà không mất quyền sử dụng các tính năng khác.</p>
      <p>Ứng dụng không yêu cầu số điện thoại khi đăng ký, không truy cập danh bạ và không thu thập tài khoản ngân hàng hoặc ví điện tử.</p>
      <h2>2. Mục đích sử dụng</h2>
      <p>Dữ liệu được dùng để quản lý tài khoản; tạo liên kết mua sắm; ghi nhận, đối soát đơn và điểm; xử lý đổi quà; gửi thông báo; hỗ trợ người dùng; phòng chống gian lận và bảo vệ hệ thống.</p>
      <h2>3. Chia sẻ và bảo vệ dữ liệu</h2>
      <p>Thông tin chỉ được chia sẻ với đơn vị vận hành hạ tầng, nhà cung cấp thông báo và đối tác thương mại điện tử khi cần thiết để cung cấp dịch vụ, hoặc khi pháp luật yêu cầu. Chúng tôi không bán dữ liệu cá nhân.</p>
      <h2>4. Lưu giữ và xóa dữ liệu</h2>
      <p>Dữ liệu được lưu trong thời gian tài khoản hoạt động và trong thời hạn cần thiết để giải quyết giao dịch, gian lận hoặc nghĩa vụ pháp lý. Bạn có thể gửi yêu cầu xóa tài khoản ngay trong ứng dụng. Khi xóa, điểm chưa sử dụng sẽ bị hủy và dữ liệu sẽ được xóa hoặc ẩn danh, trừ phần phải lưu theo pháp luật.</p>
      <h2>5. Liên hệ</h2>
      <p>Email hỗ trợ: hotro@hoantienmuahang.vn</p>
    `,
  },
  'dieu-khoan-su-dung': {
    title: 'Điều khoản sử dụng',
    updated_at: '2026-07-23',
    content: `
      <h2>1. Dịch vụ điểm thưởng</h2>
      <p>Ứng dụng giúp người dùng tạo liên kết mua sắm, theo dõi đơn đủ điều kiện, nhận điểm thưởng và dùng điểm để đổi quà trong chương trình.</p>
      <h2>2. Bản chất của điểm</h2>
      <p>Điểm không phải tiền, không có giá trị tiền mặt, không thể rút, chuyển nhượng, mua bán hoặc quy đổi thành tài sản tài chính. Điểm chỉ được sử dụng để đổi những quà tặng đang được công bố trong ứng dụng.</p>
      <h2>3. Ghi nhận điểm</h2>
      <p>Điểm dự kiến có thể thay đổi sau khi sàn thương mại điện tử đối soát. Đơn bị hủy, hoàn trả, không được ghi nhận hoặc vi phạm điều kiện chương trình sẽ không được cộng điểm.</p>
      <h2>4. Đổi quà</h2>
      <p>Quà tặng phụ thuộc vào số lượng, thời gian và điều kiện hiển thị tại thời điểm đổi. Yêu cầu chỉ được chấp nhận khi tài khoản đủ điểm và quà còn khả dụng. Điểm tương ứng sẽ được trừ khi yêu cầu được hệ thống ghi nhận.</p>
      <h2>5. Tài khoản</h2>
      <p>Người dùng chịu trách nhiệm bảo vệ thông tin đăng nhập và không được tạo nhiều tài khoản để gian lận điểm. Bạn có thể yêu cầu xóa tài khoản trong ứng dụng; điểm còn lại sẽ bị hủy khi tài khoản được xóa.</p>
      <h2>6. Liên hệ</h2>
      <p>Email hỗ trợ: hotro@hoantienmuahang.vn</p>
    `,
  },
};

LOCAL_POLICIES['dieu-khoan-dich-vu'] = LOCAL_POLICIES['dieu-khoan-su-dung'];

const BASIC_GIFTS = [
  {
    id: 'sample-notebook',
    name: 'Sổ tay điểm thưởng',
    description: 'Sổ tay nhỏ gọn dùng hằng ngày.',
    points_required: 5000,
    icon: 'book-open',
    placeholder: true,
  },
  {
    id: 'sample-tote-bag',
    name: 'Túi vải mua sắm',
    description: 'Túi vải tái sử dụng, phù hợp khi đi mua sắm.',
    points_required: 10000,
    icon: 'shopping-bag',
    placeholder: true,
  },
  {
    id: 'sample-bottle',
    name: 'Bình nước cá nhân',
    description: 'Bình nước tiện dụng dành cho học tập và làm việc.',
    points_required: 15000,
    icon: 'coffee',
    placeholder: true,
  },
];

const NAV_ITEMS = [
  { key: 'home', label: 'Tổng quan', icon: 'home' },
  { key: 'account', label: 'Tài khoản', icon: 'user' },
  { key: 'orders', label: 'Đơn hàng', icon: 'package' },
  { key: 'gifts', label: 'Đổi quà', icon: 'gift' },
  { key: 'notifications', label: 'Thông báo', icon: 'bell' },
  { key: 'tasks', label: 'Nhiệm vụ', icon: 'gift' },
  { key: 'referrals', label: 'Giới thiệu', icon: 'share-2' },
  { key: 'balance', label: 'Lịch sử điểm', icon: 'activity' },
  { key: 'logs', label: 'Nhật ký', icon: 'clock' },
  { key: 'security', label: 'Bảo mật', icon: 'shield' },
  { key: 'sessions', label: 'Phiên', icon: 'monitor' },
  { key: 'devices', label: 'Thiết bị', icon: 'smartphone' },
  { key: 'pages', label: 'Chính sách', icon: 'file-text' },
];

const CHAT_COMMANDS = [
  { command: '/huongdan', label: 'Hướng dẫn', description: 'xem hướng dẫn sử dụng', screen: 'home', icon: 'book-open' },
  { command: '/taikhoan', label: 'Tài khoản', description: 'xem hồ sơ và tổng điểm', screen: 'account', icon: 'user' },
  { command: '/sodiem', label: 'Số điểm', description: 'xem tổng điểm thưởng', screen: 'account', icon: 'star' },
  { command: '/donhang', label: 'Đơn hàng', description: 'xem đơn tích điểm', screen: 'orders', icon: 'package' },
  { command: '/thongbao', label: 'Thông báo', description: 'xem thông báo chưa đọc', screen: 'notifications', icon: 'inbox' },
  { command: '/doctatca', label: 'Đọc tất cả', description: 'đánh dấu tất cả thông báo đã đọc', screen: 'notifications', icon: 'check-circle' },
  { command: '/doiqua', label: 'Đổi quà', description: 'xem quà và dùng điểm để đổi', screen: 'gifts', icon: 'gift' },
  { command: '/nhiemvu', label: 'Nhiệm vụ', description: 'xem nhiệm vụ nhận thưởng', screen: 'tasks', icon: 'gift' },
  { command: '/gioithieu', label: 'Giới thiệu', description: 'xem mã và điểm giới thiệu', screen: 'referrals', icon: 'share-2' },
  { command: '/lichsudiem', label: 'Lịch sử điểm', description: 'xem lịch sử cộng trừ điểm', screen: 'balance', icon: 'activity' },
  { command: '/nhatky', label: 'Nhật ký', description: 'xem nhật ký hoạt động', screen: 'logs', icon: 'clock' },
  { command: '/baomat', label: 'Bảo mật', description: 'xem trạng thái bảo mật', screen: 'security', icon: 'shield' },
  { command: '/phien', label: 'Phiên', description: 'xem phiên đăng nhập', screen: 'sessions', icon: 'monitor' },
  { command: '/thietbi', label: 'Thiết bị', description: 'xem thiết bị nhận push', screen: 'devices', icon: 'smartphone' },
  { command: '/chinhsach', label: 'Chính sách', description: 'xem trang chính sách', screen: 'pages', icon: 'file-text' },
  { command: '/capnhat', label: 'Cập nhật hồ sơ', description: 'cập nhật tên hiển thị không bắt buộc', screen: 'account', icon: 'user' },
  { command: '/doimatkhau', label: 'Đổi mật khẩu', description: 'đổi mật khẩu tài khoản', screen: 'account', icon: 'lock' },
  { command: '/xoataikhoan', label: 'Xóa tài khoản', description: 'tự xóa tài khoản nếu hệ thống cho phép', screen: 'account', icon: 'trash-2' },
  { command: '/xoachat', label: 'Xóa chat', description: 'xóa nội dung chat hiện tại', screen: 'home', icon: 'trash' },
  { command: '/dangxuat', label: 'Đăng xuất', description: 'đăng xuất tài khoản hiện tại', screen: 'logout', icon: 'log-out' },
];

const QUICK_ACTIONS = [
  { key: 'home', label: 'Hướng dẫn', icon: 'book-open' },
  { key: 'account', label: 'Số điểm', icon: 'star' },
  { key: 'orders', label: 'Đơn hàng', icon: 'package' },
  { key: 'gifts', label: 'Đổi quà', icon: 'gift' },
];

const SCREEN_COMMANDS = {
  home: '/huongdan',
  account: '/sodiem',
  orders: '/donhang',
  gifts: '/doiqua',
  notifications: '/thongbao',
  tasks: '/nhiemvu',
  referrals: '/gioithieu',
  balance: '/lichsudiem',
  logs: '/nhatky',
  security: '/baomat',
  sessions: '/phien',
  devices: '/thietbi',
  pages: '/chinhsach',
};

const initialAuthForm = {
  email: '',
  password: '',
  passwordConfirmation: '',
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

function getPointBalance(account = {}) {
  const wallet = account.wallet || {};
  return Number(wallet.points ?? wallet.balance ?? account.points ?? account.balance ?? account.user?.points ?? account.user?.balance ?? 0);
}

function getGiftPointCost(gift = {}) {
  return Number(gift.points_required ?? gift.required_points ?? gift.point_cost ?? gift.points ?? gift.price ?? 0);
}

function getGiftTitle(gift = {}) {
  return compact(gift.name || gift.title, 'Quà tặng');
}

function botPoints(value) {
  return points(value).replace(/\s*điểm$/i, 'đ');
}

function isAllowedWithdrawalUrl(url = '') {
  try {
    return new URL(url).origin === WITHDRAWAL_ALLOWED_ORIGIN;
  } catch {
    return false;
  }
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
  const [websiteViewer, setWebsiteViewer] = useState(null);
  const [globalMessage, setGlobalMessage] = useState({ type: '', text: '' });
  const [composerText, setComposerText] = useState('');
  const [composerBusy, setComposerBusy] = useState(false);
  const [composerCashback, setComposerCashback] = useState(null);
  const [entryMode, setEntryMode] = useState('home');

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
          setEntryMode('chat');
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
    setEntryMode('auth');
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
    setEntryMode('chat');

    setTimeout(async () => {
      try {
        const pushToken = await registerPushDevice(nextSession.token);
        const sessionWithPush = { ...nextSession, pushToken };
        setSession((current) => {
          if (!current || current.token !== nextSession.token) return current;
          return sessionWithPush;
        });
        await saveSession(sessionWithPush);
        setGlobalMessage({ type: 'success', text: 'Đã đăng ký thông báo đẩy.' });
      } catch (error) {
        setGlobalMessage({
          type: 'info',
          text: `Chưa đăng ký được thông báo đẩy: ${getErrorMessage(error)}`,
        });
      }
    }, 700);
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
    setEntryMode('home');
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
      setGlobalMessage({ type: 'success', text: 'Đã tạo link mua sắm tích điểm.' });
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

  if (websiteViewer) {
    return (
      <WebsiteViewer
        url={websiteViewer.url}
        title={websiteViewer.title}
        onClose={() => setWebsiteViewer(null)}
      />
    );
  }

  if (booting) {
    return (
      <SafeAreaView style={styles.bootRoot}>
        <StatusBar style="dark" />
        <BrandMark size={68} />
        <Text style={styles.bootTitle}>Điểm Thưởng Mua Hàng</Text>
        <LoadingState label="Đang khởi động ứng dụng..." />
      </SafeAreaView>
    );
  }

  if (entryMode === 'home') {
    return (
      <LandingScreen
        session={session}
        onLogin={() => {
          setAuthMode('login');
          setAuthMessage({ type: '', text: '' });
          setEntryMode(session?.token ? 'chat' : 'auth');
        }}
        onRegister={() => {
          setAuthMode('register');
          setAuthMessage({ type: '', text: '' });
          setEntryMode('auth');
        }}
        onEnterChat={() => setEntryMode(session?.token ? 'chat' : 'auth')}
      />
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
      onOpenWebsite={(url, title) => setWebsiteViewer({ url, title })}
    />
  );
}

function LandingScreen({ session, onLogin, onRegister, onEnterChat }) {
  const { width, height } = useWindowDimensions();
  const loggedIn = !!session?.token;
  const tiny = width < 360;
  const compact = width < 390;
  const wide = width >= 600;
  const short = height < 720;
  const side = tiny ? 12 : compact ? 14 : wide ? 34 : 16;
  const contentWidth = wide ? Math.min(560, width - side * 2) : width - side * 2;
  const heroWidth = wide ? Math.min(420, contentWidth * 0.76) : Math.min(contentWidth * 0.86, 360);
  const titleSize = tiny ? 23 : compact ? 26 : wide ? 34 : 29;
  const titleLineHeight = tiny ? 30 : compact ? 33 : wide ? 42 : 36;

  return (
    <View style={styles.landingRoot}>
      <StatusBar style="dark" backgroundColor="#fff" translucent={false} />
      <ImageBackground
        source={HOME_BACKGROUND}
        style={styles.landingBackground}
        imageStyle={styles.landingBackgroundImage}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.landingSafe}>
          <ScrollView
            style={styles.landingScroll}
            contentContainerStyle={[
              styles.landingContent,
              {
                width: contentWidth,
                minHeight: height,
                paddingTop: short ? 16 : compact ? 20 : 26,
                paddingBottom: compact ? 30 : 38,
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.landingLogoBlock}>
              <BrandMark size={compact ? 50 : 58} />
              <View style={styles.landingBrandTextBlock}>
                <Text style={[styles.landingBrandRed, styles.landingIntroBrandRed]}>điểm thưởng</Text>
                <Text style={[styles.landingBrandDark, styles.landingIntroBrandDark]}>mua hàng</Text>
              </View>
            </View>

            <View style={[styles.landingHeroCopy, { width: heroWidth }]}>
              <Text style={[styles.landingTitle, { fontSize: titleSize, lineHeight: titleLineHeight }]}>
                Mua sắm như bình thường, tích{' '}
                <Text style={styles.landingTitleRed}>điểm đổi quà</Text>
              </Text>
              <Text style={styles.landingSubtitle}>
                Dán link sản phẩm, nhận điểm sau khi đơn được duyệt và dùng điểm để đổi quà.
              </Text>
            </View>

            <View style={styles.landingAuthCard}>
              <Text style={styles.landingAuthTitle}>Bắt đầu với tài khoản của bạn</Text>
              <Text style={styles.landingAuthText}>
                Đăng ký bằng email để lưu đơn tích điểm, theo dõi tổng điểm và nhận thông báo cập nhật.
              </Text>
              <View style={[styles.landingAuthActions, compact && styles.landingAuthActionsCompact]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đăng ký miễn phí"
                  onPress={onRegister}
                  style={({ pressed }) => [styles.landingPrimaryCta, pressed && styles.pressed]}
                >
                  <Feather name="user-plus" size={18} color="#fff" />
                  <Text style={styles.landingPrimaryCtaText}>Đăng ký miễn phí</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={loggedIn ? 'Vào trợ lý tích điểm' : 'Đăng nhập'}
                  onPress={loggedIn ? onEnterChat : onLogin}
                  style={({ pressed }) => [styles.landingSecondaryCta, pressed && styles.pressed]}
                >
                  <Feather name={loggedIn ? 'message-circle' : 'log-in'} size={18} color={tokens.color.primary} />
                  <Text style={styles.landingSecondaryCtaText}>{loggedIn ? 'Vào bot' : 'Đăng nhập'}</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.landingBenefits, compact && styles.landingBenefitsCompact]}>
              <LandingBenefit compact={compact} icon="link" title="Dán link" text="Gửi link sản phẩm Shopee hoặc TikTok Shop." />
              <LandingBenefit compact={compact} icon="search" title="Tích điểm" text="Theo dõi điểm dự kiến từ từng đơn hàng." />
              <LandingBenefit compact={compact} icon="gift" title="Đổi quà" text="Dùng điểm thưởng để nhận quà trong chương trình." />
            </View>
          </ScrollView>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

function LandingBenefit({ icon, title, text, compact = false }) {
  return (
    <View style={[styles.landingBenefit, compact && styles.landingBenefitCompact]}>
      <View style={[styles.landingBenefitIcon, compact && styles.landingBenefitIconCompact]}>
        <Feather name={icon} size={compact ? 18 : 20} color={tokens.color.primary} />
      </View>
      <View style={styles.landingBenefitCopy}>
        <Text style={[styles.landingBenefitTitle, compact && styles.landingBenefitTitleCompact]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.landingBenefitText, compact && styles.landingBenefitTextCompact]} numberOfLines={2}>{text}</Text>
      </View>
    </View>
  );
}

function ChatApp({ session, config, onLogout, onUnauthorized, onOpenPolicy, onOpenWebsite }) {
  const [messages, setMessages] = useState(() => makeInitialChatMessages(session.email));
  const [composer, setComposer] = useState('');
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [accountDeletionOpen, setAccountDeletionOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deletePasswordVisible, setDeletePasswordVisible] = useState(false);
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

  const openAccountDeletion = useCallback(() => {
    setDeletePassword('');
    setDeleteConfirm('');
    setDeleteError('');
    setDeletePasswordVisible(false);
    setAccountDeletionOpen(true);
  }, []);

  const cancelAccountDeletion = useCallback(() => {
    if (deleteBusy) return;
    setAccountDeletionOpen(false);
    setDeletePassword('');
    setDeleteConfirm('');
    setDeleteError('');
    setDeletePasswordVisible(false);
  }, [deleteBusy]);

  const submitAccountDeletion = useCallback(async () => {
    if (!deletePassword || deleteConfirm !== 'XOA' || deleteBusy) return;

    setDeleteBusy(true);
    setDeleteError('');
    try {
      await api.account.delete(session.token, {
        confirm: deleteConfirm,
        password: deletePassword,
      });
      setAccountDeletionOpen(false);
      setDeletePassword('');
      setDeleteConfirm('');
      await onLogout();
    } catch (error) {
      if (error?.status === 401) {
        setAccountDeletionOpen(false);
        await onUnauthorized();
        return;
      }
      setDeleteError(getErrorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  }, [deleteBusy, deleteConfirm, deletePassword, onLogout, onUnauthorized, session.token]);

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

      if (!options.skipUserBubble && command !== '/xoachat' && command !== '/doiqua') {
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
        case '/sodiem':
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
        case '/doiqua':
          setWithdrawalOpen(true);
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
        case '/lichsudiem':
          await runApi(
            () => api.pointLogs.list(session.token, { per_page: 20 }),
            (payload) => appendMessages({ from: 'bot', kind: 'balanceLogs', payload })
          );
          return;
        case '/nhatky':
          await runApi(
            () => api.logs.list(session.token, { per_page: 20 }),
            (payload) => appendMessages({ from: 'bot', kind: 'activityLogs', payload })
          );
          return;
        case '/baomat':
          await runApi(
            () => api.security.get(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'security', payload })
          );
          return;
        case '/phien':
          await runApi(
            () => api.sessions.list(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'sessions', payload })
          );
          return;
        case '/thietbi':
          await runApi(
            () => api.devices.list(session.token),
            (payload) => appendMessages({ from: 'bot', kind: 'devices', payload })
          );
          return;
        case '/chinhsach':
          appendMessages({
            from: 'bot',
            kind: 'pages',
            payload: {
              data: {
                items: [
                  { slug: 'chinh-sach-bao-mat', title: 'Chính sách quyền riêng tư' },
                  { slug: 'dieu-khoan-su-dung', title: 'Điều khoản sử dụng' },
                ],
              },
            },
          });
          return;
        case '/capnhat':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Tên hiển thị là thông tin không bắt buộc. Bạn có thể cập nhật tại mục Tài khoản.',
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
          if (config?.features?.self_delete_enabled === false) {
            appendMessages({
              from: 'bot',
              kind: 'error',
              text: 'Hệ thống hiện chưa mở chức năng tự xóa tài khoản.',
            });
            return;
          }
          openAccountDeletion();
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Vui lòng nhập mật khẩu hiện tại và chữ XOA trong biểu mẫu xác nhận. Không gửi mật khẩu vào nội dung chat.',
          });
          return;
        case '/ok':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Để xóa tài khoản an toàn, dùng lệnh /xoataikhoan và xác nhận trong biểu mẫu bảo mật.',
          });
          return;
        case '/huy':
          appendMessages({ from: 'bot', kind: 'text', text: 'Không có thao tác nào đang chờ xác nhận.' });
          return;
        case '/hotro':
          appendMessages({
            from: 'bot',
            kind: 'text',
            text: 'Hỗ trợ: bạn có thể gửi nội dung cần xử lý tại nhóm Zalo https://zalo.me/g/5lqqyvfhem7kgbrjxk7k hoặc liên hệ 0375823061.',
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
    [appendMessages, busy, config, onLogout, openAccountDeletion, resetChat, runApi, session.token]
  );

  const submitComposer = useCallback(() => {
    const value = composer.trim();
    if (!value) return;
    setComposer('');
    executeCommand(value);
  }, [composer, executeCommand]);

  const pasteComposer = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text?.trim()) {
        setComposer(text.trim());
      }
    } catch {
      appendMessages({ from: 'bot', kind: 'error', text: 'Không đọc được nội dung đã sao chép.' });
    }
  }, [appendMessages]);

  const submitGiftRedemption = useCallback(
    async (gift) => {
      if (!gift?.id || busy) return;
      appendMessages({
        from: 'user',
        kind: 'text',
        text: `Đổi quà: ${getGiftTitle(gift)} (${points(getGiftPointCost(gift))})`,
      });
      setBusy(true);
      try {
        const payload = await api.gifts.redeem(session.token, gift.id);
        appendMessages({
          from: 'bot',
          kind: 'success',
          text: payload?.message || 'Đã gửi yêu cầu đổi quà. Bạn có thể theo dõi trạng thái trong mục Đổi quà.',
        });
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
    [appendMessages, busy, onUnauthorized, session.token]
  );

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
            <Text style={styles.botHeaderTitle} numberOfLines={1}>Điểm thưởng mua hàng</Text>
            <Text style={styles.botHeaderSubtitle} numberOfLines={1}>{session.email}</Text>
          </View>
        </View>
        <View style={styles.botHeaderActions}>
          <HeaderAction icon="shield" label="Bảo mật" onPress={() => runQuickCommand('/baomat')} />
          <HeaderAction framed icon="gift" label="Đổi quà" onPress={() => runQuickCommand('/doiqua')} />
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

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 48 : 0}
      >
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
                onRedeemGift={submitGiftRedemption}
              />
            ))}
            {busy && <TypingMessage />}
          </ScrollView>
        </View>

        <View style={styles.botFooter}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.botQuickRow}>
            {[
              ['Hướng dẫn', '/huongdan', 'book-open'],
              ['Số điểm', '/taikhoan', 'star'],
              ['Đơn hàng', '/donhang', 'package'],
              ['Đổi quà', '/doiqua', 'gift'],
              ['Thông báo', '/thongbao', 'bell'],
              ['Nhiệm vụ', '/nhiemvu', 'gift'],
              ['Giới thiệu', '/gioithieu', 'share-2'],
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dán link"
                hitSlop={8}
                onPress={pasteComposer}
                style={({ pressed }) => [styles.botPasteButton, pressed && styles.pressed]}
              >
                <Feather name="clipboard" size={20} color={tokens.color.primary} />
              </Pressable>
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
        onPrivacy={() => {
          setMenuOpen(false);
          onOpenPolicy('chinh-sach-bao-mat', 'Chính sách quyền riêng tư');
        }}
        onTerms={() => {
          setMenuOpen(false);
          onOpenPolicy('dieu-khoan-su-dung', 'Điều khoản sử dụng');
        }}
        onCommand={(command) => {
          setMenuOpen(false);
          runQuickCommand(command);
        }}
        onLogout={async () => {
          setMenuOpen(false);
          await onLogout();
        }}
      />
      {withdrawalOpen && (
        <WithdrawalWebView
          accessToken={session.token}
          onClose={() => setWithdrawalOpen(false)}
          onAuthRequired={() => {
            setWithdrawalOpen(false);
            onUnauthorized();
          }}
        />
      )}
      <AccountDeletionModal
        visible={accountDeletionOpen}
        password={deletePassword}
        confirm={deleteConfirm}
        error={deleteError}
        busy={deleteBusy}
        passwordVisible={deletePasswordVisible}
        onChangePassword={setDeletePassword}
        onChangeConfirm={setDeleteConfirm}
        onTogglePassword={() => setDeletePasswordVisible((current) => !current)}
        onCancel={cancelAccountDeletion}
        onSubmit={submitAccountDeletion}
      />
    </View>
    </View>
  );
}

function AccountDeletionModal({
  visible,
  password,
  confirm,
  error,
  busy,
  passwordVisible,
  onChangePassword,
  onChangeConfirm,
  onTogglePassword,
  onCancel,
  onSubmit,
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.accountDeleteOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hủy xóa tài khoản"
          style={styles.accountDeleteScrim}
          disabled={busy}
          onPress={onCancel}
        />
        <ScrollView
          contentContainerStyle={styles.accountDeleteScrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.accountDeleteCard}>
            <View style={styles.accountDeleteIcon}>
              <Feather name="alert-triangle" size={24} color={tokens.color.danger} />
            </View>
            <Text style={styles.accountDeleteTitle}>Xóa tài khoản vĩnh viễn?</Text>
            <Text style={styles.accountDeleteDescription}>
              Toàn bộ điểm chưa sử dụng sẽ bị hủy. Thao tác này không thể hoàn tác và chỉ thực hiện được khi số dư bằng 0.
            </Text>
            {!!error && <Text style={styles.accountDeleteError}>{error}</Text>}
            <TextField
              label="Mật khẩu hiện tại"
              value={password}
              secureTextEntry={!passwordVisible}
              right={
                <PasswordVisibilityButton
                  visible={passwordVisible}
                  onPress={onTogglePassword}
                />
              }
              onChangeText={onChangePassword}
            />
            <TextField
              label="Nhập XOA để xác nhận"
              value={confirm}
              autoCapitalize="characters"
              onChangeText={onChangeConfirm}
            />
            <View style={styles.accountDeleteActions}>
              <PrimaryButton
                title="Hủy"
                icon="x"
                variant="ghost"
                disabled={busy}
                onPress={onCancel}
              />
              <PrimaryButton
                title="Xóa vĩnh viễn"
                icon="trash-2"
                variant="danger"
                busy={busy}
                disabled={!password || confirm !== 'XOA'}
                onPress={onSubmit}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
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
    { id: 'login-success', from: 'bot', kind: 'success', text: 'Đăng nhập thành công!' },
    {
      id: 'login-intro',
      from: 'bot',
      kind: 'success',
      text: 'Bạn đã đăng nhập thành công. Hãy dán link sản phẩm Shopee hoặc TikTok Shop để tạo link mua sắm tích điểm.',
    },
  ];
}

function ChatMessage({ message, onCommand, onOpenPolicy, onRedeemGift }) {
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
        <BotMessageContent
          message={message}
          onCommand={onCommand}
          onOpenPolicy={onOpenPolicy}
          onRedeemGift={onRedeemGift}
        />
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

function BotMessageContent({ message, onCommand, onOpenPolicy, onRedeemGift }) {
  const data = payloadData(message.payload);
  const items = readItems(message.payload);

  if (message.kind === 'guide') return <GuideMessage onCommand={onCommand} />;
  if (message.kind === 'account') return <AccountMessage data={data} />;
  if (message.kind === 'orders') return <OrdersMessage items={items} />;
  if (message.kind === 'gifts') return <GiftsMessage payload={message.payload} config={message.config} onRedeem={onRedeemGift} />;
  if (message.kind === 'notifications') return <NotificationsMessage items={items} />;
  if (message.kind === 'tasks') return <TasksMessage payload={message.payload} items={items} />;
  if (message.kind === 'referrals') return <ReferralsMessage data={data} items={items} />;
  if (message.kind === 'balanceLogs') return <BalanceLogsMessage items={items} />;
  if (message.kind === 'activityLogs') return <ActivityLogsMessage items={items} />;
  if (message.kind === 'security') return <SecurityMessage data={data} />;
  if (message.kind === 'sessions') return <SessionsMessage items={items} />;
  if (message.kind === 'devices') return <DevicesMessage items={items} />;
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
        'Sau khi đơn được duyệt, điểm thưởng sẽ được cộng vào tài khoản để đổi quà.',
      ].map((text, index) => (
        <View key={text} style={styles.botGuideLine}>
          <View style={styles.botGuideIcon}>
            <Feather name="check" size={12} color={tokens.color.accent} />
          </View>
          <Text style={styles.botText}>{index + 1}. {text}</Text>
        </View>
      ))}
      <Text style={styles.botCommandTitle}>Lệnh nhanh:</Text>
      {CHAT_COMMANDS.map((item) => (
        <Pressable
          key={item.command}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          onPress={() => onCommand(item.command)}
          style={({ pressed }) => [styles.botCommandLine, pressed && styles.pressed]}
        >
          <Text style={styles.botCommandText}>
            <Text style={styles.botCommandEndpoint}>{item.command}</Text>
            <Text style={styles.botCommandDescription}> - {item.description}</Text>
          </Text>
        </Pressable>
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
      <AccountInfoRow label="Tổng điểm:" value={botPoints(wallet.points ?? wallet.balance ?? data.points ?? data.balance ?? user.points ?? user.balance)} danger />
      <AccountInfoRow label="Đơn đã duyệt:" value={compact(stats.orders_approved ?? stats.approved_orders ?? 0, '0')} danger />
      <AccountInfoRow label="Người giới thiệu:" value={compact(stats.referrals_count ?? stats.referrals ?? data.referrals_count ?? 0, '0')} danger />
      <AccountInfoRow label="Điểm giới thiệu:" value={botPoints(wallet.total_referral_earned ?? stats.total_referral_earned ?? 0)} danger />
    </View>
  );
}

function OrdersMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Chưa có đơn hàng phù hợp.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Đơn hàng tích điểm</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || item.order_id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.product_name || item.name || item.order_id, 'Đơn hàng')}</Text>
          <Text style={styles.botMeta}>Mã đơn: {compact(item.order_id || item.id || item.transaction_id, '-')}</Text>
          <InfoRow label="Điểm dự kiến:" value={botPoints(item.points ?? item.reward_points ?? item.cashback_amount ?? item.amount)} danger />
          <View style={styles.botStatusRow}>
            <Badge value={item.status} />
            <Text style={styles.botMeta}>{dateTime(item.created_at)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function GiftsMessage({ payload, config, onRedeem }) {
  const apiGifts = readItems(payload?.gifts);
  const usesBasicGifts = apiGifts.length === 0;
  const gifts = usesBasicGifts ? BASIC_GIFTS : apiGifts;
  const account = payloadData(payload?.account);
  const redemptions = readItems(payload?.redemptions);
  const balance = getPointBalance(account);
  const redemptionEnabled = config?.features?.gift_redemption_enabled === true && !usesBasicGifts;

  return (
    <View>
      <Text style={styles.botTitle}>Đổi điểm nhận quà</Text>
      <InfoRow label="Tổng điểm:" value={botPoints(balance)} danger />
      <Text style={styles.botMeta}>Điểm chỉ dùng để đổi quà trong chương trình, không thể rút, chuyển nhượng hoặc quy đổi thành tiền mặt.</Text>
      {usesBasicGifts ? (
        <Text style={styles.botMeta}>Ba quà mẫu đang được hiển thị để bạn tham khảo.</Text>
      ) : !redemptionEnabled && (
        <Text style={styles.botErrorText}>Hệ thống chưa mở nhận yêu cầu đổi quà. Bạn vẫn có thể xem danh mục quà hiện có.</Text>
      )}
      {gifts.slice(0, 5).map((gift, index) => {
          const cost = getGiftPointCost(gift);
          const available = gift.status !== 'inactive' && gift.available !== false && Number(gift.stock ?? 1) > 0;
          const eligible = redemptionEnabled && !gift.placeholder && available && balance >= cost;
          return (
            <View key={gift.id || index} style={styles.botListItem}>
              <Text style={styles.botListTitle}>{getGiftTitle(gift)}</Text>
              <InfoRow label="Điểm đổi:" value={botPoints(cost)} danger />
              {!!gift.description && <Text style={styles.botMeta}>{gift.description}</Text>}
              {!gift.placeholder && (
                <PrimaryButton
                  title={balance < cost ? 'Chưa đủ điểm' : available ? 'Đổi quà' : 'Tạm hết quà'}
                  icon={gift.icon || 'gift'}
                  compact
                  disabled={!eligible || !gift.id}
                  onPress={() => onRedeem(gift)}
                />
              )}
            </View>
          );
        })}
      {!!redemptions.length && (
        <View style={styles.botListItem}>
          <Text style={styles.botTitle}>Yêu cầu gần đây</Text>
          {redemptions.slice(0, 3).map((item, index) => (
            <View key={item.id || index} style={styles.botStatusRow}>
              <Text style={styles.botMeta}>{compact(item.gift?.name || item.gift_name, 'Quà tặng')}</Text>
              <Badge value={item.status} />
            </View>
          ))}
        </View>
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
      <InfoRow label="Tổng điểm thưởng:" value={botPoints(stats.total_earned || 0)} danger />
      {!items.length && <Text style={styles.botText}>Không có nhiệm vụ đang hoạt động.</Text>}
      {items.slice(0, 6).map((item, index) => (
        <View key={item.id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.title || item.name, 'Nhiệm vụ')}</Text>
          {!!(item.description || item.guide) && (
            <Text style={styles.botMeta}>{compact(item.description || item.guide, '')}</Text>
          )}
          <InfoRow label="Tiến độ:" value={`${compact(item.progress ?? 0, '0')}/${compact(item.target_count ?? '-', '-')}`} />
          <InfoRow label="Điểm thưởng:" value={botPoints(item.reward_points ?? item.reward_amount ?? 0)} danger />
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: percent(item.percent || 0) }]} />
          </View>
          <View style={styles.botStatusRow}>
            <Badge value={item.status} label={item.status === 'claimed' ? 'Đã nhận' : undefined} />
            <Text style={styles.botMeta}>{compact(item.percent ?? 0, '0')}%</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function ReferralsMessage({ data, items }) {
  const stats = data.stats || {};
  const members = data.f1_members || data.f2_members || items;
  const referralLink = data.referral_link;
  const [copied, setCopied] = useState(false);

  const copyReferralLink = async () => {
    if (!referralLink) return;
    await Clipboard.setStringAsync(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <View>
      <Text style={styles.botTitle}>Giới thiệu</Text>
      <InfoRow label="Mã:" value={compact(data.referral_code, '-')} danger />
      {!!referralLink && (
        <View style={styles.botReferralLinkRow}>
          <Text style={styles.botReferralLinkText} numberOfLines={2}>
            {referralLink}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sao chép link giới thiệu"
            hitSlop={8}
            onPress={copyReferralLink}
            style={({ pressed }) => [styles.botReferralCopyButton, pressed && styles.pressed]}
          >
            <Feather name={copied ? 'check' : 'copy'} size={18} color={tokens.color.primary} />
          </Pressable>
        </View>
      )}
      <InfoRow label="F1:" value={compact(stats.f1_count ?? members.length ?? 0, '0')} />
      <InfoRow label="Điểm giới thiệu:" value={botPoints(stats.total_commission || 0)} danger />
    </View>
  );
}

function BalanceLogsMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Chưa có lịch sử điểm.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Lịch sử điểm</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{item.is_credit ? '+' : ''}{botPoints(item.points_change ?? item.amount_change ?? item.amount)}</Text>
          <Text style={styles.botText}>{compact(item.description || item.type, '')}</Text>
          <InfoRow label="Điểm sau giao dịch:" value={botPoints(item.points_after ?? item.amount_after ?? item.balance_after)} />
          <Text style={styles.botMeta}>{dateTime(item.created_at)}</Text>
        </View>
      ))}
    </View>
  );
}

function ActivityLogsMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Chưa có nhật ký hoạt động.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Nhật ký hoạt động</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.activity || item.action || item.description, 'Hoạt động')}</Text>
          <Text style={styles.botMeta}>IP: {compact(item.ip_address, '-')}</Text>
          <Text style={styles.botMeta}>{dateTime(item.created_at)}</Text>
        </View>
      ))}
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

function SessionsMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Không có phiên đăng nhập.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Phiên đăng nhập</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.device_name, 'Thiết bị')}</Text>
          <Text style={styles.botMeta}>IP: {compact(item.last_ip, '-')}</Text>
          <Text style={styles.botMeta}>Dùng lần cuối: {dateTime(item.last_used_at)}</Text>
          <Text style={styles.botMeta}>{item.is_current ? 'Phiên hiện tại' : 'Đang hoạt động'}</Text>
        </View>
      ))}
    </View>
  );
}

function DevicesMessage({ items }) {
  if (!items.length) return <Text style={styles.botText}>Chưa có thiết bị đăng ký.</Text>;
  return (
    <View>
      <Text style={styles.botTitle}>Thiết bị nhận thông báo</Text>
      {items.slice(0, 5).map((item, index) => (
        <View key={item.id || item.token || index} style={styles.botListItem}>
          <Text style={styles.botListTitle}>{compact(item.device_name || item.name, 'Thiết bị')}</Text>
          <Text style={styles.botMeta}>{compact(item.platform, Platform.OS)}</Text>
          <Text style={styles.botMeta}>{dateTime(item.created_at || item.updated_at)}</Text>
        </View>
      ))}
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
  const productName = data.name || data.product_name || data.title;
  const productImage = data.image || data.product_image || data.image_url || data.thumbnail;
  return (
    <View>
      <Text style={styles.botTitle}>Link tích điểm đã sẵn sàng</Text>
      {(productName || productImage) && (
        <View style={styles.cashbackProductRow}>
          {!!productImage && <Image source={{ uri: productImage }} style={styles.cashbackProductImage} />}
          <View style={styles.cashbackProductInfo}>
            <Text style={styles.cashbackProductLabel}>Sản phẩm</Text>
            <Text style={styles.cashbackProductName} numberOfLines={3}>{compact(productName, 'Sản phẩm tích điểm')}</Text>
          </View>
        </View>
      )}
      <InfoRow label="Mã giao dịch:" value={compact(data.trans_id || data.transaction_id, '-')} />
      <InfoRow label="Điểm dự kiến:" value={botPoints(data.points ?? data.reward_points ?? data.cashback_amount ?? data.amount)} danger />
      {!!affiliateUrl && (
        <PrimaryButton title="Quay lại mua hàng" icon="external-link" onPress={() => Linking.openURL(affiliateUrl)} />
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

function BotMenu({ visible, onClose, onChat, onSupport, onPrivacy, onTerms, onCommand, onLogout }) {
  const menuCommands = [
    { icon: 'user', label: 'Tài khoản', command: '/taikhoan' },
    { icon: 'package', label: 'Đơn hàng', command: '/donhang' },
    { icon: 'gift', label: 'Đổi quà', command: '/doiqua' },
    { icon: 'bell', label: 'Thông báo', command: '/thongbao' },
    { icon: 'gift', label: 'Nhiệm vụ', command: '/nhiemvu' },
    { icon: 'share-2', label: 'Giới thiệu', command: '/gioithieu' },
    { icon: 'activity', label: 'Lịch sử điểm', command: '/lichsudiem' },
    { icon: 'clock', label: 'Nhật ký', command: '/nhatky' },
    { icon: 'shield', label: 'Bảo mật', command: '/baomat' },
    { icon: 'monitor', label: 'Phiên đăng nhập', command: '/phien' },
    { icon: 'smartphone', label: 'Thiết bị', command: '/thietbi' },
    { icon: 'trash-2', label: 'Xóa tài khoản', command: '/xoataikhoan' },
  ];

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.menuOverlay}>
        <Pressable style={styles.menuScrim} onPress={onClose} />
        <View style={styles.menuPanel}>
          <SafeAreaView style={styles.menuHeaderSafe}>
            <View style={styles.menuHeader}>
              <BrandMark size={34} />
              <Text style={styles.menuTitle}>Menu</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Đóng menu" onPress={onClose} style={styles.menuCloseButton}>
                <Feather name="x" size={20} color="#fff" />
              </Pressable>
            </View>
          </SafeAreaView>
          <ScrollView contentContainerStyle={styles.menuItems} showsVerticalScrollIndicator={false}>
            <MenuItem icon="message-circle" label="Chat" onPress={onChat} />
            {menuCommands.map((item) => (
              <MenuItem
                key={item.command}
                icon={item.icon}
                label={item.label}
                onPress={() => onCommand(item.command)}
              />
            ))}
            <MenuItem icon="headphones" label="Hỗ trợ" onPress={onSupport} />
            <MenuItem icon="shield" label="Chính sách quyền riêng tư" onPress={onPrivacy} />
            <MenuItem icon="file-text" label="Điều khoản dịch vụ" onPress={onTerms} />
            <MenuItem icon="log-out" label="Đăng xuất" onPress={onLogout} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function MenuItem({ icon, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
      <Feather name={icon} size={20} color={tokens.color.primary} />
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
  const isRegister = mode === 'register';
  const isLogin = mode === 'login';
  const { width, height } = useWindowDimensions();
  const tiny = width < 360;
  const compact = width < 390;
  const short = height < 740;
  const contentWidth = Math.min(width - (tiny ? 18 : compact ? 24 : 44), 430);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [passwordConfirmationVisible, setPasswordConfirmationVisible] = useState(false);
  const formTitle = isRegister
    ? 'Tạo tài khoản tích điểm'
    : mode === 'forgot'
      ? 'Khôi phục mật khẩu'
      : mode === 'reset'
        ? 'Đặt lại mật khẩu'
        : mode === 'twoFactor'
          ? 'Xác thực bảo mật'
          : mode === 'verifyEmail'
            ? 'Xác minh email'
            : 'Điểm Thưởng Mua Hàng';
  const formSubtitle = isRegister
    ? 'Chỉ cần email để theo dõi đơn hàng, điểm thưởng và quà tặng.'
    : mode === 'forgot'
      ? 'Nhập email để nhận hướng dẫn đặt lại mật khẩu.'
      : mode === 'reset'
        ? 'Nhập token và mật khẩu mới của bạn.'
        : mode === 'twoFactor'
          ? 'Nhập mã xác thực để tiếp tục.'
          : mode === 'verifyEmail'
            ? 'Nhập mã OTP đã gửi tới email của bạn.'
            : 'Đăng nhập để theo dõi điểm, đơn hàng và đổi quà.';

  return (
    <View style={styles.authRoot}>
      <StatusBar style="dark" backgroundColor="#fff8f8" translucent={false} />
      <ImageBackground source={AUTH_BACKGROUND} style={styles.authBackground} resizeMode="cover">
        <SafeAreaView style={styles.authSafe}>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
              style={styles.authScroll}
              contentContainerStyle={[
                styles.authScrollContent,
                {
                  width: contentWidth,
                  minHeight: height,
                  paddingTop: short ? 16 : 34,
                  paddingBottom: short ? 18 : 38,
                },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={[styles.authBrand, compact && styles.authBrandCompact]}>
                <BrandMark size={compact ? 66 : 74} />
                <Text style={[styles.authTitle, compact && styles.authTitleCompact]}>{formTitle}</Text>
                <Text style={styles.authTitleAccent}>Shopee, Tiktok</Text>
                <Text style={styles.authSubtitle}>{formSubtitle}</Text>
              </View>

              <View style={[styles.authCard, tiny && styles.authCardTiny]}>
                <MessageBanner type={message.type || 'info'} message={message.text} />

                {(isLogin || isRegister || mode === 'forgot' || mode === 'reset' || mode === 'verifyEmail') && (
                  <AuthTextField
                    icon="mail"
                    label="Email"
                    value={form.email}
                    keyboardType="email-address"
                    onChangeText={(email) => setForm((prev) => ({ ...prev, email }))}
                  />
                )}

                {(isLogin || isRegister || mode === 'reset') && (
                  <AuthTextField
                    icon="lock"
                    label={mode === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu'}
                    value={form.password}
                    secureTextEntry={!passwordVisible}
                    right={
                      <PasswordVisibilityButton
                        visible={passwordVisible}
                        onPress={() => setPasswordVisible((current) => !current)}
                      />
                    }
                    onChangeText={(password) => setForm((prev) => ({ ...prev, password }))}
                  />
                )}

                {isLogin && (
                  <Text style={styles.authForgotLink} onPress={() => setMode('forgot')}>
                    Quên mật khẩu?
                  </Text>
                )}

                {(isRegister || mode === 'reset') && (
                  <AuthTextField
                    icon="lock"
                    label="Nhập lại mật khẩu"
                    value={form.passwordConfirmation}
                    secureTextEntry={!passwordConfirmationVisible}
                    right={
                      <PasswordVisibilityButton
                        visible={passwordConfirmationVisible}
                        onPress={() => setPasswordConfirmationVisible((current) => !current)}
                      />
                    }
                    onChangeText={(passwordConfirmation) =>
                      setForm((prev) => ({ ...prev, passwordConfirmation }))
                    }
                  />
                )}

                {isRegister && (
                  <>
                    <AuthTextField
                      icon="gift"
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
                    <AuthTextField
                      icon="shield"
                      label="Google Authenticator"
                      value={form.google2faCode}
                      keyboardType="number-pad"
                      onChangeText={(google2faCode) => setForm((prev) => ({ ...prev, google2faCode }))}
                    />
                    <AuthTextField
                      icon="mail"
                      label="OTP email"
                      value={form.emailOtpCode}
                      keyboardType="number-pad"
                      onChangeText={(emailOtpCode) => setForm((prev) => ({ ...prev, emailOtpCode }))}
                    />
                  </>
                )}

                {mode === 'verifyEmail' && (
                  <AuthTextField
                    icon="check-circle"
                    label="Mã OTP xác minh email"
                    value={form.otpCode}
                    keyboardType="number-pad"
                    onChangeText={(otpCode) => setForm((prev) => ({ ...prev, otpCode }))}
                  />
                )}

                {mode === 'reset' && (
                  <AuthTextField
                    icon="key"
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
              </View>

              <View style={styles.authSwitchRow}>
                {mode !== 'login' ? (
                  <Text style={styles.authSwitchText}>
                    Đã có tài khoản?{' '}
                    <Text style={styles.authSwitchLink} onPress={() => setMode('login')}>
                      Đăng nhập
                    </Text>
                  </Text>
                ) : (
                  <Text style={styles.authSwitchText}>
                    Chưa có tài khoản?{' '}
                    <Text style={styles.authSwitchLink} onPress={() => setMode('register')}>
                      Đăng ký ngay
                    </Text>
                  </Text>
                )}
              </View>

            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

function AuthTextField({ icon, label, right, ...props }) {
  return (
    <View style={styles.authField}>
      <View style={styles.authFieldLabelRow}>
        <Feather name={icon} size={22} color={tokens.color.primary} />
        <Text style={styles.authFieldLabel}>{label}</Text>
      </View>
      <View style={styles.authInputShell}>
        <TextInput
          {...props}
          placeholder={props.placeholder || label}
          placeholderTextColor="#9aa1af"
          autoCapitalize={props.autoCapitalize || 'none'}
          style={styles.authInput}
        />
        {right}
      </View>
    </View>
  );
}

function PasswordVisibilityButton({ visible, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      onPress={onPress}
      style={({ pressed }) => [styles.authPasswordToggle, pressed && styles.pressed]}
    >
      <Feather name={visible ? 'eye-off' : 'eye'} size={20} color="#8a93a3" />
    </Pressable>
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
    case 'gifts':
      return <GiftsScreen {...props} />;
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
            Bạn đã đăng nhập thành công. Hãy dán link sản phẩm Shopee hoặc TikTok Shop để tạo link mua sắm tích điểm.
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
        <InstructionLine index="4" text="Sau khi đơn được duyệt, điểm sẽ được cộng để bạn đổi quà." />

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
        <Text style={styles.chatBubbleTitle}>Điểm của bạn</Text>
        {account.loading ? (
          <Text style={styles.chatText}>Đang tải điểm...</Text>
        ) : account.error ? (
          <ErrorState message={account.error} onRetry={account.reload} />
        ) : (
          <>
            <StatRow label="Tổng điểm" value={points(wallet.points ?? wallet.balance ?? accountData.points ?? accountData.balance)} accent />
            <StatRow label="Đơn đã duyệt" value={compact(stats.orders_approved ?? stats.approved_orders ?? 0, '0')} />
            <StatRow label="Người giới thiệu" value={compact(stats.referrals_count ?? stats.referrals ?? accountData.referrals_count ?? 0, '0')} />
          </>
        )}
      </ChatBubble>

      <ChatBubble>
        <Text style={styles.chatBubbleTitle}>Cấu hình hệ thống</Text>
        <StatRow label="Chương trình" value="Tích điểm đổi quà" />
        <StatRow label="Quy đổi tiền mặt" value="Không hỗ trợ" />
      </ChatBubble>
    </View>
  );
}

function CashbackResult({ payload }) {
  const data = payloadData(payload);
  const affiliateUrl = data.affiliate_url || data.short_url || data.url;
  const productName = data.name || data.product_name || data.title;
  const productImage = data.image || data.product_image || data.image_url || data.thumbnail;

  return (
    <ChatBubble>
      <Text style={styles.chatBubbleTitle}>Link tích điểm đã sẵn sàng</Text>
      {(productName || productImage) && (
        <View style={styles.cashbackProductRow}>
          {!!productImage && <Image source={{ uri: productImage }} style={styles.cashbackProductImage} />}
          <View style={styles.cashbackProductInfo}>
            <Text style={styles.cashbackProductLabel}>Sản phẩm</Text>
            <Text style={styles.cashbackProductName} numberOfLines={3}>{compact(productName, 'Sản phẩm tích điểm')}</Text>
          </View>
        </View>
      )}
      <StatRow label="Mã giao dịch" value={compact(data.trans_id || data.transaction_id, '-')} />
      <StatRow label="Điểm dự kiến" value={points(data.points ?? data.reward_points ?? data.cashback_amount ?? data.amount)} accent />
      {!!affiliateUrl && (
        <PrimaryButton
          title="Quay lại mua hàng"
          icon="external-link"
          onPress={() => Linking.openURL(affiliateUrl)}
        />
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
  const [profile, setProfile] = useState({ name: '' });
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [busyKey, setBusyKey] = useState('');

  useEffect(() => {
    const data = payloadData(resource.data);
    if (data?.id || data?.email) {
      setProfile({
        name: data.name || data.user?.name || '',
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
        <Text style={styles.cardTitle}>Hồ sơ và điểm thưởng</Text>
        <StatRow label="Email" value={compact(data.email || data.user?.email || session.email)} />
        <StatRow label="Họ tên" value={compact(data.name || data.user?.name)} />
        <StatRow label="Tổng điểm" value={points(wallet.points ?? wallet.balance ?? data.points ?? data.balance ?? data.user?.points ?? data.user?.balance)} accent />
        <StatRow label="Đơn đã duyệt" value={compact(stats.orders_approved ?? stats.approved_orders ?? 0, '0')} />
        <StatRow label="Người giới thiệu" value={compact(stats.referrals_count ?? stats.referrals ?? data.referrals_count ?? 0, '0')} />
        <StatRow label="Điểm giới thiệu" value={points(wallet.total_referral_earned ?? stats.total_referral_earned ?? stats.total_commission ?? data.total_commission ?? 0)} />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Tên hiển thị (không bắt buộc)</Text>
        <TextField label="Tên hiển thị" value={profile.name} autoCapitalize="words" onChangeText={(name) => setProfile({ name })} />
        <PrimaryButton
          title="Lưu hồ sơ"
          icon="save"
          busy={busyKey === 'profile'}
          onPress={() =>
            run(
              'profile',
              () => api.account.updateProfile(session.token, { name: profile.name.trim() || undefined }),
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
        <Text style={styles.bodyText}>Khi tài khoản bị xóa, toàn bộ điểm chưa sử dụng sẽ bị hủy và không thể khôi phục.</Text>
        <TextField label="Mật khẩu hiện tại" value={deletePassword} secureTextEntry onChangeText={setDeletePassword} />
        <TextField label="Nhập XOA để xác nhận" value={deleteConfirm} autoCapitalize="characters" onChangeText={setDeleteConfirm} />
        <PrimaryButton
          title="Xóa tài khoản"
          icon="trash-2"
          variant="danger"
          disabled={!deletePassword || deleteConfirm !== 'XOA'}
          busy={busyKey === 'delete'}
          onPress={() =>
            run(
              'delete',
              async () => {
                await api.account.delete(session.token, {
                  confirm: deleteConfirm,
                  password: deletePassword,
                });
                await onLogout();
              },
              'Tài khoản đã được xóa vĩnh viễn.'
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
      title="Đơn hàng tích điểm"
      empty="Chưa có đơn hàng phù hợp."
      filters={
        <>
          <ChipGroup
            value={query.status}
            onChange={(status) => setQuery((prev) => ({ ...prev, status, page: 1 }))}
            options={[
              { label: 'Tất cả', value: '' },
              { label: 'Đang xử lý', value: 'pending' },
              { label: 'Thành công', value: 'approved' },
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
          <StatRow label="Điểm nhận được" value={points(item.points ?? item.reward_points ?? item.cashback_amount ?? item.amount)} accent />
          <View style={styles.rowBetween}><Badge value={item.status} /><Text style={styles.itemMeta}>{dateTime(item.created_at)}</Text></View>
        </Card>
      )}
      page={query.page}
      onPage={(page) => setQuery((prev) => ({ ...prev, page }))}
    />
  );
}

function GiftsScreen({ session, config, onUnauthorized, setGlobalMessage }) {
  const [refresh, setRefresh] = useState(0);
  const [redeemingId, setRedeemingId] = useState(null);
  const resource = useApiResource(
    useCallback(
      () => Promise.all([
        api.gifts.list(session.token, { per_page: 50 }).catch(() => ({ data: { items: [] } })),
        api.account.get(session.token),
        api.gifts.redemptions(session.token, { per_page: 20 }).catch(() => ({ data: { items: [] } })),
      ]),
      [session.token]
    ),
    [session.token, refresh],
    onUnauthorized
  );

  if (resource.loading) return <LoadingState label="Đang tải quà tặng..." />;
  if (resource.error) return <ErrorState message={resource.error} onRetry={resource.reload} />;

  const [giftsPayload, accountPayload, redemptionsPayload] = resource.data || [];
  const apiGifts = readItems(giftsPayload);
  const usesBasicGifts = apiGifts.length === 0;
  const gifts = usesBasicGifts ? BASIC_GIFTS : apiGifts;
  const account = payloadData(accountPayload);
  const redemptions = readItems(redemptionsPayload);
  const balance = getPointBalance(account);
  const redemptionEnabled = config?.features?.gift_redemption_enabled === true && !usesBasicGifts;

  const redeemGift = async (gift) => {
    if (!gift?.id || !redemptionEnabled) return;
    setRedeemingId(gift.id);
    try {
      const payload = await api.gifts.redeem(session.token, gift.id);
      setGlobalMessage({ type: 'success', text: payload?.message || 'Đã gửi yêu cầu đổi quà.' });
      setRefresh((value) => value + 1);
    } catch (error) {
      if (error?.status === 401) onUnauthorized();
      setGlobalMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <View>
      <Card tone="soft">
        <Text style={styles.cardTitle}>Điểm thưởng của bạn</Text>
        <StatRow label="Tổng điểm" value={points(balance)} accent />
        <Text style={styles.bodyText}>Điểm chỉ dùng để đổi quà trong chương trình, không thể rút, chuyển nhượng hoặc quy đổi thành tiền mặt.</Text>
      </Card>

      {usesBasicGifts ? (
        <MessageBanner type="info" message="Đang hiển thị 3 quà mẫu để bạn tham khảo." />
      ) : !redemptionEnabled && (
        <MessageBanner type="info" message="Danh mục quà đang ở chế độ xem. Hệ thống chưa mở nhận yêu cầu đổi quà." />
      )}

      <DataBlock title="Danh mục quà">
        {gifts.map((gift, index) => {
          const cost = getGiftPointCost(gift);
          const stock = Number(gift.stock ?? gift.quantity ?? 1);
          const available = gift.status !== 'inactive' && gift.available !== false && stock > 0;
          const eligible = redemptionEnabled && !gift.placeholder && available && balance >= cost;
          const imageUrl = gift.image_url || gift.image || gift.thumbnail;
          return (
            <Card key={gift.id || index}>
              <View style={styles.giftRow}>
                {imageUrl ? (
                  <Image source={{ uri: imageUrl }} style={styles.giftImage} />
                ) : (
                  <View style={styles.giftImageFallback}><Feather name={gift.icon || 'gift'} size={28} color={tokens.color.primary} /></View>
                )}
                <View style={styles.giftInfo}>
                  <Text style={styles.itemTitle}>{getGiftTitle(gift)}</Text>
                  {!!gift.description && <Text style={styles.itemMeta} numberOfLines={3}>{gift.description}</Text>}
                  <Text style={styles.giftCost}>{points(cost)}</Text>
                </View>
              </View>
              {!gift.placeholder && (
                <PrimaryButton
                  title={balance < cost ? 'Chưa đủ điểm' : available ? 'Đổi quà' : 'Tạm hết quà'}
                  icon={gift.icon || 'gift'}
                  disabled={!eligible || !gift.id}
                  busy={redeemingId === gift.id}
                  onPress={() => redeemGift(gift)}
                />
              )}
            </Card>
          );
        })}
      </DataBlock>

      <DataBlock title="Lịch sử đổi quà">
        {!redemptions.length ? <EmptyState icon="clock" message="Bạn chưa có yêu cầu đổi quà." /> : redemptions.map((item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{compact(item.gift?.name || item.gift_name, 'Quà tặng')}</Text>
            <StatRow label="Điểm đã dùng" value={points(item.points_used ?? item.points ?? item.amount ?? 0)} />
            <View style={styles.rowBetween}><Badge value={item.status} /><Text style={styles.itemMeta}>{dateTime(item.created_at)}</Text></View>
          </Card>
        ))}
      </DataBlock>
    </View>
  );
}

function NotificationsScreen({ session, onUnauthorized, setGlobalMessage }) {
  const [filter, setFilter] = useState('');
  const [type, setType] = useState('');
  const [refresh, setRefresh] = useState(0);
  const resource = useApiResource(
    useCallback(
      () => api.notifications.list(session.token, sanitizeQuery({ filter, type, per_page: 20 })),
      [session.token, filter, type]
    ),
    [session.token, filter, type, refresh],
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
      <TextField label="Loại thông báo" value={type} placeholder="order, points..." onChangeText={setType} />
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
        <StatRow label="Tổng điểm thưởng" value={points(stats.total_earned || 0)} accent />
      </Card>
      <ListShell
        resource={resource}
        title="Nhiệm vụ"
        empty="Không có nhiệm vụ đang hoạt động."
        renderItem={(item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{compact(item.title || item.name, 'Nhiệm vụ')}</Text>
            <Text style={styles.itemMeta}>Tiến độ: {compact(item.progress ?? 0, '0')}/{compact(item.target_count ?? '-', '-')} - thưởng {points(item.reward_points ?? item.reward_amount ?? 0)}</Text>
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
          { label: 'Đang xử lý', value: 'pending' },
          { label: 'Thành công', value: 'approved' },
        ]}
      />
      <Card>
        <Text style={styles.cardTitle}>Mã giới thiệu</Text>
        <StatRow label="Mã" value={compact(data.referral_code, '-')} accent />
        <Text style={styles.urlText}>{compact(data.referral_link, 'Chưa có link')}</Text>
        <StatRow label="F1" value={compact(stats.f1_count ?? 0, '0')} />
        <StatRow label="F2" value={compact(stats.f2_count ?? 0, '0')} />
        <StatRow label="Điểm giới thiệu" value={points(stats.total_commission || 0)} accent />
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
      <DataBlock title="Lịch sử điểm giới thiệu">
        {!commissions.length ? <EmptyState message="Chưa có điểm giới thiệu." /> : commissions.map((item, index) => (
          <Card key={item.id || index}>
            <Text style={styles.itemTitle}>{points(item.points ?? item.amount ?? item.commission_amount)}</Text>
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
    useCallback(() => api.pointLogs.list(session.token, sanitizeQuery({ ...query, per_page: 20 })), [session.token, query.type, query.search, query.page]),
    [session.token, query.type, query.search, query.page],
    onUnauthorized
  );

  return (
    <ListShell
      resource={resource}
      title="Lịch sử điểm"
      empty="Chưa có lịch sử điểm."
      filters={
        <>
          <TextField label="Loại giao dịch" value={query.type} placeholder="checkin, order, gift..." onChangeText={(type) => setQuery((prev) => ({ ...prev, type, page: 1 }))} />
          <TextField label="Tìm kiếm" value={query.search} onChangeText={(search) => setQuery((prev) => ({ ...prev, search, page: 1 }))} />
        </>
      }
      renderItem={(item, index) => (
        <Card key={item.id || index}>
          <Text style={styles.itemTitle}>{item.is_credit ? '+' : ''}{points(item.points_change ?? item.amount_change ?? item.amount)}</Text>
          <Text style={styles.bodyText}>{compact(item.description || item.type, '')}</Text>
          <StatRow label="Điểm sau giao dịch" value={points(item.points_after ?? item.amount_after ?? item.balance_after)} />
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
  const localPolicy = LOCAL_POLICIES[slug];
  const resource = useApiResource(
    useCallback(
      () => localPolicy ? Promise.resolve({ success: true, data: localPolicy }) : api.pages.get(slug),
      [slug, localPolicy]
    ),
    [slug, localPolicy],
    undefined
  );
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

function WebsiteViewer({ url, title, onClose }) {
  return (
    <View style={styles.policyRoot}>
      <StatusBar style="light" backgroundColor={tokens.color.primary} translucent={false} />
      <SafeAreaView style={styles.websiteTopSafeArea} />
      <View style={styles.websiteHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={onClose}
          style={({ pressed }) => [styles.websiteHeaderIcon, pressed && styles.pressed]}
        >
          <Feather name="chevron-left" size={27} color="#fff" />
        </Pressable>
        <Text style={styles.policyTitle} numberOfLines={1}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mở trên trình duyệt"
          onPress={() => Linking.openURL(url)}
          style={({ pressed }) => [styles.websiteHeaderIcon, pressed && styles.pressed]}
        >
          <Feather name="external-link" size={22} color="#fff" />
        </Pressable>
      </View>
      <WebView
        style={styles.webview}
        originWhitelist={['*']}
        source={{ uri: url }}
        startInLoadingState
        renderLoading={() => <LoadingState label="Đang tải nội dung..." />}
      />
    </View>
  );
}

function WithdrawalWebView({ accessToken, onClose, onAuthRequired }) {
  const webViewRef = React.useRef(null);
  const currentUrlRef = React.useRef(WITHDRAWAL_WEBVIEW_URL);

  const sendToken = useCallback(() => {
    if (!isAllowedWithdrawalUrl(currentUrlRef.current)) return;

    const tokenJson = JSON.stringify(accessToken);
    const originJson = JSON.stringify(WITHDRAWAL_ALLOWED_ORIGIN);
    webViewRef.current?.injectJavaScript(`
      if (
        window.location.origin === ${originJson} &&
        typeof window.setAppToken === "function"
      ) {
        window.setAppToken(${tokenJson});
      }
      true;
    `);
  }, [accessToken]);

  const handleMessage = useCallback(
    (event) => {
      const messageUrl = event.nativeEvent.url || currentUrlRef.current;
      if (!isAllowedWithdrawalUrl(messageUrl)) return;

      try {
        const message = JSON.parse(event.nativeEvent.data);
        if (message.type === 'WEBVIEW_READY') sendToken();
        if (message.type === 'AUTH_REQUIRED') onAuthRequired();
      } catch {
        // Bỏ qua message không đúng định dạng từ WebView.
      }
    },
    [onAuthRequired, sendToken]
  );

  const allowNavigation = useCallback((request) => {
    const allowed = isAllowedWithdrawalUrl(request.url);
    if (allowed) currentUrlRef.current = request.url;
    return allowed;
  }, []);

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.policyRoot}>
        <StatusBar style="light" backgroundColor={tokens.color.primary} translucent={false} />
        <SafeAreaView style={styles.websiteTopSafeArea} />
        <View style={styles.websiteHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={onClose}
            style={({ pressed }) => [styles.websiteHeaderIcon, pressed && styles.pressed]}
          >
            <Feather name="chevron-left" size={27} color="#fff" />
          </Pressable>
          <Text style={styles.policyTitle} numberOfLines={1}>Đổi điểm</Text>
          <View style={styles.websiteHeaderIcon} />
        </View>
        <WebView
          ref={webViewRef}
          style={styles.webview}
          originWhitelist={['*']}
          source={{ uri: WITHDRAWAL_WEBVIEW_URL }}
          onMessage={handleMessage}
          onShouldStartLoadWithRequest={allowNavigation}
          onNavigationStateChange={(state) => {
            if (isAllowedWithdrawalUrl(state.url)) currentUrlRef.current = state.url;
          }}
          javaScriptEnabled
          domStorageEnabled={false}
          mixedContentMode="never"
          thirdPartyCookiesEnabled={false}
          sharedCookiesEnabled={false}
          setSupportMultipleWindows={false}
          webviewDebuggingEnabled={false}
          startInLoadingState
          renderLoading={() => <LoadingState label="Đang tải trang đổi điểm..." />}
        />
      </View>
    </Modal>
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
  cashbackProductRow: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: 12,
    backgroundColor: tokens.color.subtle,
    padding: 10,
    marginBottom: 10,
  },
  cashbackProductImage: {
    width: 70,
    height: 70,
    borderRadius: 10,
    backgroundColor: tokens.color.line,
  },
  cashbackProductInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  cashbackProductLabel: {
    color: tokens.color.muted,
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 3,
  },
  cashbackProductName: {
    color: tokens.color.ink,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  giftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  giftImage: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: tokens.color.subtle,
  },
  giftImageFallback: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: tokens.color.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  giftCost: {
    color: tokens.color.primary,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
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
    paddingVertical: 2,
  },
  botCommandText: {
    fontSize: 16,
    lineHeight: 28,
    color: tokens.color.ink,
  },
  botCommandEndpoint: {
    color: tokens.color.primary,
    fontWeight: '600',
  },
  botCommandDescription: {
    color: tokens.color.ink,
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
  botStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  botLinkText: {
    color: tokens.color.primary,
    backgroundColor: tokens.color.primarySoft,
    borderRadius: 10,
    padding: 12,
    lineHeight: 20,
    marginVertical: 8,
  },
  botReferralLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: tokens.color.primarySoft,
    borderRadius: 8,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 8,
    marginTop: 4,
    marginBottom: 8,
  },
  botReferralLinkText: {
    flex: 1,
    minWidth: 0,
    color: tokens.color.primary,
    fontSize: 14,
    lineHeight: 19,
  },
  botReferralCopyButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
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
  botPasteButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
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
  accountDeleteOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
  },
  accountDeleteScrim: {
    ...StyleSheet.absoluteFillObject,
  },
  accountDeleteScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  accountDeleteCard: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    borderRadius: 18,
    backgroundColor: '#fff',
    padding: 20,
    ...tokens.shadow.card,
  },
  accountDeleteIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    backgroundColor: tokens.color.dangerSoft,
    marginBottom: 12,
  },
  accountDeleteTitle: {
    color: tokens.color.ink,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  accountDeleteDescription: {
    color: tokens.color.text,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 18,
  },
  accountDeleteError: {
    color: tokens.color.danger,
    backgroundColor: tokens.color.dangerSoft,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  accountDeleteActions: {
    gap: 10,
    marginTop: 4,
  },
  menuScrim: {
    flex: 1,
  },
  menuPanel: {
    width: '72%',
    maxWidth: 320,
    backgroundColor: '#fff',
  },
  menuHeaderSafe: {
    backgroundColor: tokens.color.primary,
  },
  menuHeader: {
    minHeight: 56,
    backgroundColor: tokens.color.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 0,
    paddingBottom: 6,
  },
  menuTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  menuCloseButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItems: {
    paddingTop: 8,
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 2,
  },
  menuItem: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 5,
  },
  menuItemText: {
    color: tokens.color.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  landingRoot: {
    flex: 1,
    backgroundColor: '#fff7f7',
  },
  landingBackground: {
    flex: 1,
  },
  landingBackgroundImage: {
    transform: [{ translateY: -18 }],
  },
  landingSafe: {
    flex: 1,
  },
  landingLogoBlock: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 42,
  },
  landingBrandTextBlock: {
    minWidth: 0,
  },
  landingBrandRed: {
    color: tokens.color.primary,
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
  },
  landingBrandDark: {
    color: tokens.color.ink,
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
  },
  landingIntroBrandRed: {
    fontSize: 20,
    lineHeight: 23,
  },
  landingIntroBrandDark: {
    fontSize: 20,
    lineHeight: 23,
  },
  landingScroll: {
    flex: 1,
  },
  landingContent: {
    alignSelf: 'center',
    justifyContent: 'center',
  },
  landingHeroCopy: {
    alignItems: 'flex-start',
    marginBottom: 24,
    marginLeft: 4,
  },
  landingTitle: {
    color: tokens.color.ink,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    textAlign: 'left',
  },
  landingTitleRed: {
    color: tokens.color.primary,
  },
  landingSubtitle: {
    marginTop: 12,
    color: '#737b88',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    textAlign: 'left',
  },
  landingAuthCard: {
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,214,218,0.78)',
    padding: 16,
    ...tokens.shadow.card,
  },
  landingAuthTitle: {
    color: tokens.color.ink,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '800',
  },
  landingAuthText: {
    marginTop: 6,
    color: '#667085',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  landingAuthActions: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
  },
  landingAuthActionsCompact: {
    flexDirection: 'column',
  },
  landingPrimaryCta: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: tokens.color.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  landingPrimaryCtaText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
  },
  landingSecondaryCta: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ffd2d9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  landingSecondaryCtaText: {
    color: tokens.color.primary,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
  },
  landingBenefits: {
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255,214,218,0.72)',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 10,
    ...tokens.shadow.soft,
  },
  landingBenefitsCompact: {
    paddingVertical: 10,
    paddingHorizontal: 9,
    gap: 7,
  },
  landingBenefit: {
    flex: 1,
    minWidth: 106,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  landingBenefitCompact: {
    minWidth: '100%',
    paddingHorizontal: 2,
  },
  landingBenefitIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff1f2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  landingBenefitIconCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  landingBenefitCopy: {
    flex: 1,
    minWidth: 0,
  },
  landingBenefitTitle: {
    color: tokens.color.ink,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  landingBenefitTitleCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  landingBenefitText: {
    marginTop: 2,
    color: '#6f7784',
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  },
  landingBenefitTextCompact: {
    fontSize: 11,
    lineHeight: 15,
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
    backgroundColor: '#fff8f8',
  },
  authBackground: {
    flex: 1,
  },
  authSafe: {
    flex: 1,
  },
  authScroll: {
    flex: 1,
  },
  authScrollContent: {
    flexGrow: 1,
    alignSelf: 'center',
    justifyContent: 'center',
  },
  authCard: {
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(230,232,239,0.88)',
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 20,
    marginBottom: 0,
    shadowColor: '#111827',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 5,
  },
  authCardTiny: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 16,
  },
  authBrand: {
    alignItems: 'center',
    marginBottom: 34,
  },
  authBrandCompact: {
    marginBottom: 24,
  },
  authTitle: {
    color: tokens.color.ink,
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 20,
  },
  authTitleCompact: {
    fontSize: 25,
    lineHeight: 31,
  },
  authTitleAccent: {
    color: tokens.color.primary,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    textAlign: 'center',
  },
  authSubtitle: {
    maxWidth: 300,
    color: '#737b88',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 16,
  },
  authHint: {
    color: tokens.color.muted,
    lineHeight: 20,
    marginBottom: tokens.space.md,
  },
  authField: {
    marginBottom: 14,
  },
  authFieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 9,
  },
  authFieldLabel: {
    color: tokens.color.ink,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  authInputShell: {
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dfe3eb',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  authInput: {
    flex: 1,
    minHeight: 48,
    color: tokens.color.ink,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 0,
    paddingRight: 8,
  },
  authPasswordToggle: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  authForgotLink: {
    alignSelf: 'flex-end',
    color: tokens.color.muted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    marginTop: -4,
    marginBottom: 18,
  },
  authSwitchRow: {
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 18,
  },
  authSwitchText: {
    color: tokens.color.muted,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  authSwitchLink: {
    color: tokens.color.primary,
    fontWeight: '600',
  },
  termsBox: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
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
  websiteTopSafeArea: {
    flex: 0,
    backgroundColor: tokens.color.primary,
  },
  websiteHeader: {
    minHeight: 58,
    backgroundColor: tokens.color.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    paddingHorizontal: tokens.space.sm,
  },
  websiteHeaderIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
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
