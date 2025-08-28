import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Eye, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import OrderDetailModal from "./OrderDetailModal";

const SignPostDown = () => {
  const [completedRemovals, setCompletedRemovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchCompletedRemovals();
      
      // Set up real-time subscriptions
      const availableJobsChannel = supabase
        .channel('signpostdown-available-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'available_jobs',
            filter: `agent_id=eq.${user.id}`
          },
          (payload) => {
            console.log('SignPostDown: Available jobs change detected:', payload);
            fetchCompletedRemovals();
          }
        )
        .subscribe();

      const acceptedJobsChannel = supabase
        .channel('signpostdown-accepted-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs'
          },
          async (payload) => {
            console.log('SignPostDown: Accepted jobs change detected:', payload);
            // Check if this change affects this agent's jobs
            const { data: agentJobs } = await supabase
              .from('available_jobs')
              .select('id')
              .eq('agent_id', user.id);
            
            const agentJobIds = agentJobs?.map(job => job.id) || [];
            
            // If the change involves this agent's jobs, refresh data
            if (payload.new && 'available_job_id' in payload.new && payload.new.available_job_id && agentJobIds.includes(payload.new.available_job_id)) {
              fetchCompletedRemovals();
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(availableJobsChannel);
        supabase.removeChannel(acceptedJobsChannel);
      };
    }
  }, [user]);

  const fetchCompletedRemovals = async () => {
    try {
      // Get agent's removal jobs
      const { data: agentRemovalJobs } = await supabase
        .from('available_jobs')
        .select('id, property_address, sign_type, created_at, special_instructions')
        .eq('agent_id', user?.id)
        .eq('order_type', 'removal');

      const agentJobIds = agentRemovalJobs?.map(job => job.id) || [];

      // Get completed removal jobs for this agent's orders
      const { data: completedJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .not('available_job_id', 'is', null)
        .eq('status', 'completed')
        .eq('order_type', 'removal')
        .order('completed_at', { ascending: false });

      // Filter to only include this agent's jobs and add job details
      const agentCompletedRemovals = completedJobs?.filter(job => 
        job.available_job_id && agentJobIds.includes(job.available_job_id)
      ).map(job => {
        const originalJob = agentRemovalJobs?.find(aj => aj.id === job.available_job_id);
        return {
          ...job,
          original_created_at: originalJob?.created_at,
          original_special_instructions: originalJob?.special_instructions
        };
      }) || [];

      setCompletedRemovals(agentCompletedRemovals);
    } catch (error) {
      console.error('Error fetching completed removals:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDaysForRemoval = (createdAt: string, completedAt: string) => {
    const created = new Date(createdAt);
    const completed = new Date(completedAt);
    const diffTime = Math.abs(completed.getTime() - created.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Card className="animate-pulse">
          <CardContent className="p-6">
            <div className="h-8 bg-gray-200 rounded mb-2"></div>
            <div className="h-4 bg-gray-200 rounded"></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      {/* <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{completedRemovals.length}</div>
            <div className="text-sm text-gray-600">Signs Removed</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">
              {completedRemovals.filter(r => new Date(r.completed_at) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length}
            </div>
            <div className="text-sm text-gray-600">This Month</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-purple-600">
              {completedRemovals.length > 0 ? 
                Math.round(completedRemovals.reduce((acc, job) => acc + getDaysForRemoval(job.original_created_at || job.created_at, job.completed_at), 0) / completedRemovals.length) 
                : 0}
            </div>
            <div className="text-sm text-gray-600">Avg Days to Remove</div>
          </CardContent>
        </Card>
      </div> */}

      {/* Completed Removals Table */}
      <Card className="shadow-lg border-0">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
            <TrendingDown className="w-5 h-5 mr-2" />
            Sign Post Down - Completed Removals ({completedRemovals.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Property Address</TableHead>
                  <TableHead>Sign Type</TableHead>
                  <TableHead>Removed Date</TableHead>
                  <TableHead>Days to Remove</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {completedRemovals.map((removal) => (
                  <TableRow key={removal.id}>
                    <TableCell className="max-w-xs">
                      <div className="truncate" title={removal.property_address}>
                        {removal.property_address}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-medium">{removal.sign_type}</span>
                    </TableCell>
                    <TableCell>
                      {formatDate(removal.completed_at)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {getDaysForRemoval(removal.original_created_at || removal.created_at, removal.completed_at)} days
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Completed
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-blue-300 text-blue-600 hover:bg-blue-50"
                        onClick={() => {
                          setSelectedOrder(removal);
                          setIsModalOpen(true);
                        }}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {completedRemovals.length === 0 && (
            <div className="text-center py-8">
              <TrendingDown className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No completed removals yet.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Order Detail Modal */}
      <OrderDetailModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedOrder(null);
        }}
        order={selectedOrder}
      />
    </div>
  );
};

export default SignPostDown;