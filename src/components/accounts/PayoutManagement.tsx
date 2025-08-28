import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Building2, DollarSign, Calendar, AlertCircle, CheckCircle, Wallet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import PaymentManagement from '@/components/payments/PaymentManagement';
import InlineBankAccountSetup from './InlineBankAccountSetup';

interface ConnectAccount {
  id: string;
  stripe_account_id: string;
  payouts_enabled: boolean;
  details_submitted: boolean;
  onboarding_status: string;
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

interface PayoutManagementProps {
  userId: string;
  userRole: string;
}

const PayoutManagement = ({ userId, userRole }: PayoutManagementProps) => {
  const [connectAccount, setConnectAccount] = useState<ConnectAccount | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  // Added state to manage inline bank account setup view
  const [showBankSetup, setShowBankSetup] = useState(false);
  const { toast } = useToast();

  const fetchConnectAccount = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-connect-account', {
        body: { userId }
      });

      if (error) throw error;
      setConnectAccount(data.account);
    } catch (error) {
      console.error('Error fetching connect account:', error);
    }
  };

  const fetchPayouts = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-payout-history', {
        body: { userId }
      });

      if (error) throw error;
      setPayouts(data.payouts || []);
    } catch (error) {
      console.error('Error fetching payouts:', error);
    }
  };

  // Modified to show inline setup instead of popup
  const createConnectAccount = async () => {
    setShowBankSetup(true);
  };

  const refreshConnectAccount = async () => {
    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('refresh-connect-account', {
        body: { userId }
      });

      if (error) throw error;

      setConnectAccount(data.account);
      toast({
        title: "Success",
        description: "Account status updated"
      });
    } catch (error) {
      console.error('Error refreshing connect account:', error);
      toast({
        title: "Error",
        description: "Failed to refresh account status",
        variant: "destructive"
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Modified to show inline setup for managing accounts
  const updateBankDetails = async () => {
    setShowBankSetup(true);
  };

  // Handle when bank account setup is completed
  const handleAccountCreated = async () => {
    setShowBankSetup(false);
    // Refresh account status after creation
    await refreshConnectAccount();
    toast({
      title: "Success",
      description: "Bank account setup completed successfully"
    });
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      await Promise.all([fetchConnectAccount(), fetchPayouts()]);
      setLoading(false);
    };

    if (userRole === 'installer' || userRole === 'admin') {
      fetchData();
      
      // Auto-refresh account status every 30 seconds for installers to check for updates
      if (userRole === 'installer') {
        const interval = setInterval(async () => {
          await fetchConnectAccount();
        }, 30000);
        
        return () => clearInterval(interval);
      }
    } else {
      setLoading(false);
    }
  }, [userId, userRole]);

  // Admin users get full payment management interface for processing installer payouts
  if (userRole === 'admin') {
    return <PaymentManagement user={{ 
      id: userId, 
      email: '', // Not needed for admin payout processing
      name: 'Admin',
      role: 'admin',
      createdAt: new Date()
    }} />;
  }

  if (userRole === 'agent') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-8">
          <Wallet className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Payout management is not available for Agent accounts</p>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return <div className="text-center py-6">Loading payout information...</div>;
  }

  // Show inline bank account setup when requested
  if (showBankSetup) {
    return (
      <InlineBankAccountSetup
        userId={userId}
        onBack={() => setShowBankSetup(false)}
        onAccountCreated={handleAccountCreated}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Payout Management</h3>
        {connectAccount && (
          <Button variant="outline" onClick={refreshConnectAccount} disabled={actionLoading}>
            {actionLoading ? 'Refreshing...' : 'Refresh Status'}
          </Button>
        )}
      </div>

      {/* Connect Account Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Building2 className="w-5 h-5" />
            <span>Bank Account Setup</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {connectAccount ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Account Status:</span>
                <Badge variant={connectAccount.details_submitted ? 'default' : 'secondary'}>
                  {connectAccount.details_submitted ? 'Complete' : 'Incomplete'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Payouts Enabled:</span>
                {connectAccount.payouts_enabled ? (
                  <div className="flex items-center space-x-1 text-green-600">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-sm">Enabled</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-1 text-orange-600">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-sm">Pending</span>
                  </div>
                )}
              </div>
              {!connectAccount.payouts_enabled && connectAccount.requirements?.currently_due && connectAccount.requirements.currently_due.length > 0 && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm text-yellow-800 font-medium mb-2">Missing Information:</p>
                  <ul className="text-sm text-yellow-700 list-disc list-inside space-y-1">
                    {connectAccount.requirements.currently_due.map((req, index) => (
                      <li key={index}>{req.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {!connectAccount.details_submitted && (
                <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <p className="text-sm text-orange-800">
                    Complete your account setup to receive payouts
                  </p>
                </div>
              )}

              <Button onClick={updateBankDetails} className="w-full">
                {connectAccount.payouts_enabled ? 'Manage Account' : 
                 connectAccount.details_submitted ? 'Complete Setup' : 'Continue Setup'}
              </Button>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">
                Connect your bank account to receive payments for completed jobs
              </p>
              <Button onClick={createConnectAccount} className="w-full">
                Connect Bank Account
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Payout History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <DollarSign className="w-5 h-5" />
            <span>Payout History</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {payouts.length === 0 ? (
            <div className="text-center py-8">
              <DollarSign className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No payouts yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payouts.map((payout) => (
                  <TableRow key={payout.id}>
                    <TableCell className="flex items-center space-x-2">
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                      <span>{new Date(payout.created_at).toLocaleDateString()}</span>
                    </TableCell>
                    <TableCell>
                      ${(payout.amount / 100).toFixed(2)} {payout.currency.toUpperCase()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={payout.status === 'paid' ? 'default' : 'secondary'}>
                        {payout.status.charAt(0).toUpperCase() + payout.status.slice(1)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PayoutManagement;