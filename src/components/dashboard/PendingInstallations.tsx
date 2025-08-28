import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, DollarSign, Calendar, CheckCircle, XCircle, Play, MoreHorizontal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface AcceptedJob {
  id: string;
  job_id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  estimated_time: number;
  distance: number;
  priority: string;
  deadline: string;
  agent_name: string;
  agent_company?: string;
  payment_amount: number;
  status: string;
  coordinates?: any;
  special_instructions?: string;
  accepted_at: string;
  scheduled_date?: string;
  completed_at?: string;
}

const PendingInstallations = () => {
  const [acceptedJobs, setAcceptedJobs] = useState<AcceptedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchAcceptedJobs();
  }, []);

  const fetchAcceptedJobs = async () => {
    try {
      const { data, error } = await supabase
        .from('accepted_jobs')
        .select('*')
        .order('accepted_at', { ascending: false });

      if (error) throw error;
      setAcceptedJobs(data || []);
    } catch (error) {
      console.error('Error fetching accepted jobs:', error);
      toast({
        title: "Error",
        description: "Failed to load pending installations",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const updateJobStatus = async (jobId: string, newStatus: string) => {
    try {
      const updateData: any = { status: newStatus };
      if (newStatus === 'completed') {
        updateData.completed_at = new Date().toISOString();
      } else if (newStatus === 'in_progress') {
        updateData.scheduled_date = new Date().toISOString();
      }

      const { error } = await supabase
        .from('accepted_jobs')
        .update(updateData)
        .eq('id', jobId);

      if (error) throw error;

      await fetchAcceptedJobs();
      
      toast({
        title: "Status Updated",
        description: `Installation marked as ${newStatus.replace('_', ' ')}`,
      });
    } catch (error) {
      console.error('Error updating job status:', error);
      toast({
        title: "Error",
        description: "Failed to update status",
        variant: "destructive"
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-yellow-100 text-yellow-800";
      case "in_progress": return "bg-blue-100 text-blue-800";
      case "completed": return "bg-green-100 text-green-800";
      case "cancelled": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800";
      case "normal": return "bg-blue-100 text-blue-800";
      case "low": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getSignTypeColor = (signType: string) => {
    switch (signType) {
      case "For Sale": return "bg-blue-100 text-blue-800";
      case "Sold": return "bg-green-100 text-green-800";
      case "Open House": return "bg-purple-100 text-purple-800";
      case "Under Contract": return "bg-yellow-100 text-yellow-800";
      case "Reduced": return "bg-red-100 text-red-800";
      case "Coming Soon": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getTimeRemaining = (deadline: string) => {
    const now = new Date();
    const deadlineDate = new Date(deadline);
    const diff = deadlineDate.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 0) return "Overdue";
    if (hours < 24) return `${hours}h remaining`;
    const days = Math.floor(hours / 24);
    return `${days}d remaining`;
  };

  const pendingJobs = acceptedJobs.filter(job => job.status === 'pending');
  const inProgressJobs = acceptedJobs.filter(job => job.status === 'in_progress');
  const completedJobs = acceptedJobs.filter(job => job.status === 'completed');

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Header */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">{pendingJobs.length}</div>
            <div className="text-sm text-gray-600">Pending</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{inProgressJobs.length}</div>
            <div className="text-sm text-gray-600">In Progress</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{completedJobs.length}</div>
            <div className="text-sm text-gray-600">Completed</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">
              ${acceptedJobs.reduce((sum, job) => sum + job.payment_amount, 0)}
            </div>
            <div className="text-sm text-gray-600">Total Value</div>
          </CardContent>
        </Card>
      </div>

      {/* Installations List */}
      <Card className="shadow-lg border-0">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">
            My Installations ({acceptedJobs.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {acceptedJobs.length === 0 ? (
            <div className="text-center py-8">
              <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No accepted installations yet</p>
              <p className="text-sm text-gray-400">Go to Job Opportunities to accept some jobs!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {acceptedJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2">
                      <Badge className={getSignTypeColor(job.sign_type)}>
                        {job.sign_type}
                      </Badge>
                      <Badge className={getPriorityColor(job.priority)}>
                        {job.priority}
                      </Badge>
                      <Badge className={getStatusColor(job.status)}>
                        {job.status.replace('_', ' ')}
                      </Badge>
                      <span className="text-sm text-gray-500 capitalize">
                        {job.order_type}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="text-lg font-bold text-green-600">
                        ${job.payment_amount}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {job.status === 'pending' && (
                            <DropdownMenuItem onClick={() => updateJobStatus(job.id, 'in_progress')}>
                              <Play className="w-4 h-4 mr-2" />
                              Start Installation
                            </DropdownMenuItem>
                          )}
                          {job.status === 'in_progress' && (
                            <DropdownMenuItem onClick={() => updateJobStatus(job.id, 'completed')}>
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Mark Complete
                            </DropdownMenuItem>
                          )}
                          {job.status !== 'completed' && job.status !== 'cancelled' && (
                            <DropdownMenuItem onClick={() => updateJobStatus(job.id, 'cancelled')}>
                              <XCircle className="w-4 h-4 mr-2" />
                              Cancel Job
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  
                  <div className="mb-2">
                    <h3 className="font-medium text-gray-900 flex items-center">
                      <MapPin className="w-4 h-4 mr-1" />
                      {job.property_address}
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-2">
                    <div className="flex items-center">
                      <Clock className="w-4 h-4 mr-1" />
                      {job.estimated_time} min
                    </div>
                    <div>
                      {job.distance} miles away
                    </div>
                    <div>
                      Agent: {job.agent_name}
                    </div>
                    <div className={`font-medium ${new Date(job.deadline) < new Date() ? 'text-red-600' : 'text-orange-600'}`}>
                      {getTimeRemaining(job.deadline)}
                    </div>
                  </div>

                  {job.special_instructions && (
                    <div className="text-sm text-gray-600 bg-white p-2 rounded mt-2">
                      <strong>Instructions:</strong> {job.special_instructions}
                    </div>
                  )}

                  <div className="text-xs text-gray-500 mt-2">
                    Accepted: {new Date(job.accepted_at).toLocaleDateString()} at {new Date(job.accepted_at).toLocaleTimeString()}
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

export default PendingInstallations;