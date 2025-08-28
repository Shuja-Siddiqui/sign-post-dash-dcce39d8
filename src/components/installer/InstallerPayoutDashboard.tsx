import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, Calendar, CheckCircle, AlertCircle, ExternalLink, RefreshCw } from "lucide-react";
import { format } from "date-fns";

interface ConnectAccount {
  id: string;
  stripe_account_id: string | null;
  payouts_enabled: boolean;
  details_submitted: boolean;
  onboarding_status: string | null;
  requirements?: {
    currently_due: string[];
    eventually_due: string[];
    pending_verification: string[];
  };
}

interface Payout {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
}

interface PayoutMetrics {
  totalJobs: number;
  paidJobs: number;
  monthlyPayments: number;
  totalEarnings: number;
}

interface InstallerPayoutDashboardProps {
  userId: string;
}

const InstallerPayoutDashboard = ({ userId }: InstallerPayoutDashboardProps) => {
  const [connectAccount, setConnectAccount] = useState<ConnectAccount | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [metrics, setMetrics] = useState<PayoutMetrics>({
    totalJobs: 0,
    paidJobs: 0,
    monthlyPayments: 0,
    totalEarnings: 0
  });
  const [loading, setLoading] = useState(true);
  const [settingUp, setSettingUp] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
    
    // Listen for messages from Stripe onboarding popup
    const handleMessage = (event: MessageEvent) => {
      if (event.data === 'stripe_onboarding_return') {
        toast({
          title: "Setup Complete",
          description: "Your payout account has been successfully configured.",
        });
        fetchConnectAccount();
      } else if (event.data === 'stripe_onboarding_refresh') {
        toast({
          title: "Setup Incomplete",
          description: "Please complete the account setup to receive payouts.",
          variant: "destructive",
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [userId]);

  const fetchData = async () => {
    await Promise.all([
      fetchConnectAccount(),
      fetchPayouts(),
      fetchMetrics()
    ]);
    setLoading(false);
  };

  const fetchConnectAccount = async () => {
    try {
      const { data } = await supabase.functions.invoke('get-connect-account', {
        body: { userId }
      });
      
      if (data?.account) {
        setConnectAccount(data.account);
      }
    } catch (error) {
      console.error('Error fetching connect account:', error);
    }
  };

  const fetchPayouts = async () => {
    try {
      const { data } = await supabase.functions.invoke('get-payout-history', {
        body: { userId }
      });
      
      if (data?.payouts) {
        setPayouts(data.payouts);
      }
    } catch (error) {
      console.error('Error fetching payouts:', error);
    }
  };

  const fetchMetrics = async () => {
    try {
      // Get total jobs and paid jobs
      const { data: allJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('user_id', userId);

      const totalJobs = allJobs?.length || 0;
      const paidJobs = allJobs?.filter(job => job.paid)?.length || 0;

      // Get this month's payments
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { data: monthlyPayouts } = await supabase
        .from('payouts')
        .select('amount')
        .eq('installer_id', userId)
        .gte('created_at', startOfMonth.toISOString());

      const monthlyPayments = monthlyPayouts?.reduce((sum, payout) => sum + payout.amount, 0) || 0;

      // Get total earnings
      const { data: allPayouts } = await supabase
        .from('payouts')
        .select('amount')
        .eq('installer_id', userId);

      const totalEarnings = allPayouts?.reduce((sum, payout) => sum + payout.amount, 0) || 0;

      setMetrics({
        totalJobs,
        paidJobs,
        monthlyPayments: monthlyPayments / 100, // Convert cents to dollars
        totalEarnings: totalEarnings / 100 // Convert cents to dollars
      });
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  };

  const handleSetupAccount = async () => {
    setSettingUp(true);
    try {
      // Create connect account first
      const { data: createData, error: createError } = await supabase.functions.invoke('create-connect-account', {
        body: {
          userId,
          accountData: {
            businessType: 'individual',
            firstName: '',
            lastName: '',
            email: '',
            phone: '',
            dobDay: '',
            dobMonth: '',
            dobYear: '',
            address: '',
            city: '',
            state: '',
            zipCode: ''
          }
        }
      });

      if (createError) throw createError;

      // Get onboarding URL
      const { data: onboardingData, error: onboardingError } = await supabase.functions.invoke('complete-connect-onboarding', {
        body: { userId }
      });

      if (onboardingError) throw onboardingError;

      if (onboardingData?.onboardingUrl) {
        // Open in popup
        const popup = window.open(
          onboardingData.onboardingUrl,
          'stripe-onboarding',
          'width=600,height=800,scrollbars=yes,resizable=yes'
        );

        // Focus the popup
        if (popup) {
          popup.focus();
        }
      }
    } catch (error: any) {
      toast({
        title: "Setup Error",
        description: error.message || "Failed to setup payout account",
        variant: "destructive",
      });
    } finally {
      setSettingUp(false);
    }
  };

  const refreshAccount = async () => {
    try {
      await supabase.functions.invoke('refresh-connect-account', {
        body: { userId }
      });
      await fetchConnectAccount();
      toast({
        title: "Account Refreshed",
        description: "Account status has been updated.",
      });
    } catch (error: any) {
      toast({
        title: "Refresh Error",
        description: error.message || "Failed to refresh account",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-muted rounded w-1/2 mb-2"></div>
                <div className="h-8 bg-muted rounded w-3/4"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const isAccountSetup = connectAccount?.details_submitted && connectAccount?.payouts_enabled;

  return (
    <div className="space-y-6">
      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Total Jobs</p>
                <p className="text-2xl font-bold">{metrics.totalJobs}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Paid Jobs</p>
                <p className="text-2xl font-bold">{metrics.paidJobs}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">This Month</p>
                <p className="text-2xl font-bold">${metrics.monthlyPayments.toFixed(2)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Total Earnings</p>
                <p className="text-2xl font-bold">${metrics.totalEarnings.toFixed(2)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Account Setup Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Payout Account
            {connectAccount && (
              <Button
                variant="outline"
                size="sm"
                onClick={refreshAccount}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            )}
          </CardTitle>
          <CardDescription>
            Setup your bank account to receive payments for completed jobs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!connectAccount ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Setup Required</h3>
              <p className="text-muted-foreground mb-4">
                You need to setup your payout account to receive payments
              </p>
              <Button 
                onClick={handleSetupAccount}
                disabled={settingUp}
                className="gap-2"
              >
                {settingUp ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Setup Payout Account
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Account Status</h3>
                  <p className="text-sm text-muted-foreground">
                    {isAccountSetup 
                      ? "Your account is setup and ready to receive payments" 
                      : "Additional information required to receive payments"
                    }
                  </p>
                </div>
                <Badge variant={isAccountSetup ? "default" : "secondary"}>
                  {isAccountSetup ? "Ready" : "Pending"}
                </Badge>
              </div>

              {connectAccount.requirements && (
                connectAccount.requirements.currently_due.length > 0 ||
                connectAccount.requirements.eventually_due.length > 0 ||
                connectAccount.requirements.pending_verification.length > 0
              ) && (
                <div className="border rounded-lg p-4 bg-yellow-50">
                  <h4 className="font-medium text-yellow-800 mb-2">Requirements</h4>
                  {connectAccount.requirements.currently_due.length > 0 && (
                    <div className="mb-2">
                      <p className="text-sm font-medium text-yellow-700">Currently Due:</p>
                      <ul className="text-sm text-yellow-600 ml-4">
                        {connectAccount.requirements.currently_due.map((req, i) => (
                          <li key={i}>• {req.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {connectAccount.requirements.pending_verification.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-yellow-700">Pending Verification:</p>
                      <ul className="text-sm text-yellow-600 ml-4">
                        {connectAccount.requirements.pending_verification.map((req, i) => (
                          <li key={i}>• {req.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Details Submitted:</span>
                  <Badge variant={connectAccount.details_submitted ? "default" : "secondary"} className="ml-2">
                    {connectAccount.details_submitted ? "Yes" : "No"}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">Payouts Enabled:</span>
                  <Badge variant={connectAccount.payouts_enabled ? "default" : "secondary"} className="ml-2">
                    {connectAccount.payouts_enabled ? "Yes" : "No"}
                  </Badge>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Payouts */}
      {payouts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Payouts</CardTitle>
            <CardDescription>
              Your recent payment history
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {payouts.map((payout) => (
                <div key={payout.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">${(payout.amount / 100).toFixed(2)}</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(payout.created_at), 'MMM dd, yyyy')}
                    </p>
                  </div>
                  <Badge variant={payout.status === 'paid' ? 'default' : 'secondary'}>
                    {payout.status}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default InstallerPayoutDashboard;