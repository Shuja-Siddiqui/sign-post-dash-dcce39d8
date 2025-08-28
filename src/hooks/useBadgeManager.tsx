import { useEffect, useRef } from 'react';

export const useBadgeManager = () => {
  const isSupported = useRef(false);

  useEffect(() => {
    // Check if Web Badging API is supported
    isSupported.current = 'setAppBadge' in navigator && 'clearAppBadge' in navigator;
  }, []);

  const setBadge = (count: number) => {
    if (!isSupported.current) {
      console.log('Web Badge API not supported');
      return;
    }
    
    try {
      if (count > 0) {
        (navigator as any).setAppBadge(count);
        console.log('Badge set to:', count);
      } else {
        (navigator as any).clearAppBadge();
        console.log('Badge cleared');
      }
    } catch (error) {
      console.error('Error setting app badge:', error);
    }
  };

  const clearBadge = () => {
    if (!isSupported.current) {
      console.log('Web Badge API not supported');
      return;
    }
    
    try {
      (navigator as any).clearAppBadge();
      console.log('Badge cleared');
    } catch (error) {
      console.error('Error clearing app badge:', error);
    }
  };

  return {
    setBadge,
    clearBadge,
    isSupported: isSupported.current
  };
};