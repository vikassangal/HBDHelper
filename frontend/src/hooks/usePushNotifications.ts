import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { notificationApi } from '../api/endpoints';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export function usePushNotifications(enabled: boolean) {
  const [token, setToken] = useState<string | null>(null);
  const registered = useRef(false);

  useEffect(() => {
    if (!enabled || registered.current) return;
    if (Platform.OS === 'web') return;
    registered.current = true;

    (async () => {
      try {
        if (!Device.isDevice) return;

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Default',
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        }

        const { status: existing } = await Notifications.getPermissionsAsync();
        let final = existing;
        if (existing !== 'granted') {
          const req = await Notifications.requestPermissionsAsync();
          final = req.status;
        }
        if (final !== 'granted') return;

        const projectId = Constants.expoConfig?.extra?.eas?.projectId
          || (Constants as any).easConfig?.projectId;
        const tokenData = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
        const t = tokenData.data;
        setToken(t);
        try {
          await notificationApi.registerPushToken(t, Platform.OS, Device.deviceName || undefined);
        } catch {}
      } catch (e) {
        // permission denied or running in Expo Go without project id - silent
      }
    })();
  }, [enabled]);

  return { token };
}

export async function scheduleLocalReminder(title: string, body: string, dateISO: string) {
  if (Platform.OS === 'web') return null;
  try {
    const trigger = new Date(dateISO);
    if (isNaN(trigger.getTime()) || trigger.getTime() <= Date.now()) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger } as any,
    });
  } catch { return null; }
}
