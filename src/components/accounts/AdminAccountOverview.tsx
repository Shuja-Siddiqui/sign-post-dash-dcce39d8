import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, DollarSign, TrendingUp, Crown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface AgentSubscription {
  id: string;
  name: string;
  email: string;
  subscription_status: string;
  plan_name: string;
  current_period_end: string;
  total_revenue: number;
}

interface AdminStats {
  total_pro_agents: number;
  monthly_revenue: number;
  total_revenue: number;
  active_subscriptions: number;
}

interface AdminAccountOverviewProps {
  userId: string;
  userRole: string;
}

const AdminAccountOverview = ({ userId, userRole }: AdminAccountOverviewProps) => {
  const [agentSubscriptions, setAgentSubscriptions] = useState<AgentSubscription[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    total_pro_agents: 0,
    monthly_revenue: 0,
    total_revenue: 0,
    active_subscriptions: 0
  });
  const [loading, setLoading] = useState(true);

  const fetchAdminData = async () => {
    try {
      // Call the new RPC function for admin overview stats
      const { data: overviewData, error: overviewError } = await supabase
        .rpc('get_admin_overview_stats', { monthly_price: 5.00 })
        .single();

      if (overviewError) throw overviewError;

      // Get agent subscriptions for the table
      const { data: agentsData, error: agentsError } = await supabase
        .from('subscription_records')
        .select(`
          agent_id,
          status,
          current_period_end,
          created_at,
          profiles!inner(name, user_id)
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (agentsError) throw agentsError;

      // Get user emails from auth metadata (approximation since we can't query auth.users directly)
      const agentsList: AgentSubscription[] = agentsData?.map((sub: any) => ({
        id: sub.agent_id,
        name: sub.profiles.name || 'Unknown',
        email: 'agent@example.com', // Placeholder since we can't query auth.users
        subscription_status: sub.status,
        plan_name: 'Premium',
        current_period_end: sub.current_period_end,
        total_revenue: 5.00 // Monthly subscription price
      })) || [];

      setAgentSubscriptions(agentsList);
      setStats({
        total_pro_agents: overviewData.active_premium_agents,
        active_subscriptions: overviewData.active_premium_agents,
        monthly_revenue: overviewData.monthly_balance,
        total_revenue: overviewData.total_balance
      });
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userRole === 'admin') {
      fetchAdminData();
    } else {
      setLoading(false);
    }
  }, [userId, userRole]);

  // Real-time subscriptions for live updates
  useEffect(() => {
    if (userRole !== 'admin') return;

    console.log('Setting up real-time subscriptions for admin overview');

    const channel = supabase
      .channel('admin-overview-updates')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'subscription_records'
        },
        (payload) => {
          console.log('Subscription change detected:', payload);
          fetchAdminData(); // Refresh data when subscriptions change
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles'
        },
        (payload) => {
          console.log('Profile change detected:', payload);
          fetchAdminData(); // Refresh data when profiles change
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'stripe_customers'
        },
        (payload) => {
          console.log('Stripe customer change detected:', payload);
          fetchAdminData(); // Refresh data when customer info changes
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'accepted_jobs'
        },
        (payload) => {
          console.log('Job change detected:', payload);
          fetchAdminData(); // Refresh data when jobs are completed/paid
        }
      )
      .subscribe();

    return () => {
      console.log('Cleaning up real-time subscriptions');
      supabase.removeChannel(channel);
    };
  }, [userRole]);

  if (userRole !== 'admin') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-8">
          <Users className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Admin overview is only available for Administrator accounts</p>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return <div className="text-center py-6">Loading admin overview...</div>;
  }

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-medium">Admin Account Overview</h3>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="flex items-center p-6">
            <Crown className="w-8 h-8 text-primary mr-3" />
            <div>
              <p className="text-2xl font-bold">{stats.total_pro_agents}</p>
              <p className="text-xs text-muted-foreground">Pro Agents</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center p-6">
            <TrendingUp className="w-8 h-8 text-green-600 mr-3" />
            <div>
              <p className="text-2xl font-bold">{stats.active_subscriptions}</p>
              <p className="text-xs text-muted-foreground">Active Subscriptions</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center p-6">
            <DollarSign className="w-8 h-8 text-blue-600 mr-3" />
            <div>
              <p className="text-2xl font-bold">${stats.monthly_revenue.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Monthly Revenue</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center p-6">
            <DollarSign className="w-8 h-8 text-purple-600 mr-3" />
            <div>
              <p className="text-2xl font-bold">${stats.total_revenue.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Total Revenue</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Agent Subscriptions Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="w-5 h-5" />
            <span>Agent Subscriptions</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {agentSubscriptions.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No agent subscriptions found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Renewal Date</TableHead>
                  <TableHead>Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agentSubscriptions.map((agent) => (
                  <TableRow key={agent.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{agent.name}</p>
                        <p className="text-sm text-muted-foreground">{agent.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Crown className="w-4 h-4 text-primary" />
                        <span>{agent.plan_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={agent.subscription_status === 'active' ? 'default' : 'secondary'}>
                        {agent.subscription_status.charAt(0).toUpperCase() + agent.subscription_status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(agent.current_period_end).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        <DollarSign className="w-4 h-4 text-green-600" />
                        <span>${agent.total_revenue.toFixed(2)}</span>
                      </div>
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

export default AdminAccountOverview;