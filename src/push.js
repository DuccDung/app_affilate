import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { api } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function getExpoPushToken() {
  if (Platform.OS === 'web') {
    throw new Error('Push notification chưa hỗ trợ trên web.');
  }

  if (!Device.isDevice) {
    throw new Error('Cần thiết bị thật để lấy push token.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('diem-thuong', {
      name: 'Điểm Thưởng Mua Hàng',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#ed1530',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    throw new Error('Người dùng chưa cấp quyền thông báo.');
  }

  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) {
    throw new Error('Không tìm thấy EAS projectId để lấy push token.');
  }

  const result = await Notifications.getExpoPushTokenAsync({ projectId });
  return result.data;
}

export async function registerPushDevice(sessionToken) {
  const pushToken = await getExpoPushToken();
  const deviceName =
    Device.deviceName ||
    [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') ||
    `Expo ${Platform.OS}`;

  await api.devices.register(sessionToken, {
    token: pushToken,
    platform: Platform.OS,
    device_name: deviceName,
  });

  return pushToken;
}

export async function unregisterPushDevice(sessionToken, pushToken) {
  if (!pushToken) return;
  await api.devices.unregister(sessionToken, { token: pushToken });
}
