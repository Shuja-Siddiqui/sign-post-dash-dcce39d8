import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export const TestNotificationButton = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const createTestNotification = async () => {
    if (!user?.id) {
      toast({
        title: "Error",
        description: "User not logged in",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Create database notification
      const { data, error } = await supabase.rpc('create_notification', {
        p_user_id: user.id,
        p_type: 'test',
        p_title: 'Test Notification',
        p_message: 'This is a test notification to verify the system is working',
        p_data: { test: true }
      });

      if (error) {
        console.error('Error creating notification:', error);
        toast({
          title: "Error",
          description: "Failed to create test notification",
          variant: "destructive",
        });
        return;
      }

      // Send push notification with enhanced data
      const { data: pushData, error: pushError } = await supabase.functions.invoke('send-push-notification', {
        body: {
          title: 'Test Notification 🔔',
          body: 'This is a test push notification from Estate Sign Manager. Click to open the app!',
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          tag: 'test-notification',
          requireInteraction: true,
          data: {
            type: 'test',
            notificationId: data,
            timestamp: Date.now(),
            url: '/',
            badgeCount: 1
          },
          actions: [
            {
              action: 'open',
              title: 'Open App'
            },
            {
              action: 'close', 
              title: 'Dismiss'
            }
          ],
          userIds: [user.id]
        }
      });

      if (pushError) {
        console.error('Error sending push notification:', pushError);
        console.error('Push error details:', pushError);
        toast({
          title: "Push Failed",
          description: `Database notification created, but push failed: ${pushError.message || 'Unknown error'}`,
          variant: "destructive",
        });
      } else {
        console.log('Push notification sent successfully:', pushData);
        toast({
          title: "Success! 🎉",
          description: `Test notification sent! Database + Push: ${pushData?.sent || 0} sent, ${pushData?.failed || 0} failed, ${pushData?.total || 0} total`,
        });
      }
    } catch (error) {
      console.error('Error creating test notification:', error);
      toast({
        title: "Error",
        description: "Failed to create test notification",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button 
      onClick={createTestNotification} 
      variant="outline" 
      size="sm"
      disabled={isLoading}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Sending...
        </>
      ) : (
        'Test All Notifications'
      )}
    </Button>
  );
};