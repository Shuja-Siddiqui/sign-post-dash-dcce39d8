
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, Home, Package, Clock, CheckCircle, Calendar, MapPin, Menu, User as UserIcon, LogOut, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { User } from "@/types/auth";
import ProfileDialog from "@/components/profile/ProfileDialog";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { Profile, useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { SignOrder, PropertySign, SignInventory } from "@/types/sign";
import SignOrderForm from "./SignOrderForm";
import OrderHistory from "./OrderHistory";
import ActiveSigns from "./ActiveSigns";
import SignInventoryView from "./SignInventoryView";
import NewOrders from "./NewOrders";
import SignPostDown from "./SignPostDown";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface AgentDashboardProps {
  user: User;
  onLogout: () => void;
}

const AgentDashboard = ({ user, onLogout }: AgentDashboardProps) => {
  const { profile } = useAuth();
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderType, setOrderType] = useState<"installation" | "removal">("installation");
  const [activeTab, setActiveTab] = useState("overview");
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [showProfileDialog, setShowProfileDialog] = useState(false);

  const handleProfileUpdate = (updatedProfile: Profile) => {
    // Profile updated successfully
  };

  const [stats, setStats] = useState([
    { label: "Pending Jobs", value: "0", color: "from-yellow-400 to-yellow-600", icon: Clock },
    { label: "Post Up", value: "0", color: "from-blue-400 to-blue-600", icon: Home },
    { label: "Post Down", value: "0", color: "from-green-400 to-green-600", icon: CheckCircle },
    { label: "Signs in Storage", value: "0", color: "from-purple-400 to-purple-600", icon: Package }
  ]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  useEffect(() => {
    if (user?.id) {
      // Initial data fetch
      fetchDashboardStats();
      fetchRecentActivity();
      
      // Set up comprehensive real-time subscriptions
      const availableJobsChannel = supabase
        .channel('agent-available-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'available_jobs',
            filter: `agent_id=eq.${user.id}`
          },
          (payload) => {
            console.log('Available jobs change detected:', payload);
            fetchDashboardStats();
            fetchRecentActivity();
          }
        )
        .subscribe();

      const acceptedJobsChannel = supabase
        .channel('agent-accepted-jobs')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs'
          },
          async (payload) => {
            console.log('Accepted jobs change detected:', payload);
            // Check if this change affects this agent's jobs
            const { data: agentJobs } = await supabase
              .from('available_jobs')
              .select('id')
              .eq('agent_id', user.id);
            
            const agentJobIds = agentJobs?.map(job => job.id) || [];
            
            // If the change involves this agent's jobs, refresh data
            if (payload.new && 'available_job_id' in payload.new && payload.new.available_job_id && agentJobIds.includes(payload.new.available_job_id)) {
              fetchDashboardStats();
              fetchRecentActivity();
            }
          }
        )
        .subscribe();

      const installationCompletionsChannel = supabase
        .channel('agent-installation-completions')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'installation_completions'
          },
          (payload) => {
            console.log('Installation completions change detected:', payload);
            fetchDashboardStats();
            fetchRecentActivity();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(availableJobsChannel);
        supabase.removeChannel(acceptedJobsChannel);
        supabase.removeChannel(installationCompletionsChannel);
      };
    }
  }, [user.id]);

  const fetchDashboardStats = async () => {
    try {
      // Get agent's available jobs to filter by
      const { data: agentAvailableJobs } = await supabase
        .from('available_jobs')
        .select('id, order_type, status')
        .eq('agent_id', user.id);

      const agentJobIds = agentAvailableJobs?.map(job => job.id) || [];

      // Get completed installation jobs for this agent's orders
      const { data: installationJobs } = await supabase
        .from('accepted_jobs')
        .select('id, status, available_job_id, order_type, completed_at, property_address, sign_type, special_instructions')
        .in('available_job_id', agentJobIds)
        .eq('status', 'completed')
        .eq('order_type', 'installation');

      // Get completed removal jobs to filter out removed signs  
      const { data: completedRemovalJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('status', 'completed')
        .eq('order_type', 'removal');

      // Filter out signs that have been completely removed (same logic as ActiveSigns component)
      const activeSigns = installationJobs?.filter(installJob => {
        // Check if there's a completed removal job for this sign
        const hasCompletedRemoval = completedRemovalJobs?.some(removalJob => 
          removalJob.special_instructions?.includes(`ORIGINAL_JOB_ID:${installJob.id}`) ||
          (removalJob.property_address === installJob.property_address && 
           removalJob.sign_type === installJob.sign_type)
        );
        return !hasCompletedRemoval;
      }) || [];

      // Pending Orders: Only available jobs that are NOT completed and NOT claimed/in_progress
      const pendingOrders = agentAvailableJobs?.filter(job => 
        job.status === 'available' // Only count jobs that are still available (not claimed, completed, etc.)
      ) || [];

      // Get accepted jobs that aren't completed yet (but don't double count)
      const { data: pendingAcceptedJobs } = await supabase
        .from('accepted_jobs')
        .select('id, status, available_job_id')
        .in('available_job_id', agentJobIds)
        .in('status', ['pending', 'claimed', 'scheduled', 'in_progress']); // Only actively pending statuses

      const totalPendingOrders = pendingOrders.length + (pendingAcceptedJobs?.length || 0);

      // Post Down: All completed removal jobs for this agent
      const { data: agentCompletedRemovalJobs } = await supabase
        .from('accepted_jobs')
        .select('id, status, available_job_id, completed_at')
        .in('available_job_id', agentJobIds)
        .eq('status', 'completed')
        .eq('order_type', 'removal');

      setStats([
        { label: "Pending Jobs", value: totalPendingOrders.toString(), color: "from-yellow-400 to-yellow-600", icon: Clock },
        { label: "Post Up", value: activeSigns.length.toString(), color: "from-blue-400 to-blue-600", icon: Home },
        { label: "Post Down", value: (agentCompletedRemovalJobs?.length || 0).toString(), color: "from-green-400 to-green-600", icon: CheckCircle },
        { label: "Signs in Storage", value: "0", color: "from-purple-400 to-purple-600", icon: Package }
      ]);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    }
  };

  const fetchRecentActivity = async () => {
    try {
      // Get last 24 hours range
      const twentyFourHoursAgo = new Date();
      twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

      // Get agent's available jobs to filter by
      const { data: agentJobs } = await supabase
        .from('available_jobs')
        .select('id, order_type')
        .eq('agent_id', user.id);

      const agentJobIds = agentJobs?.map(job => job.id) || [];
      const agentJobsMap = new Map(agentJobs?.map(job => [job.id, job.order_type]) || []);

      // Get recent activity for this agent's jobs (last 24 hours)
      const { data: recentActivity } = await supabase
        .from('accepted_jobs')
        .select('property_address, status, updated_at, available_job_id, order_type')
        .not('available_job_id', 'is', null)
        .gte('updated_at', twentyFourHoursAgo.toISOString())
        .order('updated_at', { ascending: false })
        .limit(10);

      // Filter to only include this agent's jobs
      const agentRecentActivity = recentActivity?.filter(job => 
        job.available_job_id && agentJobIds.includes(job.available_job_id)
      ) || [];

      const activity = agentRecentActivity.map(job => {
        const orderType = agentJobsMap.get(job.available_job_id) || job.order_type;
        const isInstallation = orderType === 'installation';
        const isRemoval = orderType === 'removal';
        
        let statusText = '';
        let activityType = job.status;

        if (job.status === 'scheduled') {
          statusText = isInstallation ? 'Post Installation Scheduled' : 'Sign Removal Scheduled';
        } else if (job.status === 'completed') {
          statusText = isInstallation ? 'Post Installed' : 'Post Removed';
          activityType = isInstallation ? 'post_up' : 'post_down';
        } else if (job.status === 'in_progress') {
          statusText = isInstallation ? 'Post Installation In Progress' : 'Sign Removal In Progress';
        } else if (job.status === 'pending') {
          statusText = isInstallation ? 'Installation Job Accepted' : 'Removal Job Accepted';
        } else {
          statusText = 'Status Updated';
        }

        const updatedAt = new Date(job.updated_at);
        const now = new Date();
        const diffInHours = Math.floor((now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60));
        
        let timeText = '';
        if (diffInHours >= 1) {
          timeText = `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
        } else {
          const diffInMinutes = Math.floor((now.getTime() - updatedAt.getTime()) / (1000 * 60));
          timeText = diffInMinutes <= 1 ? 'Just now' : `${diffInMinutes} minutes ago`;
        }

        return {
          property: job.property_address,
          status: statusText,
          time: timeText,
          type: activityType
        };
      });

      setRecentActivity(activity);
    } catch (error) {
      console.error('Error fetching recent activity:', error);
    }
  };

  const recentActivityMock = [
    { property: "890 SW 8th St", status: "Installation Complete", time: "1 day ago", type: "completed" },
    { property: "2345 Coral Way", status: "Removal Requested", time: "2 days ago", type: "removal" }
  ];

  const handleNewOrder = (type: "installation" | "removal" = "installation") => {
    setOrderType(type);
    setShowOrderForm(true);
  };

  const handleOrderSubmit = async (orderData: any) => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('User not authenticated');

      // Calculate payment based on order type and priority
      const baseRate = orderData.orderType === 'installation' ? 75 : 50;
      const priorityMultiplier = orderData.urgency === 'urgent' ? 1.5 : 1;
      const paymentAmount = Math.round(baseRate * priorityMultiplier);

      // Create deadline (3 days from now for normal, 1 day for urgent)
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + (orderData.urgency === 'urgent' ? 1 : 3));

      // Get coordinates from the sign order form
      const coordinates = orderData.coordinates || null;

      // Extract zip code from address - look for last 5 digits that aren't street numbers
      // Try multiple patterns to handle various address formats
      let zipCode = '33101'; // Default Miami zip
      
      // Pattern 1: After state abbreviation (e.g., ", FL 33157")
      let zipMatch = orderData.propertyAddress.match(/,\s*[A-Z]{2}\s+(\d{5})(?:-\d{4})?/);
      if (zipMatch) {
        zipCode = zipMatch[1];
      } else {
        // Pattern 2: Last 5 digits in the address (avoid street numbers by looking after comma)
        const addressParts = orderData.propertyAddress.split(',');
        for (let i = addressParts.length - 1; i >= 0; i--) {
          const match = addressParts[i].match(/\b(\d{5})(?:-\d{4})?\b/);
          if (match) {
            zipCode = match[1];
            break;
          }
        }
      }

      const { error } = await supabase
        .from('available_jobs')
        .insert({
          agent_id: userData.user.id,
          agent_name: user.name,
          agent_company: user.company,
          property_address: orderData.propertyAddress,
          coordinates: coordinates,
          sign_type: orderData.signType === 'for_sale' ? 'For Sale' : 'For Rent',
          order_type: orderData.orderType,
          number_of_posts: orderData.numberOfPosts || 1,
          estimated_time: orderData.orderType === 'installation' ? 45 : 30,
          payment_amount: paymentAmount,
          priority: orderData.urgency === 'urgent' ? 'high' : 'normal',
          deadline: deadline.toISOString(),
          special_instructions: orderData.specialInstructions,
          sign_placements: orderData.signPlacements || [],
          territory_zip_codes: [zipCode],
          riders: orderData.riders || []
        });

      if (error) throw error;

      setShowOrderForm(false);
      toast({
        title: "Order Submitted!",
        description: `Your ${orderData.orderType} request has been posted and is now available to installers in your area.`,
      });
      
      // Data will automatically refresh via real-time subscriptions
    } catch (error) {
      console.error('Error submitting order:', error);
      toast({
        title: "Error",
        description: "Failed to submit order. Please try again.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          {isMobile ? (
            /* Mobile Header Layout */
            <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Avatar className="h-8 w-8">
                <AvatarImage src={profile?.avatar_url || undefined} alt={user.name} />
                <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
              </Avatar>
                <div>
                  <h1 className="text-lg font-semibold text-gray-900">{user.name.split(' ')[0]}</h1>
                  <p className="text-xs text-gray-600">{user.company}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <NotificationBell />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon">
                      <Menu className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => setShowProfileDialog(true)}>
                      <UserIcon className="mr-2 h-4 w-4" />
                      <span>Profile</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleNewOrder("installation")}>
                      <Plus className="mr-2 h-4 w-4" />
                      <span>New Order</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onLogout}>
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Sign Out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ) : (
            /* Desktop Header Layout */
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
               <Avatar className="h-10 w-10">
                <AvatarImage src={profile?.avatar_url || undefined} alt={user.name} />
                <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
              </Avatar>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900">Welcome back, {user.name.split(' ')[0]}!</h1>
                  <p className="text-sm text-gray-600">{user.company}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <NotificationBell />
                {!isMobile && (
                  <ProfileDialog
                    profile={profile || {
                      id: '',
                      user_id: user.id,
                      name: user.name,
                      company: user.company,
                      phone: user.phone,
                      role: user.role,
                      avatar_url: null,
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString()
                    }}
                    onProfileUpdate={handleProfileUpdate}
                  />
                )}
                <Button 
                  onClick={() => handleNewOrder("installation")}
                  className="bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  New Order
                </Button>
                <Button 
                  onClick={onLogout}
                  variant="outline"
                  className="border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  Sign Out
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          {isMobile ? (
            /* Mobile: Dropdown Select */
            <div className="w-full">
              <Select value={activeTab} onValueChange={setActiveTab}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select section">
                    {activeTab === "overview" && "Overview"}
                    {activeTab === "new-orders" && "New Jobs"}
                    {activeTab === "signs" && "Sign Post Up"}
                    {activeTab === "signpostdown" && "Sign Post Down"}
                    {activeTab === "inventory" && "Sign Manager"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="overview">Overview</SelectItem>
                  <SelectItem value="new-orders">New Jobs</SelectItem>
                  <SelectItem value="signs">Sign Post Up</SelectItem>
                  <SelectItem value="signpostdown">Sign Post Down</SelectItem>
                  <SelectItem value="inventory">Sign Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            /* Desktop: Regular Tabs */
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="new-orders">New Jobs</TabsTrigger>
              <TabsTrigger value="signs">Sign Post Up</TabsTrigger>
              <TabsTrigger value="signpostdown">Sign Post Down</TabsTrigger>
              <TabsTrigger value="inventory">Sign Manager</TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="overview" className="space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {stats.map((stat, index) => {
                const IconComponent = stat.icon;
                return (
                  <Card key={index} className="overflow-hidden border-0 shadow-lg">
                    <CardContent className="p-0">
                      <div className={`bg-gradient-to-r ${stat.color} p-4 text-white`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-2xl font-bold">{stat.value}</div>
                            <div className="text-sm opacity-90">{stat.label}</div>
                          </div>
                          <IconComponent className="w-8 h-8 opacity-80" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Quick Actions & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Quick Actions */}
              <Card className="shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
                    <Calendar className="w-5 h-5 mr-2" />
                    Quick Actions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button 
                    onClick={() => handleNewOrder("installation")}
                    className="w-full bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Request Post Installation
                  </Button>
                  <Button 
                    onClick={() => handleNewOrder("removal")}
                    variant="outline" 
                    className="w-full border-red-300 text-red-600 hover:bg-red-50"
                  >
                    <MapPin className="w-4 h-4 mr-2" />
                    Schedule Sign Removal
                  </Button>
                  <Button 
                    onClick={() => setActiveTab("signs")}
                    variant="outline" 
                    className="w-full border-blue-300 text-blue-600 hover:bg-blue-50"
                  >
                    <Home className="w-4 h-4 mr-2" />
                    View Active Signs
                  </Button>
                  <Button 
                    onClick={() => setActiveTab("inventory")}
                    variant="outline" 
                    className="w-full border-purple-300 text-purple-600 hover:bg-purple-50"
                  >
                    <Package className="w-4 h-4 mr-2" />
                    Check Inventory
                  </Button>
                </CardContent>
              </Card>

              {/* Recent Activity */}
              <Card className="shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
                    <Clock className="w-5 h-5 mr-2" />
                    Recent Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                      <div className="space-y-4 max-h-48 overflow-y-auto">
                        {recentActivity.length > 0 ? recentActivity.map((activity, index) => (
                          <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center space-x-3">
                              <div className={`w-2 h-2 rounded-full ${
                                activity.type === 'post_up' ? 'bg-green-500' :
                                activity.type === 'post_down' ? 'bg-red-500' :
                                activity.type === 'completed' ? 'bg-green-500' :
                                activity.type === 'scheduled' ? 'bg-blue-500' :
                                activity.type === 'in_progress' ? 'bg-orange-500' : 'bg-yellow-500'
                              }`} />
                              <div>
                                <div className="font-medium text-gray-900">{activity.property}</div>
                                <div className="text-sm text-gray-600">{activity.status}</div>
                              </div>
                            </div>
                            <div className="text-xs text-gray-500">{activity.time}</div>
                          </div>
                        )) : (
                          <div className="text-center py-6 text-gray-500">
                            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p>No recent activity</p>
                          </div>
                        )}
                      </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="new-orders">
            <NewOrders />
          </TabsContent>

          <TabsContent value="signs">
            <ActiveSigns user={user} />
          </TabsContent>

          <TabsContent value="signpostdown">
            <SignPostDown />
          </TabsContent>

          <TabsContent value="inventory">
            <SignInventoryView />
          </TabsContent>

          {/* <TabsContent value="orders">
            <OrderHistory />
          </TabsContent> */}
        </Tabs>
      </div>

      {/* Order Form Modal */}
      {showOrderForm && (
        <SignOrderForm 
          onSubmit={handleOrderSubmit}
          onCancel={() => setShowOrderForm(false)}
          orderType={orderType}
        />
      )}

      {/* Mobile Profile Dialog */}
      {isMobile && (
        <ProfileDialog
          open={showProfileDialog}
          onOpenChange={setShowProfileDialog}
          profile={profile || {
            id: '',
            user_id: user.id,
            name: user.name,
            company: user.company,
            phone: user.phone,
            role: user.role,
            avatar_url: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }}
          onProfileUpdate={handleProfileUpdate}
        />
      )}
    </div>
  );
};

export default AgentDashboard;
