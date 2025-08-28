import { useState, useEffect } from "react";
import { User } from "@/types/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MapPin, Clock, DollarSign, Calendar, Camera, CheckCircle, Trash2, Menu, User as UserIcon, LogOut, ChevronDown, BarChart3 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { RouteOptimization } from "./RouteOptimization";
import { JobOpportunitiesMap } from "../../jobs/JobOpportunitiesMap";
import { UpcomingJobs } from "./UpcomingJobs";
import TodaysScheduleNew from "./TodaysScheduleNew";
import PriorityAlertsSection from "./PriorityAlertsSection";
import InstallerPerformanceMetrics from "./InstallerPerformanceMetrics";
import UrgentJobsAccordion from "./UrgentJobsAccordion";
import DoneJobs from "./DoneJobs";
import DeactivatedAccountModal from "./DeactivatedAccountModal";
import ProfileDialog from "@/components/profile/ProfileDialog";
import { Profile, useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { RemovalRequests } from "./RemovalRequests";


interface DashboardProps {
  user: User;
  onLogout: () => void;
}

interface Job {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  deadline: string;
  status: string;
  installer_payment_rate: number;
  installation_notes?: string;
  distance: number;
  estimated_time: number;
  scheduled_date?: string;
}

interface CompletionPhoto {
  url: string;
  caption?: string;
}

const SimplifiedInstallerDashboard = ({ user, onLogout }: DashboardProps) => {
  const { profile } = useAuth();
  const isMobile = useIsMobile();
  const [showProfileDialog, setShowProfileDialog] = useState(false);
  const [assignedJobs, setAssignedJobs] = useState<Job[]>([]);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [jobStatus, setJobStatus] = useState<'start' | 'in-progress' | 'photo' | 'completed'>('start');
  const [photos, setPhotos] = useState<CompletionPhoto[]>([]);
  const [completionNotes, setCompletionNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [isAccountActive, setIsAccountActive] = useState(true);
  const [checkingAccountStatus, setCheckingAccountStatus] = useState(true);
  const [activeTab, setActiveTab] = useState("today");
  const [showPerformanceModal, setShowPerformanceModal] = useState(false);
  const [dashboardStats, setDashboardStats] = useState({
    todaysJobs: 0,
    upcomingJobs: 0,
    weeklyEarnings: 0,
    totalDistance: 0,
    totalJobsThisMonth: 0
  });

  const handleProfileUpdate = (updatedProfile: Profile) => {
    // Profile updated successfully
  };

  useEffect(() => {
    checkAccountStatus();
    fetchAssignedJobs();
    fetchDashboardStats();
  }, [user.id]);

  const checkAccountStatus = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('is_active')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      
      setIsAccountActive(data?.is_active ?? true);
    } catch (error) {
      console.error('Error checking account status:', error);
      // Default to active if we can't check
      setIsAccountActive(true);
    } finally {
      setCheckingAccountStatus(false);
    }
  };

  const fetchAssignedJobs = async () => {
    const { data, error } = await supabase
      .from('accepted_jobs')
      .select('*')
      .eq('assigned_installer', user.id)
      .neq('status', 'completed')
      .order('deadline', { ascending: true });

    if (!error && data) {
      setAssignedJobs(data);
    }
  };

  const fetchDashboardStats = async () => {
    const { data, error } = await supabase
      .rpc('get_installer_dashboard_stats', { installer_user_id: user.id });

    if (!error && data && data.length > 0) {
      const stats = data[0];
      setDashboardStats({
        todaysJobs: Number(stats.todays_jobs) || 0,
        upcomingJobs: Number(stats.upcoming_jobs) || 0,
        weeklyEarnings: Number(stats.weekly_earnings) || 0,
        totalDistance: Number(stats.total_distance) || 0,
        totalJobsThisMonth: Number(stats.total_jobs_this_month) || 0
      });
    }
  };

  const handleStartJob = async (job: Job) => {
    setSelectedJob(job);
    setJobStatus('in-progress');
    
    // Update job status to in_progress
    const { error } = await supabase
      .from('accepted_jobs')
      .update({ status: 'in_progress' })
      .eq('id', job.id);
    
    if (error) {
      toast.error("Failed to start job");
    } else {
      toast.success("Job started successfully");
      fetchAssignedJobs();
    }
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const url = e.target?.result as string;
          setPhotos(prev => [...prev, { url }]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const handleCompleteJob = async () => {
    if (!selectedJob || photos.length === 0) {
      toast.error("Please upload at least one completion photo");
      return;
    }

    setLoading(true);

    try {
      // Update job status
      const { error: jobError } = await supabase
        .from('accepted_jobs')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString()
        })
        .eq('id', selectedJob.id);

      if (jobError) throw jobError;

      // Insert completion record
      const { error: completionError } = await supabase
        .from('installation_completions')
        .insert({
          job_id: selectedJob.id,
          installer_id: user.id,
          completed_at: new Date().toISOString(),
          photos: JSON.stringify(photos),
          installer_notes: completionNotes
        });

      if (completionError) throw completionError;

      toast.success("Job completed successfully!");
      setJobStatus('completed');
      setSelectedJob(null);
      setPhotos([]);
      setCompletionNotes("");
      fetchAssignedJobs();
      fetchDashboardStats(); // Refresh stats after completion
      
    } catch (error) {
      toast.error("Failed to complete job");
    } finally {
      setLoading(false);
    }
  };

  const handleMissingSignReport = (jobDetails: any) => {
    // For now, just show a toast - this could be expanded to open a modal
    toast.success(`Issue reported for ${jobDetails.propertyAddress}`);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'normal': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  const todaysJobs = assignedJobs.filter(job => {
    if (!job.scheduled_date) return false;
    const jobDate = new Date(job.scheduled_date).toDateString();
    const today = new Date().toDateString();
    return jobDate === today;
  });

  const upcomingJobs = assignedJobs.filter(job => {
    if (!job.scheduled_date) return true; // Unscheduled jobs
    const jobDate = new Date(job.scheduled_date);
    const today = new Date();
    return jobDate > today;
  });

  const tabOptions = [
    { value: "today", label: "Today's Schedule" },
    { value: "upcoming", label: "Upcoming Jobs" },
    { value: "route", label: "Route Optimizer" },
    { value: "post-up", label: "Post Up Requests" },
    { value: "post-down", label: "Post Down Requests" },
    { value: "done", label: "Done Jobs" }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border">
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
                  <h1 className="text-lg font-semibold text-foreground">{user.name.split(' ')[0]}</h1>
                  <p className="text-xs text-muted-foreground">Installer</p>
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
                    <DropdownMenuItem onClick={() => setShowPerformanceModal(true)}>
                      <BarChart3 className="mr-2 h-4 w-4" />
                      <span>Performance</span>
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
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground">SignPostDash Installer</h1>
                <p className="text-muted-foreground">Welcome back, {user.name}</p>
              </div>
              <div className="flex items-center space-x-2">
                <NotificationBell />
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
                <Button variant="outline" onClick={onLogout}>
                  Sign Out
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Profile Dialog for Mobile */}
      {showProfileDialog && (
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

      {/* Performance Modal for Mobile */}
      {isMobile && showPerformanceModal && (
        <Dialog open={showPerformanceModal} onOpenChange={setShowPerformanceModal}>
          <DialogContent className="w-[95vw] max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Performance Metrics
              </DialogTitle>
            </DialogHeader>
            <div className="mt-4">
              <InstallerPerformanceMetrics userId={user.id} />
            </div>
          </DialogContent>
        </Dialog>
      )}

      <div className="p-4 md:p-6">
        {/* Priority Alerts Section */}
        <div className={isMobile ? "mb-3" : "mb-6"}>
          <PriorityAlertsSection 
            userId={user.id} 
            onJobScheduled={() => {
              fetchAssignedJobs();
            }}
          />
        </div>

        {/* Urgent Jobs Section */}
        <div className={isMobile ? "mb-3" : "mb-6"}>
          <UrgentJobsAccordion 
            userId={user.id} 
            onJobClaimed={() => {
              fetchAssignedJobs();
              fetchDashboardStats();
            }}
          />
        </div>

        {/* Performance Metrics - Only show on desktop */}
        {!isMobile && (
          <div className="mb-6">
            <InstallerPerformanceMetrics userId={user.id} />
          </div>
        )}

        {/* Job Workflow Modal */}
        {selectedJob && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
              <div className="p-6">
                {jobStatus === 'in-progress' && (
                  <div className="text-center space-y-4">
                    <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                      <MapPin className="w-10 h-10 text-blue-600" />
                    </div>
                    <h3 className="text-xl font-semibold">Installation in Progress</h3>
                    <div className="text-left bg-gray-50 p-4 rounded-lg">
                      <p><strong>Address:</strong> {selectedJob.property_address}</p>
                      <p><strong>Sign Type:</strong> {selectedJob.sign_type}</p>
                      <p><strong>Order:</strong> {selectedJob.order_type}</p>
                      {selectedJob.installation_notes && (
                        <p><strong>Notes:</strong> {selectedJob.installation_notes}</p>
                      )}
                    </div>
                    <Button 
                      onClick={() => setJobStatus('photo')}
                      className="w-full bg-green-600 hover:bg-green-700"
                    >
                      Complete Installation
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setSelectedJob(null);
                        setJobStatus('start');
                      }}
                      className="w-full"
                    >
                      Cancel
                    </Button>
                  </div>
                )}

                {jobStatus === 'photo' && (
                  <div className="space-y-4">
                    <div className="text-center">
                      <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Camera className="w-10 h-10 text-green-600" />
                      </div>
                      <h3 className="text-xl font-semibold">Upload Completion Photos</h3>
                      <p className="text-gray-600">Please upload at least one photo of the completed installation</p>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="photos">Completion Photos *</Label>
                        <Input
                          id="photos"
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handlePhotoUpload}
                          className="mt-1"
                        />
                      </div>

                      {photos.length > 0 && (
                        <div className="grid grid-cols-2 gap-4">
                          {photos.map((photo, index) => (
                            <img
                              key={index}
                              src={photo.url}
                              alt={`Completion photo ${index + 1}`}
                              className="w-full h-32 object-cover rounded-lg border"
                            />
                          ))}
                        </div>
                      )}

                      <div>
                        <Label htmlFor="notes">Additional Notes (Optional)</Label>
                        <Textarea
                          id="notes"
                          placeholder="Any additional notes about the installation..."
                          value={completionNotes}
                          onChange={(e) => setCompletionNotes(e.target.value)}
                        />
                      </div>

                      <div className="flex space-x-3">
                        <Button 
                          onClick={handleCompleteJob}
                          disabled={photos.length === 0 || loading}
                          className="flex-1 bg-green-600 hover:bg-green-700"
                        >
                          {loading ? "Submitting..." : "Submit Completion"}
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={() => setJobStatus('in-progress')}
                          className="flex-1"
                        >
                          Back
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {jobStatus === 'completed' && (
                  <div className="text-center space-y-4">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                      <CheckCircle className="w-10 h-10 text-green-600" />
                    </div>
                    <h3 className="text-xl font-semibold">Installation Completed!</h3>
                    <p className="text-gray-600">Thank you for completing the installation. Payment will be processed soon.</p>
                    <Button 
                      onClick={() => {
                        setSelectedJob(null);
                        setJobStatus('start');
                      }}
                      className="w-full"
                    >
                      Close
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Statistics Cards */}
        <div className={isMobile ? "grid grid-cols-2 gap-3 mb-6" : "grid grid-cols-1 md:grid-cols-4 gap-6 mb-8"}>
          <Card>
            <CardContent className={isMobile ? "p-4" : "p-6"}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`font-medium text-muted-foreground ${isMobile ? "text-xs" : "text-sm"}`}>Today's Jobs</p>
                  <p className={`font-bold text-foreground ${isMobile ? "text-xl" : "text-3xl"}`}>{dashboardStats.todaysJobs}</p>
                </div>
                <Calendar className={`text-blue-600 ${isMobile ? "w-6 h-6" : "w-8 h-8"}`} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className={isMobile ? "p-4" : "p-6"}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`font-medium text-muted-foreground ${isMobile ? "text-xs" : "text-sm"}`}>Upcoming Jobs</p>
                  <p className={`font-bold text-foreground ${isMobile ? "text-xl" : "text-3xl"}`}>{dashboardStats.upcomingJobs}</p>
                </div>
                <Clock className={`text-green-600 ${isMobile ? "w-6 h-6" : "w-8 h-8"}`} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className={isMobile ? "p-4" : "p-6"}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`font-medium text-muted-foreground ${isMobile ? "text-xs" : "text-sm"}`}>Week's Earnings</p>
                  <p className={`font-bold text-foreground ${isMobile ? "text-lg" : "text-3xl"}`}>
                    ${dashboardStats.weeklyEarnings.toFixed(2)}
                  </p>
                </div>
                <DollarSign className={`text-yellow-600 ${isMobile ? "w-6 h-6" : "w-8 h-8"}`} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className={isMobile ? "p-4" : "p-6"}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`font-medium text-muted-foreground ${isMobile ? "text-xs" : "text-sm"}`}>Total Distance</p>
                  <p className={`font-bold text-foreground ${isMobile ? "text-lg" : "text-3xl"}`}>
                    {dashboardStats.totalDistance.toFixed(1)} mi
                  </p>
                </div>
                <MapPin className={`text-red-600 ${isMobile ? "w-6 h-6" : "w-8 h-8"}`} />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Job Lists */}
        {isMobile ? (
          /* Mobile: Tab Select Dropdown */
          <div className="space-y-4">
            <Select value={activeTab} onValueChange={setActiveTab}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select view" />
              </SelectTrigger>
              <SelectContent className="bg-popover border border-border shadow-md z-50">
                {tabOptions.map((option) => (
                  <SelectItem 
                    key={option.value} 
                    value={option.value}
                    className="focus:bg-accent focus:text-accent-foreground"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Tab Content */}
            <div className="space-y-4">
              {activeTab === "today" && (
                <TodaysScheduleNew 
                  onMissingSignReport={handleMissingSignReport}
                />
              )}
              {activeTab === "upcoming" && (
                <UpcomingJobs />
              )}
              {activeTab === "route" && <RouteOptimization />}
              {activeTab === "post-up" && (
                <JobOpportunitiesMap />
              )}
              {activeTab === "post-down" && <RemovalRequests />}
              {activeTab === "done" && <DoneJobs />}
            </div>
          </div>
        ) : (
          /* Desktop: Original Tabs */
          <Tabs defaultValue="today" className="w-full">
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="today">Today's Schedule</TabsTrigger>
              <TabsTrigger value="upcoming">Upcoming Jobs</TabsTrigger>
              <TabsTrigger value="route">Route Optimizer</TabsTrigger>
              <TabsTrigger value="opportunities">Post Up Requests</TabsTrigger>
              <TabsTrigger value="removals">Post Down Requests</TabsTrigger>
              <TabsTrigger value="done">Done Jobs</TabsTrigger>
            </TabsList>

            <TabsContent value="today" className="space-y-4">
              <TodaysScheduleNew 
                onMissingSignReport={handleMissingSignReport}
              />
            </TabsContent>

            <TabsContent value="upcoming" className="space-y-4">
              <UpcomingJobs />
            </TabsContent>

            <TabsContent value="route" className="space-y-4">
              <RouteOptimization />
            </TabsContent>

            <TabsContent value="opportunities" className="space-y-4">
              <JobOpportunitiesMap />
            </TabsContent>

            <TabsContent value="removals" className="space-y-4">
              <RemovalRequests />
            </TabsContent>

            <TabsContent value="done" className="space-y-4">
              <DoneJobs />
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Deactivated Account Modal */}
      <DeactivatedAccountModal 
        isOpen={!checkingAccountStatus && !isAccountActive}
        onLogout={onLogout}
      />
    </div>
  );
};

export default SimplifiedInstallerDashboard;