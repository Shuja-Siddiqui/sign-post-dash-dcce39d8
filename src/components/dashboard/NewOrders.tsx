import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock, CheckCircle, AlertCircle, XCircle, Eye, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import OrderDetailModal from "./OrderDetailModal";

const NewOrders = () => {
  const [availableJobs, setAvailableJobs] = useState<any[]>([]);
  const [claimedScheduledJobs, setClaimedScheduledJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('available');
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchAllJobs();
      
      // Set up real-time subscriptions
      const availableJobsChannel = supabase
        .channel('new-orders-available-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'available_jobs',
            filter: `agent_id=eq.${user.id}`
          },
          (payload) => {
            console.log('New orders: Available jobs change detected:', payload);
            fetchAllJobs();
          }
        )
        .subscribe();

      const acceptedJobsChannel = supabase
        .channel('new-orders-accepted-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs'
          },
          async (payload) => {
            console.log('New orders: Accepted jobs change detected:', payload);
            // Check if this change affects this agent's jobs
            const { data: agentJobs } = await supabase
              .from('available_jobs')
              .select('id')
              .eq('agent_id', user.id);
            
            const agentJobIds = agentJobs?.map(job => job.id) || [];
            
            // If the change involves this agent's jobs, refresh data
            if (payload.new && 'available_job_id' in payload.new && payload.new.available_job_id && agentJobIds.includes(payload.new.available_job_id)) {
              fetchAllJobs();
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

  const fetchAllJobs = async () => {
    try {
      // Fetch available jobs
      const { data: available } = await supabase
        .from('available_jobs')
        .select('*')
        .eq('agent_id', user?.id)
        .eq('status', 'available')
        .order('created_at', { ascending: false });

      // Fetch claimed, scheduled, and in-progress jobs combined
      const { data: claimedScheduled } = await supabase
        .from('accepted_jobs')
        .select('*, available_jobs!inner(agent_id, property_address, sign_type, order_type)')
        .eq('available_jobs.agent_id', user?.id)
        .in('status', ['pending', 'scheduled', 'claimed', 'in_progress'])
        .order('accepted_at', { ascending: false });

      setAvailableJobs(available || []);
      setClaimedScheduledJobs(claimedScheduled || []);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "available": return <AlertCircle className="w-4 h-4 text-orange-600" />;
      case "claimed": return <Clock className="w-4 h-4 text-blue-600" />;
      case "in_progress": return <Clock className="w-4 h-4 text-blue-600" />;
      default: return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "available": return "bg-orange-100 text-orange-800";
      case "claimed": return "bg-blue-100 text-blue-800";
      case "in_progress": return "bg-blue-100 text-blue-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getOrderTypeColor = (orderType: string) => {
    return orderType === "installation" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700";
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getCurrentTabData = () => {
    switch (activeTab) {
      case 'available':
        return availableJobs;
      case 'claimed-scheduled':
        return claimedScheduledJobs;
      default:
        return [];
    }
  };

  const getDateColumnHeader = () => {
    switch (activeTab) {
      case 'available':
        return 'Created';
      case 'claimed-scheduled':
        return 'Claimed';
      default:
        return 'Date';
    }
  };

  const getDateValue = (job: any) => {
    switch (activeTab) {
      case 'available':
        return formatDate(job.created_at);
      case 'claimed-scheduled':
        return formatDate(job.accepted_at);
      default:
        return '';
    }
  };

  const renderStatusBadge = (job: any) => {
    if (job.status === 'in_progress') {
      const isInstallation = getJobOrderType(job) === 'installation';
      return (
        <Badge 
          className={`${isInstallation 
            ? 'bg-emerald-100 text-emerald-800 border-emerald-200' 
            : 'bg-red-100 text-red-800 border-red-200'
          } rounded-full px-2 py-1 text-xs font-medium border`}
        >
          {isInstallation ? 'Installing' : 'Removing'}
        </Badge>
      );
    }
    return null;
  };

  const getJobProperty = (job: any) => {
    if (activeTab === 'available') {
      return job.property_address;
    }
    return job.available_jobs?.property_address || job.property_address;
  };

  const getJobSignType = (job: any) => {
    if (activeTab === 'available') {
      return job.sign_type;
    }
    return job.available_jobs?.sign_type || job.sign_type;
  };

  const getJobOrderType = (job: any) => {
    if (activeTab === 'available') {
      return job.order_type;
    }
    return job.available_jobs?.order_type || job.order_type;
  };

  if (loading) {
    return (
      <Card className="shadow-lg border-0">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
            <Plus className="w-5 h-5 mr-2" />
            New Jobs
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-10 bg-gray-200 rounded"></div>
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg border-0">
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
          <Plus className="w-5 h-5 mr-2" />
          New Jobs
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="available">
              Available <small className="ml-1 text-xs text-muted-foreground">(pending)</small>
            </TabsTrigger>
            <TabsTrigger value="claimed-scheduled">Claimed / Scheduled</TabsTrigger>
          </TabsList>
          
          <TabsContent value="available" className="mt-6">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Property</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Order Type</TableHead>
                    <TableHead>{getDateColumnHeader()}</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {availableJobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell className="font-mono text-sm">{job.id}</TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={getJobProperty(job)}>
                          {getJobProperty(job)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-medium">{getJobSignType(job)}</span>
                      </TableCell>
                      <TableCell>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getOrderTypeColor(getJobOrderType(job))}`}>
                          {getJobOrderType(job)}
                        </span>
                      </TableCell>
                      <TableCell>
                        {getDateValue(job)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-blue-300 text-blue-600 hover:bg-blue-50"
                          onClick={() => {
                            setSelectedOrder(job);
                            setIsModalOpen(true);
                          }}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {availableJobs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                        No available jobs found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="claimed-scheduled" className="mt-6">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Property</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Order Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>{getDateColumnHeader()}</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {claimedScheduledJobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell className="font-mono text-sm">{job.id}</TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={getJobProperty(job)}>
                          {getJobProperty(job)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-medium">{getJobSignType(job)}</span>
                      </TableCell>
                      <TableCell>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getOrderTypeColor(getJobOrderType(job))}`}>
                          {getJobOrderType(job)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {renderStatusBadge(job)}
                          {!renderStatusBadge(job) && (
                            <span className="text-sm capitalize text-muted-foreground">
                              {job.status}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getDateValue(job)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-blue-300 text-blue-600 hover:bg-blue-50"
                          onClick={() => {
                            setSelectedOrder(job);
                            setIsModalOpen(true);
                          }}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {claimedScheduledJobs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                        No claimed or scheduled jobs found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* Order Detail Modal */}
      <OrderDetailModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedOrder(null);
        }}
        order={selectedOrder}
      />
    </Card>
  );
};

export default NewOrders;