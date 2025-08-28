import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNotificationPermission } from './useNotificationPermission';
import { toast } from 'sonner';

// VAPID public key - fetch from environment
const getVapidPublicKey = async (): Promise<string> => {
  try {
    const { data, error } = await supabase.functions.invoke('get-vapid-key');
    if (error) throw error;
    return data.publicKey;
  } catch (error) {
    console.error('Error fetching VAPID key:', error);
    // Fallback key for development/testing
    return 'BK8eBbPJcfn-XwrZ7qQnkIhIV_T1UXVl9_lPLsrDSXVk5Nf6E-J5gPsI_hV-J8sQo9VYz0XdV2cD6sKPTQwu3xA';
  }
};

interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export const useWebPush = () => {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [loading, setLoading] = useState(false);
  const { permission, requestPermission, canShowNotifications } = useNotificationPermission();

  // Check if Web Push is supported
  useEffect(() => {
    const checkSupport = () => {
      const supported = 
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window;
      
      setIsSupported(supported);
    };

    checkSupport();
  }, []);

  // Check existing subscription on mount
  useEffect(() => {
    if (!isSupported) return;

    const checkExistingSubscription = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const existingSubscription = await registration.pushManager.getSubscription();
        
        if (existingSubscription) {
          const subscriptionData = {
            endpoint: existingSubscription.endpoint,
            keys: {
              p256dh: arrayBufferToBase64(existingSubscription.getKey('p256dh')),
              auth: arrayBufferToBase64(existingSubscription.getKey('auth'))
            }
          };
          setSubscription(subscriptionData);
          setIsSubscribed(true);
        }
      } catch (error) {
        console.error('Error checking existing subscription:', error);
      }
    };

    checkExistingSubscription();
  }, [isSupported]);

  // Helper function to convert ArrayBuffer to base64
  const arrayBufferToBase64 = (buffer: ArrayBuffer | null): string => {
    if (!buffer) return '';
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  // Helper function to convert base64 to Uint8Array
  const base64ToUint8Array = (base64String: string): Uint8Array => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  // Subscribe to push notifications
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      toast.error('Push notifications are not supported in this browser');
      return false;
    }

    if (!canShowNotifications) {
      const permissionResult = await requestPermission();
      if (permissionResult !== 'granted') {
        toast.error('Notification permission is required for push notifications');
        return false;
      }
    }

    setLoading(true);

    try {
      // Register service worker if not already registered
      const registration = await navigator.serviceWorker.ready;

      // Get VAPID public key
      const vapidPublicKey = await getVapidPublicKey();

      // Subscribe to push notifications
      const pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64ToUint8Array(vapidPublicKey)
      });

      const subscriptionData = {
        endpoint: pushSubscription.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(pushSubscription.getKey('p256dh')),
          auth: arrayBufferToBase64(pushSubscription.getKey('auth'))
        }
      };

      // Store subscription in Supabase
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const { error } = await supabase
        .from('push_subscriptions')
        .upsert({
          user_id: user.id,
          endpoint: subscriptionData.endpoint,
          p256dh_key: subscriptionData.keys.p256dh,
          auth_key: subscriptionData.keys.auth
        }, {
          onConflict: 'user_id,endpoint'
        });

      if (error) throw error;

      setSubscription(subscriptionData);
      setIsSubscribed(true);
      toast.success('Push notifications enabled successfully!');
      return true;

    } catch (error) {
      console.error('Error subscribing to push notifications:', error);
      toast.error('Failed to enable push notifications');
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported, canShowNotifications, requestPermission]);

  // Unsubscribe from push notifications
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported || !isSubscribed) return false;

    setLoading(true);

    try {
      const registration = await navigator.serviceWorker.ready;
      const pushSubscription = await registration.pushManager.getSubscription();

      if (pushSubscription) {
        await pushSubscription.unsubscribe();
      }

      // Remove subscription from Supabase
      const { data: { user } } = await supabase.auth.getUser();
      if (user && subscription) {
        const { error } = await supabase
          .from('push_subscriptions')
          .delete()
          .eq('user_id', user.id)
          .eq('endpoint', subscription.endpoint);

        if (error) throw error;
      }

      setSubscription(null);
      setIsSubscribed(false);
      toast.success('Push notifications disabled');
      return true;

    } catch (error) {
      console.error('Error unsubscribing from push notifications:', error);
      toast.error('Failed to disable push notifications');
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported, isSubscribed, subscription]);

  // Test push notification
  const testPushNotification = useCallback(async () => {
    if (!isSubscribed || !subscription) {
      toast.error('Not subscribed to push notifications');
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      console.log('Sending test push notification for user:', user.id);
      
      const { data, error } = await supabase.functions.invoke('send-push-notification', {
        body: {
          title: 'Test Notification',
          body: 'This is a test push notification from Estate Sign Manager',
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          data: {
            url: '/',
            type: 'test',
            timestamp: Date.now()
          },
          userIds: [user.id]
        }
      });

      console.log('Push notification response:', { data, error });

      if (error) {
        console.error('Error sending test notification:', error);
        toast.error(`Failed to send test notification: ${error.message || 'Unknown error'}`);
      } else {
        console.log('Test notification sent successfully:', data);
        toast.success(`Test notification sent successfully! Sent: ${data?.sent || 0}, Failed: ${data?.failed || 0}`);
      }
    } catch (error) {
      console.error('Error sending test notification:', error);
      toast.error('Failed to send test notification. Check console for details.');
    } finally {
      setLoading(false);
    }
  }, [isSubscribed, subscription]);

  return {
    isSupported,
    isSubscribed,
    subscription,
    loading,
    subscribe,
    unsubscribe,
    testPushNotification,
    canSubscribe: isSupported && permission !== 'denied'
  };
};