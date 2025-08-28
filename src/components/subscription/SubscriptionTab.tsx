import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Calendar, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface Subscription {
  id: string;
  agent_id: string;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  price_id: string | null;
  status: string | null;
  current_period_end: string | null;
  created_at: string;
}

interface SubscriptionTabProps {
  userId: string;
  currentTier: string;
}

const SubscriptionTab = ({ userId, currentTier }: SubscriptionTabProps) => {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchSubscriptions();
  }, [userId]);

  const fetchSubscriptions = async () => {
    try {
      const { data, error } = await supabase
        .from('subscription_records')
        .select('*')
        .eq('agent_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSubscriptions(data || []);
    } catch (error) {
      console.error('Error fetching subscriptions:', error);
    }
  };

  const handleSubscribe = async () => {
    setLoading(true);
    try {
      // Create new subscription record
      const subscriptionEnd = new Date();
      subscriptionEnd.setMonth(subscriptionEnd.getMonth() + 1);

      const { error: subscriptionError } = await supabase
        .from('subscription_records')
        .insert({
          agent_id: userId,
          status: 'active',
          current_period_end: subscriptionEnd.toISOString()
        });

      if (subscriptionError) throw subscriptionError;

      // Update profile tier to premium
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ tier: 'premium' })
        .eq('user_id', userId);

      if (profileError) throw profileError;

      // Create notification
      await supabase.functions.invoke('create-notification', {
        body: {
          user_id: userId,
          type: 'subscription_activated',
          title: 'Premium Subscription Activated',
          message: 'Welcome to premium! Your subscription is now active and will renew monthly.',
          data: { current_period_end: subscriptionEnd.toISOString() }
        }
      });

      toast({
        title: "Subscription Activated!",
        description: "You are now a premium agent. Enjoy your enhanced features!",
      });

      fetchSubscriptions();
    } catch (error) {
      console.error('Error creating subscription:', error);
      toast({
        title: "Subscription Failed",
        description: "There was an error processing your subscription. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const isPremium = currentTier === 'premium';
  const activeSubscription = subscriptions.find(sub => sub.status === 'active');

  return (
    <div className="space-y-6">
      {/* Current Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crown className={isPremium ? "text-yellow-500" : "text-gray-400"} size={20} />
            Current Plan: {isPremium ? 'Premium' : 'Basic'}
          </CardTitle>
          <CardDescription>
            {isPremium 
              ? "You have access to all premium features"
              : "Upgrade to premium for enhanced features and priority support"
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isPremium && activeSubscription && activeSubscription.current_period_end && (
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Calendar size={16} />
                <span>Expires: {format(new Date(activeSubscription.current_period_end), 'MMM dd, yyyy')}</span>
              </div>
              <Badge variant="default" className="bg-green-100 text-green-800">Active</Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subscription Action */}
      {!isPremium && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign size={20} />
              Premium Subscription
            </CardTitle>
            <CardDescription>
              Get premium access for just $5/month
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="text-2xl font-bold">$5.00 <span className="text-base font-normal text-muted-foreground">/month</span></div>
              <Button 
                onClick={handleSubscribe} 
                disabled={loading}
                className="w-full"
              >
                {loading ? "Processing..." : "Subscribe to Premium"}
              </Button>
              <p className="text-xs text-muted-foreground">
                Manual payment processing. You will be contacted for payment details.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Subscription History */}
      <Card>
        <CardHeader>
          <CardTitle>Subscription History</CardTitle>
          <CardDescription>
            View your past and current subscriptions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">No subscription history</p>
          ) : (
            <div className="space-y-3">
              {subscriptions.map((subscription) => (
                <div key={subscription.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">$5.00</span>
                      <Badge 
                        variant={subscription.status === 'active' ? 'default' : 'secondary'}
                        className={subscription.status === 'active' ? 'bg-green-100 text-green-800' : ''}
                      >
                        {subscription.status || 'Unknown'}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {subscription.current_period_end 
                        ? `Started: ${format(new Date(subscription.created_at), 'MMM dd, yyyy')} - Expires: ${format(new Date(subscription.current_period_end), 'MMM dd, yyyy')}`
                        : `Started: ${format(new Date(subscription.created_at), 'MMM dd, yyyy')}`
                      }
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Subscribed: {format(new Date(subscription.created_at), 'MMM dd, yyyy')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default SubscriptionTab;