import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Crown, Calendar, DollarSign, AlertTriangle, CreditCard } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import CardsPaymentMethods from './CardsPaymentMethods';

interface Subscription {
  id: string;
  status: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  plan: {
    name: string;
    amount: number;
    currency: string;
    interval: string;
  };
}

interface SubscriptionManagementProps {
  userId: string;
  userRole: string;
}

const SubscriptionManagement = ({ userId, userRole }: SubscriptionManagementProps) => {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showSubscriptionForm, setShowSubscriptionForm] = useState(false);
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchSubscription = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-subscription-status', {
        body: { userId }
      });

      if (error) throw error;
      setSubscription(data.subscription);
    } catch (error) {
      console.error('Error fetching subscription:', error);
      toast({
        title: "Error",
        description: "Failed to load subscription status",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const subscribeToProPlan = async () => {
    if (!selectedCard) {
      toast({
        title: "Error",
        description: "Please select a payment method",
        variant: "destructive"
      });
      return;
    }

    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-subscription', {
        body: { 
          userId,
          paymentMethodId: selectedCard
        }
      });

      if (error) throw error;

      await fetchSubscription();
      setShowSubscriptionForm(false);
      toast({
        title: "Success",
        description: "Subscription created successfully!"
      });
    } catch (error) {
      console.error('Error creating subscription:', error);
      toast({
        title: "Error",
        description: "Failed to create subscription",
        variant: "destructive"
      });
    } finally {
      setActionLoading(false);
    }
  };

  const cancelSubscription = async () => {
    setActionLoading(true);
    try {
      const { error } = await supabase.functions.invoke('cancel-subscription', {
        body: { subscriptionId: subscription?.id }
      });

      if (error) throw error;

      await fetchSubscription(); // Refresh subscription status
      toast({
        title: "Success",
        description: "Subscription will be canceled at the end of the current period"
      });
    } catch (error) {
      console.error('Error canceling subscription:', error);
      toast({
        title: "Error",
        description: "Failed to cancel subscription",
        variant: "destructive"
      });
    } finally {
      setActionLoading(false);
    }
  };

  const renewSubscription = async () => {
    setActionLoading(true);
    try {
      const { error } = await supabase.functions.invoke('renew-subscription', {
        body: { subscriptionId: subscription?.id }
      });

      if (error) throw error;

      await fetchSubscription(); // Refresh subscription status
      toast({
        title: "Success",
        description: "Subscription renewed successfully"
      });
    } catch (error) {
      console.error('Error renewing subscription:', error);
      toast({
        title: "Error",
        description: "Failed to renew subscription",
        variant: "destructive"
      });
    } finally {
      setActionLoading(false);
    }
  };

  const manageBilling = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('create-customer-portal', {
        body: { userId }
      });

      if (error) throw error;

      // Redirect to Stripe customer portal
      if (data.portalUrl) {
        window.open(data.portalUrl, '_blank');
      }
    } catch (error) {
      console.error('Error opening customer portal:', error);
      toast({
        title: "Error",
        description: "Failed to open billing portal",
        variant: "destructive"
      });
    }
  };

  useEffect(() => {
    if (userRole === 'agent') {
      fetchSubscription();
    } else {
      setLoading(false);
    }
  }, [userId, userRole]);

  if (userRole !== 'agent') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-8">
          <Crown className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Subscriptions are only available for Agent accounts</p>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return <div className="text-center py-6">Loading subscription status...</div>;
  }

  // Show subscription form when user wants to subscribe
  if (showSubscriptionForm) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-medium">Subscribe to Pro Agent Plan</h3>
          <Button variant="outline" onClick={() => setShowSubscriptionForm(false)}>
            Back
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Crown className="w-5 h-5 text-primary" />
              <span>Pro Agent Plan - $19.99/month</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <ul className="space-y-1 text-sm">
                <li>• Priority job placement</li>
                <li>• Advanced analytics</li>
                <li>• Premium installer network</li>
                <li>• Priority customer support</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <div>
          <h4 className="text-md font-medium mb-4">Select Payment Method</h4>
          <CardsPaymentMethods 
            userId={userId}
            onCardSelect={setSelectedCard}
            selectedCard={selectedCard}
            showSelection={true}
          />
        </div>

        <div className="flex items-center space-x-4 p-4 bg-muted rounded-lg">
          <CreditCard className="w-5 h-5 text-muted-foreground" />
          <div className="flex-1">
            <p className="text-sm font-medium">
              {selectedCard ? 'Payment method selected' : 'Please select a payment method'}
            </p>
            <p className="text-xs text-muted-foreground">
              Your subscription will be charged monthly
            </p>
          </div>
          <Button 
            onClick={subscribeToProPlan} 
            disabled={!selectedCard || actionLoading}
          >
            {actionLoading ? 'Processing...' : 'Subscribe Now'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Subscription Management</h3>
        {subscription && (
          <Button variant="outline" onClick={manageBilling}>
            Manage Billing
          </Button>
        )}
      </div>

      {subscription ? (
        <Card className={subscription.status === 'active' ? 'ring-2 ring-primary' : ''}>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Crown className="w-5 h-5 text-primary" />
              <span>Pro Agent Plan</span>
              <Badge variant={subscription.status === 'active' ? 'default' : 'destructive'}>
                {subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1)}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">
                  ${subscription.plan.amount / 100} / {subscription.plan.interval}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">
                  Renews {new Date(subscription.current_period_end).toLocaleDateString()}
                </span>
              </div>
            </div>

            {subscription.cancel_at_period_end && (
              <div className="flex items-center space-x-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-yellow-600" />
                <span className="text-sm text-yellow-800">
                  Subscription will cancel at the end of the current period
                </span>
              </div>
            )}

            <div className="flex space-x-2">
              {subscription.cancel_at_period_end ? (
                <Button onClick={renewSubscription} disabled={actionLoading}>
                  {actionLoading ? 'Processing...' : 'Renew Subscription'}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={cancelSubscription}
                  disabled={actionLoading}
                  className="text-destructive hover:text-destructive"
                >
                  {actionLoading ? 'Processing...' : 'Cancel Subscription'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Crown className="w-5 h-5 text-muted-foreground" />
              <span>Upgrade to Pro Agent</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-muted-foreground">
                Unlock premium features and priority support with our Pro Agent plan
              </p>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>• Priority job placement</li>
                <li>• Advanced analytics</li>
                <li>• Premium installer network</li>
                <li>• Priority customer support</li>
              </ul>
            </div>
            <Button onClick={() => setShowSubscriptionForm(true)}>
              Subscribe to Pro Plan
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default SubscriptionManagement;