import React, { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NotificationList } from './NotificationList';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useNotificationPermission } from "@/hooks/useNotificationPermission";
import { useBadgeManager } from "@/hooks/useBadgeManager";
import { useBrowserBadge } from "@/hooks/useBrowserBadge";
import { useWebPush } from "@/hooks/useWebPush";
import { WebPushSettings } from "./WebPushSettings";

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: any;
  read: boolean;
  reference_id?: string;
  reference_type?: string;
  created_at: string;
  unread_count: number;
}

export const NotificationBell = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { permission, requestPermission, showNotification, canShowNotifications } = useNotificationPermission();
  const { setBadge } = useBadgeManager();
  const { setBrowserBadge } = useBrowserBadge();
  const { isSupported: isPushSupported } = useWebPush();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Play notification sound
  const playNotificationSound = () => {
    try {
      const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmkfCEON0fPGfCkGII/A79yOPwoUXLLn6qxdFgpDkt23xHgqCyVWp+zwoHUfBjVtp+Jym2EgBSNzy+9OqV9XTOTpRa7Y2dfsOwog2z4e3NzcP6ql2/Hju/Kv3dvd9MPCuNr00rnEuOLZ1fTkp+fTJGXPCjVtyZXZDKsb');
      audio.volume = 0.3;
      audio.play().catch(() => {
        // Silently fail if audio can't play
      });
    } catch (error) {
      // Silently fail if audio creation fails
    }
  };

  // Fetch notifications
  const fetchNotifications = async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_user_notifications', {
        p_user_id: user.id,
        p_limit: 50
      });

      if (error) {
        console.error('Error fetching notifications:', error);
        toast({
          title: "Error",
          description: "Failed to load notifications",
          variant: "destructive",
        });
        return;
      }

      if (data && data.length > 0) {
        setNotifications(data);
        const count = data[0]?.unread_count || 0;
        setUnreadCount(count);
        setBadge(count);
        setBrowserBadge(count);
      } else {
        setNotifications([]);
        setUnreadCount(0);
        setBadge(0);
        setBrowserBadge(0);
      }
    } catch (error) {
      console.error('Error in fetchNotifications:', error);
    } finally {
      setLoading(false);
    }
  };

  // Mark notification as read
  const markAsRead = async (notificationId: string) => {
    if (!user?.id) return;

    try {
      const { error } = await supabase.rpc('mark_notification_read', {
        p_notification_id: notificationId,
        p_user_id: user.id
      });

      if (!error) {
        setNotifications(prev => 
          prev.map(notif => 
            notif.id === notificationId 
              ? { ...notif, read: true }
              : notif
          )
        );
        const newCount = Math.max(0, unreadCount - 1);
        setUnreadCount(newCount);
        setBadge(newCount);
        setBrowserBadge(newCount);
      }
      } catch (error) {
        // Silently handle read status update errors
      }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    if (!user?.id) return;

    try {
      const { error } = await supabase.rpc('mark_all_notifications_read', {
        p_user_id: user.id
      });

      if (!error) {
        setNotifications(prev => 
          prev.map(notif => ({ ...notif, read: true }))
        );
        setUnreadCount(0);
        setBadge(0);
        setBrowserBadge(0);
      }
      } catch (error) {
        // Silently handle read status update errors
      }
  };

  // Request notification permission on first load
  useEffect(() => {
    if (permission === 'default') {
      requestPermission();
    }
  }, [permission, requestPermission]);

  // Set up real-time subscription for new notifications
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const newNotification = payload.new;
          
          // Play notification sound
          playNotificationSound();
          
          // Show browser notification if permitted (capture current state)
          if (canShowNotifications) {
            showNotification(newNotification.title, {
              body: newNotification.message,
              tag: newNotification.id,
              requireInteraction: true,
            });
          }
          
          // Show toast notification
          toast({
            title: newNotification.title,
            description: newNotification.message,
          });
          
          // Refresh notifications
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]); // Only re-subscribe when user changes

  // Initial fetch
  useEffect(() => {
    fetchNotifications();
  }, [user?.id]);

  // Refresh notifications when popover opens
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      fetchNotifications();
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="max-h-96 overflow-hidden">
          <NotificationList
            notifications={notifications}
            loading={loading}
            onMarkAsRead={markAsRead}
            onMarkAllAsRead={markAllAsRead}
            onRefresh={fetchNotifications}
          />
          {isPushSupported && (
            <div className="border-t p-3">
              <WebPushSettings />
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};