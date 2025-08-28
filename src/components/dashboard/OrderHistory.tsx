
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, CheckCircle, AlertCircle, XCircle, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import OrderDetailModal from "./OrderDetailModal";

const OrderHistory = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchOrderHistory();
      
      // Set up comprehensive real-time subscriptions
      const availableJobsChannel = supabase
        .channel('order-history-available-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'available_jobs',
            filter: `agent_id=eq.${user.id}`
          },
          (payload) => {
            console.log('Order history: Available jobs change detected:', payload);
            fetchOrderHistory();
          }
        )
        .subscribe();

      const acceptedJobsChannel = supabase
        .channel('order-history-accepted-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs'
          },
          async (payload) => {
            console.log('Order history: Accepted jobs change detected:', payload);
            // Check if this change affects this agent's jobs
            const { data: agentJobs } = await supabase
              .from('available_jobs')
              .select('id')
              .eq('agent_id', user.id);
            
            const agentJobIds = agentJobs?.map(job => job.id) || [];
            
            // If the change involves this agent's jobs, refresh data
            if (payload.new && 'available_job_id' in payload.new && payload.new.available_job_id && agentJobIds.includes(payload.new.available_job_id)) {
              fetchOrderHistory();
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

  const fetchOrderHistory = async () => {
    try {
      // Fetch all available jobs created by the agent - the status is synced from accepted_jobs
      const availableJobsResponse = await supabase
        .from('available_jobs')
        .select('*')
        .eq('agent_id', user?.id)
        .order('created_at', { ascending: true }); // Sort by creation date ascending for pairing

      const availableJobs = availableJobsResponse.data || [];

      // Group jobs by property address and create installation-removal cycles
      const propertyCycles = createPropertyCycles(availableJobs);

      setOrders(propertyCycles);
    } catch (error) {
      console.error('Error fetching order history:', error);
    } finally {
      setLoading(false);
    }
  };

  // Create installation-removal cycles for each property
  const createPropertyCycles = (jobs: any[]) => {
    const grouped: { [address: string]: any[] } = {};
    
    // Group jobs by property address
    jobs.forEach(job => {
      const address = job.property_address;
      if (!grouped[address]) {
        grouped[address] = [];
      }
      grouped[address].push(job);
    });

    const cycles: any[] = [];
    
    // For each property, create installation-removal cycles
    Object.entries(grouped).forEach(([address, propertyJobs]) => {
      // Sort jobs by creation date
      propertyJobs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      
      const installations = propertyJobs.filter(job => job.order_type === 'installation');
      const removals = propertyJobs.filter(job => job.order_type === 'removal');
      
      // If there are installations
      if (installations.length > 0) {
        installations.forEach(installation => {
          // Find the next removal after this installation
          const nextRemoval = removals.find(removal => 
            new Date(removal.created_at) > new Date(installation.created_at)
          );
          
          // Create a cycle object
          const cycle = {
            id: installation.id,
            propertyAddress: installation.property_address,
            signType: installation.sign_type,
            installDate: new Date(installation.created_at),
            removeDate: nextRemoval ? new Date(nextRemoval.created_at) : null,
            installStatus: installation.status,
            removeStatus: nextRemoval ? nextRemoval.status : null,
            combinedStatus: getCombinedStatus(installation.status, nextRemoval?.status),
            installJobId: installation.id,
            removeJobId: nextRemoval ? nextRemoval.id : null,
            specialInstructions: installation.special_instructions || nextRemoval?.special_instructions,
            cycleType: nextRemoval ? 'completed_cycle' : 'active_installation'
          };
          
          cycles.push(cycle);
        });
      } else if (removals.length > 0) {
        // Handle orphaned removals (removals without prior installation in system)
        removals.forEach(removal => {
          const cycle = {
            id: removal.id,
            propertyAddress: removal.property_address,
            signType: removal.sign_type,
            installDate: null,
            removeDate: new Date(removal.created_at),
            installStatus: null,
            removeStatus: removal.status,
            combinedStatus: `Removal ${removal.status}`,
            installJobId: null,
            removeJobId: removal.id,
            specialInstructions: removal.special_instructions,
            cycleType: 'orphaned_removal'
          };
          
          cycles.push(cycle);
        });
      }
    });

    // Sort cycles by install date (or remove date for orphaned removals)
    cycles.sort((a, b) => {
      const dateA = a.installDate || a.removeDate;
      const dateB = b.installDate || b.removeDate;
      return dateB.getTime() - dateA.getTime(); // Most recent first
    });

    return cycles;
  };

  const getCombinedStatus = (installStatus: string, removeStatus?: string) => {
    if (!removeStatus) {
      // Just installation
      switch (installStatus) {
        case 'available': return 'Installation Available';
        case 'claimed': return 'Installation Claimed';
        case 'in_progress': return 'Installation In Progress';
        case 'completed': return 'Active';
        default: return installStatus;
      }
    } else {
      // Both installation and removal
      if (installStatus === 'completed') {
        switch (removeStatus) {
          case 'available': return 'Removal Available';
          case 'claimed': return 'Removal Claimed';
          case 'in_progress': return 'Removal In Progress';
          case 'completed': return 'Completed';
          default: return removeStatus;
        }
      } else {
        return `Install ${installStatus}`;
      }
    }
  };

  const mockOrders = [
    {
      id: "ORD-001",
      propertyAddress: "1234 Biscayne Blvd, Miami, FL 33132",
      signType: "For Sale",
      orderType: "installation",
      status: "completed",
      specialInstructions: "Install near the front gate, visible from street",
      scheduledDate: new Date("2024-01-15"),
      completedDate: new Date("2024-01-15"),
      agentId: "agent1",
      createdAt: new Date("2024-01-10"),
      updatedAt: new Date("2024-01-15")
    },
    {
      id: "ORD-002",
      propertyAddress: "567 Ocean Drive, Miami Beach, FL 33139",
      signType: "Open House",
      orderType: "installation", 
      status: "scheduled",
      specialInstructions: "Weekend installation preferred",
      scheduledDate: new Date("2024-01-30"),
      agentId: "agent1",
      createdAt: new Date("2024-01-25"),
      updatedAt: new Date("2024-01-26")
    },
    {
      id: "ORD-003",
      propertyAddress: "890 SW 8th St, Miami, FL 33130",
      signType: "Sold",
      orderType: "removal",
      status: "in_progress",
      specialInstructions: "Remove carefully, sign to be reused",
      scheduledDate: new Date("2024-01-28"),
      agentId: "agent1",
      createdAt: new Date("2024-01-27"),
      updatedAt: new Date("2024-01-28")
    },
    {
      id: "ORD-004",
      propertyAddress: "2345 Coral Way, Coral Gables, FL 33145",
      signType: "Under Contract",
      orderType: "installation",
      status: "pending",
      specialInstructions: "Call before arrival, gated community",
      agentId: "agent1",
      createdAt: new Date("2024-01-28"),
      updatedAt: new Date("2024-01-28")
    }
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return <CheckCircle className="w-4 h-4 text-green-600" />;
      case "in_progress": return <Clock className="w-4 h-4 text-blue-600" />;
      case "claimed": return <Clock className="w-4 h-4 text-blue-600" />;
      case "available": return <AlertCircle className="w-4 h-4 text-orange-600" />;
      case "cancelled": return <XCircle className="w-4 h-4 text-red-600" />;
      default: return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "in_progress": return "bg-blue-100 text-blue-800";
      case "claimed": return "bg-blue-100 text-blue-800";
      case "available": return "bg-orange-100 text-orange-800";
      case "cancelled": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getOrderTypeColor = (orderType: string) => {
    return orderType === "installation" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700";
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getCombinedStatusIcon = (status: string) => {
    if (status.includes('Available')) return <AlertCircle className="w-4 h-4 text-orange-600" />;
    if (status.includes('Claimed')) return <Clock className="w-4 h-4 text-blue-600" />;
    if (status.includes('In Progress')) return <Clock className="w-4 h-4 text-blue-600" />;
    if (status === 'Active') return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (status === 'Completed') return <CheckCircle className="w-4 h-4 text-green-600" />;
    return <Clock className="w-4 h-4 text-gray-600" />;
  };

  const getCombinedStatusColor = (status: string) => {
    if (status.includes('Available')) return "bg-orange-100 text-orange-800";
    if (status.includes('Claimed')) return "bg-blue-100 text-blue-800";
    if (status.includes('In Progress')) return "bg-blue-100 text-blue-800";
    if (status === 'Active') return "bg-green-100 text-green-800";
    if (status === 'Completed') return "bg-green-100 text-green-800";
    return "bg-gray-100 text-gray-800";
  };

  // Calculate status counts based on cycle statuses
  const statusCounts = {
    available: orders.filter(o => o.combinedStatus.includes('Available')).length,
    claimed: orders.filter(o => o.combinedStatus.includes('Claimed')).length,
    inProgress: orders.filter(o => o.combinedStatus.includes('In Progress')).length,
    completed: orders.filter(o => o.combinedStatus === 'Completed' || o.combinedStatus === 'Active').length
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-8 bg-gray-200 rounded mb-2"></div>
                <div className="h-4 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-orange-600">{statusCounts.available || 0}</div>
            <div className="text-sm text-gray-600">Available</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{statusCounts.claimed || 0}</div>
            <div className="text-sm text-gray-600">Claimed</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">{statusCounts.inProgress || 0}</div>
            <div className="text-sm text-gray-600">In Progress</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{statusCounts.completed || 0}</div>
            <div className="text-sm text-gray-600">Completed</div>
          </CardContent>
        </Card>
      </div>

      {/* Orders Table */}
      <Card className="shadow-lg border-0">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
            <Clock className="w-5 h-5 mr-2" />
            Order History ({orders.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cycle ID</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Sign Type</TableHead>
                  <TableHead>Install Date</TableHead>
                  <TableHead>Remove Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((cycle) => (
                  <TableRow key={cycle.id}>
                    <TableCell className="font-mono text-sm">{cycle.id}</TableCell>
                    <TableCell className="max-w-xs">
                      <div className="truncate" title={cycle.propertyAddress}>
                        {cycle.propertyAddress}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-medium">{cycle.signType}</span>
                    </TableCell>
                    <TableCell>
                      {cycle.installDate ? formatDate(cycle.installDate) : <span className="text-gray-400">-</span>}
                    </TableCell>
                    <TableCell>
                      {cycle.removeDate ? formatDate(cycle.removeDate) : <span className="text-gray-400">-</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        {getCombinedStatusIcon(cycle.combinedStatus)}
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getCombinedStatusColor(cycle.combinedStatus)}`}>
                          {cycle.combinedStatus}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-blue-300 text-blue-600 hover:bg-blue-50"
                        onClick={() => {
                          setSelectedOrder(cycle);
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

export default OrderHistory;
