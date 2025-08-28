import React from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Bell, CheckCheck, RefreshCw, Briefcase, AlertTriangle, Clock } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Notification } from './NotificationBell';

interface NotificationListProps {
  notifications: Notification[];
  loading: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onRefresh: () => void;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'job_created':
    case 'job_claimed':
    case 'job_started':
    case 'job_completed':
    case 'job_opportunity':
      return <Briefcase className="h-4 w-4" />;
    case 'job_overdue':
      return <AlertTriangle className="h-4 w-4 text-destructive" />;
    case 'job_assigned':
      return <Clock className="h-4 w-4 text-blue-500" />;
    default:
      return <Bell className="h-4 w-4" />;
  }
};

const getNotificationColor = (type: string) => {
  switch (type) {
    case 'job_overdue':
      return 'border-l-destructive';
    case 'job_opportunity':
      return 'border-l-green-500';
    case 'job_assigned':
      return 'border-l-blue-500';
    default:
      return 'border-l-primary';
  }
};

export const NotificationList: React.FC<NotificationListProps> = ({
  notifications,
  loading,
  onMarkAsRead,
  onMarkAllAsRead,
  onRefresh,
}) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between p-4 pb-2">
        <h3 className="font-semibold text-lg">Notifications</h3>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            className="h-8 w-8 p-0"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          {notifications.some(n => !n.read) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onMarkAllAsRead}
              className="h-8 px-2"
            >
              <CheckCheck className="h-4 w-4 mr-1" />
              Mark all read
            </Button>
          )}
        </div>
      </div>

      <Separator />

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
          <Bell className="h-8 w-8 mb-2" />
          <p className="text-sm">No notifications yet</p>
        </div>
      ) : (
        <ScrollArea className="h-80">
          <div className="space-y-1 p-2">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={cn(
                  "flex items-start gap-3 p-3 rounded-lg border-l-4 cursor-pointer transition-colors",
                  "hover:bg-muted/50",
                  !notification.read ? "bg-muted/30" : "bg-background",
                  getNotificationColor(notification.type)
                )}
                onClick={() => !notification.read && onMarkAsRead(notification.id)}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {getNotificationIcon(notification.type)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={cn(
                      "text-sm font-medium truncate",
                      !notification.read && "font-semibold"
                    )}>
                      {notification.title}
                    </h4>
                    {!notification.read && (
                      <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                    )}
                  </div>
                  
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {notification.message}
                  </p>
                  
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                    </span>
                    
                  </div>
                  
                  {notification.data?.property_address && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      📍 {notification.data.property_address}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
};