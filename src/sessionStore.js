import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'hoantienmuahang.session.v1';

function canUseLocalStorage() {
  return Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage;
}

export async function saveSession(session) {
  const value = JSON.stringify(session);
  const available = await SecureStore.isAvailableAsync().catch(() => false);
  if (available) {
    await SecureStore.setItemAsync(SESSION_KEY, value);
    return;
  }
  if (canUseLocalStorage()) {
    window.localStorage.setItem(SESSION_KEY, value);
  }
}

export async function loadSession() {
  const available = await SecureStore.isAvailableAsync().catch(() => false);
  let raw = null;
  if (available) {
    raw = await SecureStore.getItemAsync(SESSION_KEY);
  } else if (canUseLocalStorage()) {
    raw = window.localStorage.getItem(SESSION_KEY);
  }

  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearSession() {
  const available = await SecureStore.isAvailableAsync().catch(() => false);
  if (available) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
  if (canUseLocalStorage()) {
    window.localStorage.removeItem(SESSION_KEY);
  }
}

