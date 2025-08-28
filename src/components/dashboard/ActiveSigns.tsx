
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MapPin, Calendar, Construction, Eye, AlertTriangle, Package } from "lucide-react";
import { PropertySign, SignInventory } from "@/types/sign";
import LostSignHandler from "./LostSignHandler";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import OrderDetailModal from "./OrderDetailModal";
import ReportLostModal from "./ReportLostModal";

interface ActiveSignsProps {
  user?: any;
}

const ActiveSigns = ({ user }: ActiveSignsProps = {}) => {
  const [reportingLost, setReportingLost] = useState<string | null>(null);
  const [showLostSignHandler, setShowLostSignHandler] = useState<PropertySign | null>(null);
  const [activeSigns, setActiveSigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSign, setSelectedSign] = useState<any>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isLostModalOpen, setIsLostModalOpen] = useState(false);
  const [selectedLostSign, setSelectedLostSign] = useState<any>(null);
  const { toast } = useToast();
  const { user: authUser } = useAuth();
  
  const currentUser = user || authUser;

  useEffect(() => {
    if (currentUser?.id) {
      fetchActiveSigns();
      
      // Set up comprehensive real-time subscriptions for active signs
      const availableJobsChannel = supabase
        .channel('active-signs-available-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'available_jobs',
            filter: `agent_id=eq.${currentUser.id}`
          },
          (payload) => {
            console.log('Active signs: Available jobs change detected:', payload);
            fetchActiveSigns();
          }
        )
        .subscribe();

      const acceptedJobsChannel = supabase
        .channel('active-signs-accepted-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs'
          },
          async (payload) => {
            console.log('Active signs: Accepted jobs change detected:', payload);
            // Check if this change affects this agent's jobs
            const { data: agentJobs } = await supabase
              .from('available_jobs')
              .select('id')
              .eq('agent_id', currentUser.id);
            
            const agentJobIds = agentJobs?.map(job => job.id) || [];
            
            // If the change involves this agent's jobs, refresh data
            if (payload.new && 'available_job_id' in payload.new && payload.new.available_job_id && agentJobIds.includes(payload.new.available_job_id)) {
              fetchActiveSigns();
            }
          }
        )
        .subscribe();

      const installationCompletionsChannel = supabase
        .channel('active-signs-completions')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'installation_completions'
          },
          (payload) => {
            console.log('Active signs: Installation completions change detected:', payload);
            fetchActiveSigns();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(availableJobsChannel);
        supabase.removeChannel(acceptedJobsChannel);
        supabase.removeChannel(installationCompletionsChannel);
      };
    }
  }, [currentUser?.id]);

  const fetchActiveSigns = async () => {
    if (!currentUser?.id) return;
    
    try {
      setLoading(true);
      
      // Get agent's available jobs to filter by
      const { data: agentJobs } = await supabase
        .from('available_jobs')
        .select('id')
        .eq('agent_id', currentUser.id);

      const agentJobIds = agentJobs?.map(job => job.id) || [];

      // Get completed installation jobs for this agent's orders
      const { data: activeJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .not('available_job_id', 'is', null)
        .eq('status', 'completed')
        .eq('order_type', 'installation')
        .order('completed_at', { ascending: false });

      // Filter to only include this agent's jobs
      const agentActiveJobs = activeJobs?.filter(job => 
        job.available_job_id && agentJobIds.includes(job.available_job_id)
      ) || [];

      // Get ALL removal jobs (not just completed) to track removal statuses
      const { data: allRemovalJobs } = await supabase
        .from('available_jobs')
        .select('*')
        .eq('agent_id', currentUser.id)
        .eq('order_type', 'removal');

      // Get accepted removal jobs with their statuses
      const { data: acceptedRemovalJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('order_type', 'removal');

      // Check for completed removal jobs to filter out removed signs
      const { data: completedRemovalJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('status', 'completed')
        .eq('order_type', 'removal');

      // Filter out signs that have been completely removed
      const stillActiveSigns = agentActiveJobs.filter(installJob => {
        // Check if there's a completed removal job for this sign
        const hasCompletedRemoval = completedRemovalJobs?.some(removalJob => 
          removalJob.special_instructions?.includes(`ORIGINAL_JOB_ID:${installJob.id}`) ||
          (removalJob.property_address === installJob.property_address && 
           removalJob.sign_type === installJob.sign_type)
        );
        return !hasCompletedRemoval;
      });

      // Check for replacement requests for each job
      const { data: allAvailableJobs } = await supabase
        .from('available_jobs')
        .select('property_address, special_instructions')
        .eq('agent_id', currentUser.id)
        .like('special_instructions', '%REPLACEMENT JOB%');

      const replacementRequests = new Set(
        allAvailableJobs?.map(job => job.property_address) || []
      );

      // Add status information for each sign including removal status
      const jobsWithStatus = stillActiveSigns.map(job => {
        // Find related removal job if exists
        const relatedRemovalJob = allRemovalJobs?.find(removalJob => 
          removalJob.special_instructions?.includes(`ORIGINAL_JOB_ID:${job.id}`) ||
          (removalJob.property_address === job.property_address && 
           removalJob.sign_type === job.sign_type)
        );

        let removalStatus = null;
        let removedDate = null;

        if (relatedRemovalJob) {
          // Find accepted removal job
          const acceptedRemoval = acceptedRemovalJobs?.find(aj => 
            aj.available_job_id === relatedRemovalJob.id
          );

          if (acceptedRemoval) {
            // Map database status to display status for removal jobs
            switch (acceptedRemoval.status) {
              case 'available':
                removalStatus = 'removal pending';
                break;
              case 'pending':
                removalStatus = 'removal pending';
                break;
              case 'claimed':
                removalStatus = 'removal claimed';
                break;
              case 'scheduled':
                removalStatus = 'removal claimed';
                break;
              case 'in_progress':
                removalStatus = 'removal started';
                break;
              case 'completed':
                removalStatus = 'removed';
                removedDate = acceptedRemoval.completed_at;
                break;
              default:
                removalStatus = 'removal pending';
            }
          } else {
            // Removal job created but not yet claimed
            removalStatus = 'removal pending';
          }
        }

        return {
          ...job,
          hasReplacementRequested: job.installation_notes?.includes("LOST") && 
                                   replacementRequests.has(job.property_address),
          removalStatus,
          removedDate
        };
      });

      setActiveSigns(jobsWithStatus);
    } catch (error) {
      console.error('Error fetching active signs:', error);
      toast({
        title: "Error",
        description: "Failed to fetch active signs. Please refresh the page.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Mock inventory data for replacement
  const inventory: SignInventory[] = [
    {
      id: "INV-001",
      signType: "For Sale",
      quantity: 12,
      location: "Main Office Storage",
      inStorage: 8,
      inUse: 4,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-002", 
      signType: "Sold",
      quantity: 8,
      location: "Main Office Storage",
      inStorage: 3,
      inUse: 4,
      lost: 1,
      damaged: 0
    },
    {
      id: "INV-003",
      signType: "Open House",
      quantity: 3,
      location: "Main Office Storage",
      inStorage: 2,
      inUse: 1,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-004",
      signType: "Under Contract",
      quantity: 5,
      location: "Main Office Storage",
      inStorage: 3,
      inUse: 2,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-005",
      signType: "Coming Soon",
      quantity: 2,
      location: "Main Office Storage",
      inStorage: 1,
      inUse: 1,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-006",
      signType: "Reduced",
      quantity: 1,
      location: "Main Office Storage",
      inStorage: 0,
      inUse: 1,
      lost: 0,
      damaged: 0
    }
  ];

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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Active": 
      case "active": 
        return "bg-green-100 text-green-800";
      case "removal pending": 
        return "bg-yellow-100 text-yellow-800";
      case "removal claimed": 
        return "bg-blue-100 text-blue-800";
      case "removal started": 
        return "bg-purple-100 text-purple-800";
      case "removed": 
        return "bg-gray-100 text-gray-800";
      case "lost": 
        return "bg-red-100 text-red-800";
      case "damaged": 
        return "bg-orange-100 text-orange-800";
      default: 
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getDaysInstalled = (installDate: Date) => {
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - installDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const handleReportLost = (sign: any) => {
    setSelectedLostSign(sign);
    setIsLostModalOpen(true);
  };

  const handlePostDown = async (sign: any) => {
    try {
      // Find the original installer using the new database function
      const { data: originalInstallerId, error: installerError } = await supabase
        .rpc('get_original_installer_for_property', {
          p_property_address: sign.property_address,
          p_sign_type: sign.sign_type
        });

      if (installerError || !originalInstallerId) {
        toast({
          title: "Error",
          description: "Could not find the original installer for this sign. Please contact support.",
          variant: "destructive"
        });
        return;
      }

      // Create removal job in available_jobs with original installer tracking
      const { error } = await supabase
        .from('available_jobs')
        .insert({
          agent_id: currentUser.id,
          property_address: sign.property_address,
          sign_type: sign.sign_type,
          order_type: 'removal',
          priority: 'normal',
          estimated_time: 30,
          payment_amount: 75, // Standard removal fee
          deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
          agent_name: currentUser.name || 'Agent',
          agent_company: currentUser.company || '',
          special_instructions: `Post removal request - Original installer should handle this removal`,
          status: 'available',
          original_installer_id: originalInstallerId, // Track who should handle this
          territory_zip_codes: null // Will be set by territory logic if needed
        });

      if (error) throw error;

      toast({
        title: "Post Down Request Created",
        description: "A removal request has been created for the original installer.",
      });

      // Refresh the signs list to show updated status
      fetchActiveSigns();
    } catch (error) {
      console.error('Error creating post down request:', error);
      toast({
        title: "Error",
        description: "Failed to create post down request. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleViewSign = (sign: any) => {
    // Create a mock order object for the OrderDetailModal
    const orderForModal = {
      id: sign.available_job_id,
      propertyAddress: sign.property_address,
      signType: sign.sign_type,
      orderType: sign.order_type,
      status: sign.status,
      specialInstructions: sign.special_instructions
    };
    setSelectedSign(orderForModal);
    setIsViewModalOpen(true);
  };

  const handleReplace = (signId: string, replacementType: string) => {
    console.log(`Replacing sign ${signId} with ${replacementType}`);
    toast({
      title: "Sign Replacement Ordered",
      description: `A replacement ${replacementType} sign has been ordered for installation.`,
    });
    setShowLostSignHandler(null);
  };

  const handleMarkLost = (signId: string) => {
    console.log(`Marking sign ${signId} as lost`);
    toast({
      title: "Sign Marked as Lost",
      description: "The sign has been marked as lost and removed from active inventory.",
    });
    setShowLostSignHandler(null);
  };

  const lostSigns = activeSigns.filter(sign => sign.installation_notes?.includes("lost"));
  const activeSigns_filtered = activeSigns.filter(sign => !sign.installation_notes?.includes("lost"));

  return (
    <div className="space-y-6">
      {/* Lost Sign Handler */}
      {showLostSignHandler && (
        <LostSignHandler
          deployedSign={{
            id: showLostSignHandler.id,
            signInventoryId: showLostSignHandler.signInventoryId || "",
            propertyAddress: showLostSignHandler.propertyAddress,
            signType: showLostSignHandler.signType,
            deployedDate: showLostSignHandler.installDate,
            status: "lost",
            agentId: showLostSignHandler.agentId,
            propertySignId: showLostSignHandler.id
          }}
          onReplace={handleReplace}
          onMarkLost={handleMarkLost}
          availableInventory={inventory}
        />
      )}

      {/* Lost Signs Alert */}
      {lostSigns.length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-center">
              <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
              <div>
                <h3 className="font-medium text-red-800">Signs Reported as Lost</h3>
                <p className="text-sm text-red-700">
                  {lostSigns.length} sign(s) have been reported as lost and need replacement from inventory.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-lg border-0">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
            <MapPin className="w-5 h-5 mr-2" />
            SignPostUp - Completed Installs ({activeSigns_filtered.length})
            {lostSigns.length > 0 && (
              <Badge className="ml-2 bg-red-100 text-red-800">
                {lostSigns.length} Lost
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Property Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Install Date</TableHead>
                  <TableHead>Days Active</TableHead>
                  <TableHead>Sign ID</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      Loading active signs...
                    </TableCell>
                  </TableRow>
                ) : activeSigns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                      No active signs found
                    </TableCell>
                  </TableRow>
                ) : (
                  activeSigns.map((sign) => {
                    const isLost = sign.installation_notes?.includes("lost");
                    const installDate = new Date(sign.scheduled_date || sign.accepted_at);
                    
                    return (
                      <TableRow key={sign.id} className={isLost ? "bg-red-50 border-red-200" : ""}>
                        <TableCell className="font-medium">
                          <div className="flex items-center">
                            <MapPin className="w-4 h-4 mr-2 text-gray-400" />
                            {sign.property_address}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(sign.removalStatus || sign.status)}>
                            {sign.removalStatus || (sign.status === "completed" ? "Active" : 
                             sign.status === "in_progress" ? "In Progress" :
                             sign.status === "scheduled" ? "Scheduled" : 
                             "Pending")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                            {formatDate(installDate)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm font-medium">
                            {getDaysInstalled(installDate)} days
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Package className="w-4 h-4 mr-1 text-gray-400" />
                            <span className="text-xs text-gray-600 font-mono">
                              {sign.job_id}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewSign(sign)}
                              className="border-blue-300 text-blue-600 hover:bg-blue-50"
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              View
                            </Button>
                            
                            {!isLost ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleReportLost(sign)}
                                  disabled={reportingLost === sign.id}
                                  className="border-orange-300 text-orange-600 hover:bg-orange-50"
                                >
                                  <AlertTriangle className="w-4 h-4 mr-1" />
                                  {reportingLost === sign.id ? "Reporting..." : "Report Lost"}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handlePostDown(sign)}
                                  disabled={!!sign.removalStatus}
                                  className="border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Construction className="w-4 h-4 mr-1" />
                                  {sign.removalStatus ? "Post Down Requested" : "Post Down"}
                                </Button>
                              </>
                            ) : (
                              sign.hasReplacementRequested ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled
                                  className="border-purple-300 text-purple-600 cursor-not-allowed"
                                >
                                  <Package className="w-4 h-4 mr-1" />
                                  Replacement Requested
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleReportLost(sign)}
                                  className="border-green-300 text-green-600 hover:bg-green-50"
                                >
                                  <Package className="w-4 h-4 mr-1" />
                                  Replace
                                </Button>
                              )
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Enhanced Quick Stats */}
      {/* <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">
              {activeSigns_filtered.filter(s => s.sign_type === "For Sale").length}
            </div>
            <div className="text-sm text-gray-600">For Sale Signs</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-purple-600">
              {activeSigns_filtered.filter(s => s.sign_type === "For Rent").length}
            </div>
            <div className="text-sm text-gray-600">For Rent Signs</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">
              {activeSigns_filtered.filter(s => s.status === "completed").length}
            </div>
            <div className="text-sm text-gray-600">Completed</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-red-600">
              {lostSigns.length}
            </div>
            <div className="text-sm text-gray-600">Lost/Missing</div>
          </CardContent>
        </Card>
      </div> */}

      {/* View Modal */}
      <OrderDetailModal
        isOpen={isViewModalOpen}
        onClose={() => {
          setIsViewModalOpen(false);
          setSelectedSign(null);
        }}
        order={selectedSign}
      />

      {/* Report Lost Modal */}
      <ReportLostModal
        isOpen={isLostModalOpen}
        onClose={() => {
          setIsLostModalOpen(false);
          setSelectedLostSign(null);
        }}
        activeSign={selectedLostSign}
        onReportComplete={() => {
          fetchActiveSigns();
        }}
      />
    </div>
  );
};

export default ActiveSigns;
