import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Bell, BellOff, Smartphone, TestTube } from 'lucide-react';
import { useWebPush } from '@/hooks/useWebPush';

export const WebPushSettings = () => {
  const {
    isSupported,
    isSubscribed,
    loading,
    subscribe,
    unsubscribe,
    testPushNotification,
    canSubscribe
  } = useWebPush();

  if (!isSupported) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellOff className="h-5 w-5" />
            Push Notifications
          </CardTitle>
          <CardDescription>
            Push notifications are not supported in your browser.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5" />
          Push Notifications
          {isSubscribed && <Badge variant="secondary">Active</Badge>}
        </CardTitle>
        <CardDescription>
          Receive notifications even when the app is closed or in the background.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="push-notifications">Enable Push Notifications</Label>
            <p className="text-sm text-muted-foreground">
              Get notified about new jobs, updates, and important events.
            </p>
          </div>
          <Switch
            id="push-notifications"
            checked={isSubscribed}
            onCheckedChange={async (checked) => {
              if (checked) {
                await subscribe();
              } else {
                await unsubscribe();
              }
            }}
            disabled={loading || !canSubscribe}
          />
        </div>

        {isSubscribed && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={testPushNotification}
              disabled={loading}
              className="flex items-center gap-2"
            >
              <TestTube className="h-4 w-4" />
              Test Notification
            </Button>
          </div>
        )}

        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Push notifications work even when the app is closed</p>
          <p>• You can disable them anytime in your browser settings</p>
          <p>• Notifications include job updates, system alerts, and reminders</p>
        </div>
      </CardContent>
    </Card>
  );
};