import { useState, useEffect } from "react";
import { User } from "@/types/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProfileDialog from "@/components/profile/ProfileDialog";
import { Profile, useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import AdminTodaysJobs from "./AdminTodaysJobs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, MapPin, Calendar, DollarSign, Settings, CheckCircle, Package, Phone, Mail, UserIcon, Menu, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import JobDetailsModal from "@/components/dashboard/JobDetailsModal";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";

import TerritoryManager from "../../territory/TerritoryManager";
import AdminTerritoryManager from "../../territory/AdminTerritoryManager";
import AdminPerformanceDashboard from "./AdminPerformanceDashboard";
import PaymentManagement from "@/components/payments/PaymentManagement";
import InstallerManagement from "./InstallerManagement";
import DashboardHeader from "../DashboardHeader";

interface AdminDashboardProps {
  user: User;
  onLogout: () => void;
}

interface Installer {
  id: string;
  user_id: string;
  name: string;
  email?: string;
  phone?: string;
  service_territories: string[];
  is_active: boolean;
  contractor_id?: string;
  avatar_url?: string;
}

interface Job {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  deadline: string;
  status: string;
  agent_name: string;
  agent_company: string;
  assigned_installer?: string;
  user_id?: string; // For self-claimed jobs
  installer_payment_rate?: number;
  signpostdash_fee?: number;
  payment_amount: number;
  estimated_time: number;
  distance?: number;
  completed_at?: string;
  installation_notes?: string;
  special_instructions?: string;
  riders?: string[];
  // Add agent_id for available_jobs compatibility
  agent_id?: string;
  // Add missing fields with defaults
  coordinates?: any;
  number_of_posts?: number;
  sign_placements?: any;
  territory_zip_codes?: string[];
  created_at?: string;
  updated_at?: string;
  scheduled_date?: string;
}

interface Territory {
  id: string;
  name: string;
  description: string;
  zip_codes: string[];
  is_active: boolean;
}

const AdminDashboard = ({ user, onLogout }: AdminDashboardProps) => {
  const { profile } = useAuth();
  const isMobile = useIsMobile();
  const [showProfileDialog, setShowProfileDialog] = useState(false);
  const [activeMainTab, setActiveMainTab] = useState("all-jobs");
  const [activeJobsTab, setActiveJobsTab] = useState("todays-jobs");
  const [activeTab, setActiveTab] = useState("overview");
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [unassignedJobs, setUnassignedJobs] = useState<Job[]>([]);
  const [acceptedJobs, setAcceptedJobs] = useState<Job[]>([]);
  const [completedJobs, setCompletedJobs] = useState<Job[]>([]);
  const [unclaimedJobs, setUnclaimedJobs] = useState<Job[]>([]);
  const [detailsJob, setDetailsJob] = useState<Job | null>(null);
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [serviceAreasCount, setServiceAreasCount] = useState<number>(0);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [selectedInstaller, setSelectedInstaller] = useState<string>("");
  const [paymentRate, setPaymentRate] = useState<string>("");
  const [contactModalInstaller, setContactModalInstaller] = useState<Installer | null>(null);
  const [reassignJob, setReassignJob] = useState<Job | null>(null);
  const [viewPhotosJob, setViewPhotosJob] = useState<Job | null>(null);
  const [jobPhotos, setJobPhotos] = useState<any[]>([]);

  const handleProfileUpdate = (updatedProfile: Profile) => {
    // Profile updated successfully
  };

  useEffect(() => {
    fetchInstallers();
    fetchUnassignedJobs();
    fetchAcceptedJobs();
    fetchCompletedJobs();
    fetchTerritories();
    fetchServiceAreasCount();

    // Set up real-time subscriptions
    const acceptedJobsSubscription = supabase
      .channel('admin-accepted-jobs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'accepted_jobs' }, () => {
        fetchUnassignedJobs();
        fetchAcceptedJobs();
        fetchCompletedJobs();
      })
      .subscribe();

    const availableJobsSubscription = supabase
      .channel('admin-available-jobs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'available_jobs' }, () => {
        fetchUnassignedJobs();
      })
      .subscribe();

    const profilesSubscription = supabase
      .channel('admin-profiles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        fetchInstallers();
      })
      .subscribe();

    const territoriesSubscription = supabase
      .channel('admin-territories')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'territories' }, () => {
        fetchTerritories();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(acceptedJobsSubscription);
      supabase.removeChannel(availableJobsSubscription);
      supabase.removeChannel(profilesSubscription);
      supabase.removeChannel(territoriesSubscription);
    };
  }, []);

  // Helper function to extract zip code from address
  const extractZipCode = (address: string): string | null => {
    const zipMatch = address.match(/\b\d{5}(?:-\d{4})?\b/);
    return zipMatch ? zipMatch[0].split('-')[0] : null;
  };

  // Helper function to check if a job is covered by any installer's territory
  const isJobCoveredByInstaller = async (job: Job): Promise<boolean> => {
    const jobZipCode = extractZipCode(job.property_address);
    if (!jobZipCode) return false;
    
    // Check if any installer has a territory that includes this zip code
    const { data: installerTerritories, error } = await supabase
      .from('installer_territories')
      .select(`
        territories!inner(zip_codes, is_active)
      `)
      .eq('territories.is_active', true);
    
    if (error || !installerTerritories) return false;
    
    return installerTerritories.some(it => 
      it.territories?.zip_codes?.includes(jobZipCode)
    );
  };

  const fetchInstallers = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'installer');

    console.log('Admin Dashboard - Fetched installers:', data, 'Error:', error);
    if (!error && data) {
      setInstallers(data);
      console.log('Admin Dashboard - Active installers count:', data.filter(i => i.is_active).length);
    }
  };

  const fetchUnassignedJobs = async () => {
    const { data, error } = await supabase
      .from('available_jobs')
      .select('*')
      .eq('status', 'available')
      .order('priority', { ascending: false })
      .order('deadline', { ascending: true });

    if (!error && data) {
      // Process jobs to ensure proper riders format
      const processedJobs = data.map(job => ({
        ...job,
        riders: Array.isArray(job.riders) ? job.riders.map(r => String(r)) : (job.riders ? [String(job.riders)] : [])
      }));

      // Separate jobs based on installer coverage
      const coveredJobs = [];
      const unclaimedJobs = [];
      
      for (const job of processedJobs) {
        const isCovered = await isJobCoveredByInstaller(job);
        if (isCovered) {
          coveredJobs.push(job);
        } else {
          unclaimedJobs.push(job);
        }
      }
      
      setUnassignedJobs(coveredJobs);
      setUnclaimedJobs(unclaimedJobs);
    }
  };

  const fetchAcceptedJobs = async () => {
    const { data, error } = await supabase
      .from('accepted_jobs')
      .select('*')
      .in('status', ['accepted', 'assigned', 'in_progress', 'scheduled', 'claimed', 'pending'])
      .order('deadline', { ascending: true });

    if (!error && data) {
      // Process jobs to ensure proper riders format
      const processedJobs = data.map(job => ({
        ...job,
        riders: Array.isArray(job.riders) ? job.riders.map(r => String(r)) : (job.riders ? [String(job.riders)] : [])
      }));
      setAcceptedJobs(processedJobs);
    }
  };

  const fetchCompletedJobs = async () => {
    const { data, error } = await supabase
      .from('accepted_jobs')
      .select(`
        *,
        installation_completions(*)
      `)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false });

    if (!error && data) {
      // Process jobs to ensure proper riders format
      const processedJobs = data.map(job => ({
        ...job,
        riders: Array.isArray(job.riders) ? job.riders.map(r => String(r)) : (job.riders ? [String(job.riders)] : [])
      }));
      setCompletedJobs(processedJobs);
    }
  };

  const fetchTerritories = async () => {
    const { data, error } = await supabase
      .from('territories')
      .select('*')
      .eq('is_active', true);

    if (!error && data) {
      setTerritories(data);
      // Re-fetch and categorize jobs after territories are loaded
      if (data.length > 0) {
        fetchUnassignedJobs();
      }
    }
  };

  const fetchServiceAreasCount = async () => {
    const { data, error } = await supabase
      .from('us_counties')
      .select('state_code');

    if (!error && data) {
      // Get unique state codes
      const uniqueStates = new Set(data.map(county => county.state_code));
      setServiceAreasCount(uniqueStates.size);
    }
  };

  const assignJobToInstaller = async () => {
    if (!selectedJob || !selectedInstaller || !paymentRate) {
      toast.error("Please fill in all fields");
      return;
    }

    const signpostdashFee = selectedJob.payment_amount - parseFloat(paymentRate);

    // Step 1: Insert into accepted_jobs
    const { error: insertError } = await supabase
      .from('accepted_jobs')
      .insert({
        user_id: selectedInstaller,
        job_id: selectedJob.id,
        property_address: selectedJob.property_address,
        sign_type: selectedJob.sign_type,
        order_type: selectedJob.order_type,
        priority: selectedJob.priority,
        deadline: selectedJob.deadline,
        agent_name: selectedJob.agent_name,
        agent_company: selectedJob.agent_company,
        payment_amount: selectedJob.payment_amount,
        estimated_time: selectedJob.estimated_time,
        distance: selectedJob.distance || 0,
             coordinates: selectedJob.coordinates,
             special_instructions: selectedJob.special_instructions,
             assigned_installer: selectedInstaller,
             installer_payment_rate: parseFloat(paymentRate),
             signpostdash_fee: signpostdashFee,
             status: 'pending',
             available_job_id: selectedJob.id,
             riders: selectedJob.riders || []
      });

    if (insertError) {
      toast.error("Failed to assign job");
      return;
    }

    // Step 2: Update available_jobs status to claimed
    const { error: updateError } = await supabase
      .from('available_jobs')
      .update({ status: 'claimed' })
      .eq('id', selectedJob.id);

    if (updateError) {
      toast.error("Failed to update job status");
      return;
    }

    toast.success("Job assigned successfully");
    setSelectedJob(null);
    setSelectedInstaller("");
    setPaymentRate("");
    fetchUnassignedJobs();
    fetchAcceptedJobs();
  };

  const getInstallersByTerritory = (jobAddress: string) => {
    // This is simplified - in reality you'd geocode the address and match territories
    return installers.filter(installer => installer.is_active);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'normal': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  const handleReassignJob = (job: Job) => {
    setReassignJob(job);
    setSelectedJob(job);
    setSelectedInstaller("");
    setPaymentRate("");
  };

  const handleAssignJob = async () => {
    console.log('Assignment attempt:', { selectedJob, selectedInstaller, paymentRate });
    
    if (!selectedJob || !selectedInstaller) {
      console.error('Missing required fields:', { selectedJob: !!selectedJob, selectedInstaller: !!selectedInstaller });
      toast.error("Please select an installer");
      return;
    }

    try {
      // For reassignment, update the existing accepted job
      if (reassignJob) {
        const currentDate = new Date();
        const jobDeadline = new Date(reassignJob.deadline);
        const isOverdue = jobDeadline < currentDate;
        
        // If job is overdue, set deadline to today
        const newDeadline = isOverdue ? currentDate.toISOString() : reassignJob.deadline;
        
        const { error } = await supabase
          .from('accepted_jobs')
          .update({
            user_id: selectedInstaller,
            assigned_installer: selectedInstaller,
            deadline: newDeadline,
            updated_at: new Date().toISOString()
          })
          .eq('id', reassignJob.id);

        if (error) throw error;
        
        // Create notification for the installer
        const { error: notificationError } = await supabase
          .from('notifications')
          .insert({
            user_id: selectedInstaller,
            type: 'job_reassigned',
            title: 'Job Reassigned to You',
            message: `You have been assigned a ${isOverdue ? 'priority overdue ' : ''}job at ${reassignJob.property_address}`,
            reference_id: reassignJob.id,
            reference_type: 'accepted_job',
            data: {
              property_address: reassignJob.property_address,
              sign_type: reassignJob.sign_type,
              order_type: reassignJob.order_type,
              priority: reassignJob.priority,
              payment_amount: reassignJob.payment_amount,
              deadline: newDeadline,
              is_overdue: isOverdue
            }
          });

        if (notificationError) {
          console.error('Error creating notification:', notificationError);
        }
        
        toast.success(`Job ${isOverdue ? 'reassigned as priority overdue' : 'reassigned successfully'}`);
      } else {
        // For new assignment, insert new accepted job
        const { error: insertError } = await supabase
          .from('accepted_jobs')
          .insert({
            job_id: selectedJob.id,
            user_id: selectedInstaller,
            assigned_installer: selectedInstaller,
            property_address: selectedJob.property_address,
            sign_type: selectedJob.sign_type,
            order_type: selectedJob.order_type,
            priority: selectedJob.priority,
            payment_amount: Number(paymentRate) || selectedJob.payment_amount,
            estimated_time: selectedJob.estimated_time,
            distance: selectedJob.distance || 0, // Default to 0 if null
            deadline: selectedJob.deadline,
            agent_name: selectedJob.agent_name,
            agent_company: selectedJob.agent_company,
           coordinates: selectedJob.coordinates,
           special_instructions: selectedJob.special_instructions,
           available_job_id: selectedJob.id,
           status: 'claimed',
           riders: selectedJob.riders || []
          });

        if (insertError) throw insertError;
        
        // Update the available job status to claimed
        const { error: updateError } = await supabase
          .from('available_jobs')
          .update({ 
            status: 'claimed',
            updated_at: new Date().toISOString()
          })
          .eq('id', selectedJob.id);

        if (updateError) {
          console.error('Error updating available job status:', updateError);
          // Don't throw here as the job was already inserted successfully
        }

        // Create notification for the installer
        const { error: notificationError } = await supabase
          .from('notifications')
          .insert({
            user_id: selectedInstaller,
            type: 'job_assigned',
            title: 'New Job Assigned',
            message: `You have been assigned a ${selectedJob.sign_type} ${selectedJob.order_type} job at ${selectedJob.property_address}`,
            reference_id: selectedJob.id,
            reference_type: 'accepted_job',
            data: {
              property_address: selectedJob.property_address,
              sign_type: selectedJob.sign_type,
              order_type: selectedJob.order_type,
              priority: selectedJob.priority,
              payment_amount: Number(paymentRate) || selectedJob.payment_amount,
              deadline: selectedJob.deadline
            }
          });

        if (notificationError) {
          console.error('Error creating notification:', notificationError);
        }
        
        toast.success("Job assigned successfully");
      }

      // Refresh data
      fetchUnassignedJobs();
      fetchAcceptedJobs();
      fetchInstallers();
      
      // Close modal
      setSelectedJob(null);
      setReassignJob(null);
      setSelectedInstaller("");
      setPaymentRate("");
    } catch (error) {
      console.error('Error assigning job:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      toast.error(`Failed to assign job: ${error.message || 'Unknown error'}`);
    }
  };

  const handleViewPhotos = async (job: Job) => {
    setViewPhotosJob(job);
    
    // Fetch photos from installation_completions table
    const { data, error } = await supabase
      .from('installation_completions')
      .select('photos, installer_notes')
      .eq('job_id', job.id)
      .single();
    
    if (!error && data) {
      const photosArray = Array.isArray(data.photos) ? data.photos : [];
      setJobPhotos(photosArray);
    } else {
      setJobPhotos([]);
      toast.error("Could not load photos for this job");
    }
  };

  const handleGenerateReport = (job: Job) => {
    const assignedInstaller = installers.find(i => i.user_id === (job.assigned_installer || job.user_id));
    const reportContent = `
Installation Report - ${job.property_address}

Job Details:
- Address: ${job.property_address}
- Sign Type: ${job.sign_type}
- Order Type: ${job.order_type}
- Priority: ${job.priority}
- Payment Amount: $${job.payment_amount}
- Estimated Time: ${job.estimated_time} minutes

Agent Information:
- Name: ${job.agent_name}
- Company: ${job.agent_company}

Installer Information:
- Name: ${assignedInstaller?.name || 'Unknown'}
- Email: ${assignedInstaller?.email || 'N/A'}
- Phone: ${assignedInstaller?.phone || 'N/A'}

Installation Details:
- Completed Date: ${job.completed_at ? new Date(job.completed_at).toLocaleDateString() : 'N/A'}
- Installation Notes: ${job.installation_notes || 'No notes provided'}

Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}
`;

    // Create and download the report
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Installation_Report_${job.property_address.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    
    toast.success("Report generated successfully");
  };

  return (
    <div className="min-h-screen bg-gray-50">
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
                  <p className="text-xs text-muted-foreground">Admin</p>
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
                <h1 className="text-xl sm:text-2xl font-bold text-foreground">SignPostDash Admin</h1>
                <p className="text-muted-foreground">Master Installation Management</p>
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

      {/* Mobile Profile Dialog */}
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
        open={showProfileDialog}
        onOpenChange={(open) => setShowProfileDialog(open)}
        showTrigger={false}
      />

      <div className="p-6">
        {/* Assignment Modal */}
        {selectedJob && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full">
              <div className="p-6">
                <h3 className="text-xl font-semibold mb-4">
                  {reassignJob ? 'Reassign Job to Installer' : 'Assign Job to Installer'}
                </h3>
                
                <div className="bg-gray-50 p-4 rounded-lg mb-4">
                  <h4 className="font-medium">Job Details</h4>
                  <p><strong>Address:</strong> {selectedJob.property_address}</p>
                  <p><strong>Sign Type:</strong> {selectedJob.sign_type}</p>
                  <p><strong>Agent:</strong> {selectedJob.agent_name} ({selectedJob.agent_company})</p>
                  <p><strong>Total Payment:</strong> ${selectedJob.payment_amount}</p>
                  <p><strong>Estimated Time:</strong> {selectedJob.estimated_time} minutes</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="installer">Select Installer</Label>
                    <Select value={selectedInstaller} onValueChange={setSelectedInstaller}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose an installer" />
                      </SelectTrigger>
                      <SelectContent>
                        {getInstallersByTerritory(selectedJob.property_address).map(installer => (
                          <SelectItem key={installer.id} value={installer.user_id}>
                            {installer.name} - {installer.service_territories.length} territories
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {!reassignJob && (
                    <div>
                      <Label htmlFor="payment">Installer Payment Rate</Label>
                      <Input
                        id="payment"
                        type="number"
                        step="0.01"
                        placeholder="Enter payment amount"
                        value={paymentRate}
                        onChange={(e) => setPaymentRate(e.target.value)}
                      />
                      {paymentRate && (
                        <p className="text-sm text-gray-600 mt-1">
                          SignPostDash Fee: ${(selectedJob.payment_amount - parseFloat(paymentRate || "0")).toFixed(2)}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex space-x-3">
                    <Button onClick={handleAssignJob} className="flex-1">
                      {reassignJob ? 'Reassign Job' : 'Assign Job'}
                    </Button>
                    <Button variant="outline" onClick={() => setSelectedJob(null)} className="flex-1">
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Statistics Cards */}
        <div className={`grid gap-4 mb-8 ${isMobile ? 'grid-cols-3' : 'grid-cols-1 md:grid-cols-3 gap-6'}`}>
          <Card>
            <CardContent className={`${isMobile ? 'p-3' : 'p-6'}`}>
              {isMobile ? (
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <p className="text-lg font-bold text-gray-900">
                      {installers.filter(i => i.is_active).length}
                    </p>
                    <Users className="w-5 h-5 text-blue-600" />
                  </div>
                  <p className="text-xs font-medium text-gray-600">Active Installers</p>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Active Installers</p>
                    <p className="text-3xl font-bold text-gray-900">
                      {installers.filter(i => i.is_active).length}
                    </p>
                  </div>
                  <Users className="w-8 h-8 text-blue-600" />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className={`${isMobile ? 'p-3' : 'p-6'}`}>
              {isMobile ? (
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <p className="text-lg font-bold text-gray-900">
                      ${completedJobs.reduce((sum, job) => sum + job.payment_amount, 0).toFixed(0)}
                    </p>
                    <DollarSign className="w-5 h-5 text-green-600" />
                  </div>
                  <p className="text-xs font-medium text-gray-600">Total Revenue</p>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                    <p className="text-3xl font-bold text-gray-900">
                      ${completedJobs.reduce((sum, job) => sum + job.payment_amount, 0).toFixed(2)}
                    </p>
                  </div>
                  <DollarSign className="w-8 h-8 text-green-600" />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className={`${isMobile ? 'p-3' : 'p-6'}`}>
              {isMobile ? (
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <p className="text-lg font-bold text-gray-900">{serviceAreasCount}</p>
                    <MapPin className="w-5 h-5 text-purple-600" />
                  </div>
                  <p className="text-xs font-medium text-gray-600">Service Areas</p>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Service Areas</p>
                    <p className="text-3xl font-bold text-gray-900">{serviceAreasCount}</p>
                  </div>
                  <MapPin className="w-8 h-8 text-purple-600" />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={activeMainTab} onValueChange={setActiveMainTab} className="w-full">
          {isMobile ? (
            <div className="mb-4">
              <Select value={activeMainTab} onValueChange={setActiveMainTab}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all-jobs">All Jobs</SelectItem>
                  <SelectItem value="installer-management">Installer Management</SelectItem>
                  <SelectItem value="territories">Territory Management</SelectItem>
                  <SelectItem value="admin-territories">Admin Territory Setup</SelectItem>
                  <SelectItem value="performance">Performance Monitor</SelectItem>
                  <SelectItem value="payments">Payments</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="all-jobs">ALL JOBS</TabsTrigger>
              <TabsTrigger value="installer-management">Installer Management</TabsTrigger>
              <TabsTrigger value="territories">Territory Management</TabsTrigger>
              <TabsTrigger value="admin-territories">Admin Territory Setup</TabsTrigger>
              <TabsTrigger value="performance">Performance Monitor</TabsTrigger>
              <TabsTrigger value="payments">Payments</TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="all-jobs" className="space-y-4">
            <Tabs value={activeJobsTab} onValueChange={setActiveJobsTab} className="w-full">
              {isMobile ? (
                <div className="mb-4">
                  <Select value={activeJobsTab} onValueChange={setActiveJobsTab}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select job category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todays-jobs">Today's Jobs</SelectItem>
                      <SelectItem value="pending-orders">Available Jobs (Pending)</SelectItem>
                      <SelectItem value="accepted-jobs">Accepted Jobs</SelectItem>
                      <SelectItem value="unclaimed">
                        Unclaimed
                        {unclaimedJobs.length > 0 && ` (${unclaimedJobs.length})`}
                      </SelectItem>
                      <SelectItem value="post-up">Post Up</SelectItem>
                      <SelectItem value="post-down">Post Down</SelectItem>
                      <SelectItem value="inventory-manager">Inventory Manager</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <TabsList className="grid w-full grid-cols-7">
                  <TabsTrigger value="todays-jobs">Today's Jobs</TabsTrigger>
                  <TabsTrigger value="pending-orders">Available Jobs<small>(Pending)</small></TabsTrigger>
                  <TabsTrigger value="accepted-jobs">Accepted Jobs</TabsTrigger>
                  <TabsTrigger value="unclaimed" className="relative">
                    Unclaimed
                    {unclaimedJobs.length > 0 && (
                      <Badge variant="destructive" className="ml-1 h-4 w-4 rounded-full p-0 text-xs">
                        {unclaimedJobs.length}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="post-up">Post Up</TabsTrigger>
                  <TabsTrigger value="post-down">Post Down</TabsTrigger>
                  <TabsTrigger value="inventory-manager">Inventory Manager</TabsTrigger>
                </TabsList>
              )}

              <TabsContent value="todays-jobs" className="space-y-4">
                <AdminTodaysJobs
                  installers={installers}
                  onAssignJob={(job) => setSelectedJob(job)}
                  onReassignJob={handleReassignJob}
                  onViewPhotos={handleViewPhotos}
                  onViewDetails={(job) => setDetailsJob(job)}
                  getPriorityColor={getPriorityColor}
                />
              </TabsContent>

              <TabsContent value="pending-orders" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Pending Orders</CardTitle>
                    <p className="text-xs text-gray-600">Orders waiting to be claimed by installers</p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {unassignedJobs.length === 0 ? (
                        <p className="text-gray-500 text-center py-8">No pending orders</p>
                      ) : (
                        unassignedJobs.map(job => (
                          <div key={job.id} className={`border rounded-lg ${isMobile ? 'p-3' : 'p-4'} hover:shadow-md transition-shadow`}>
                            {isMobile ? (
                              /* Mobile Layout */
                              <div className="space-y-3">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-sm truncate">{job.property_address}</h3>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      <Badge variant={getPriorityColor(job.priority)} className="text-xs">
                                        {job.priority}
                                      </Badge>
                                    </div>
                                  </div>
                                  <div className="text-right ml-2">
                                    <p className="font-semibold text-green-600 text-sm">${job.payment_amount}</p>
                                    <p className="text-xs text-gray-500">{job.estimated_time}min</p>
                                  </div>
                                </div>
                                
                                <div className="text-xs text-gray-600">
                                  {job.sign_type} • {job.order_type}
                                </div>
                                
                                {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    <span className="text-xs text-gray-500">Riders:</span>
                                    {job.riders.map((rider, index) => (
                                      <Badge key={index} variant="outline" className="text-xs">
                                        {rider}
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                                
                                <div className="flex justify-between items-center pt-2 border-t">
                                  <div className="text-xs text-gray-600 truncate flex-1">
                                    {job.agent_name}
                                  </div>
                                  <div className="flex gap-1 ml-2">
                                    <Button 
                                      onClick={() => setDetailsJob(job)}
                                      size="sm"
                                      variant="outline"
                                      className="text-xs px-2 py-1 h-7"
                                    >
                                      Details
                                    </Button>
                                    <Button 
                                      onClick={() => setSelectedJob(job)}
                                      size="sm"
                                      className="text-xs px-2 py-1 h-7"
                                    >
                                      Assign
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              /* Desktop Layout */
                              <>
                                <div className="flex justify-between items-start mb-3">
                                  <div className="flex-1">
                                    <h3 className="font-semibold">{job.property_address}</h3>
                                       <div className="flex items-center space-x-4 mt-2">
                                         <Badge variant={getPriorityColor(job.priority)}>
                                           {job.priority} priority
                                         </Badge>
                                         <span className="text-sm text-gray-600">
                                           {job.sign_type} • {job.order_type}
                                         </span>
                                       </div>
                                       {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                         <div className="flex flex-wrap gap-1 mt-2">
                                           <span className="text-xs text-gray-500">Riders:</span>
                                           {job.riders.map((rider, index) => (
                                             <Badge key={index} variant="outline" className="text-xs">
                                               {rider}
                                             </Badge>
                                           ))}
                                         </div>
                                       )}
                                  </div>
                                  <div className="text-right">
                                    <p className="font-semibold text-green-600">${job.payment_amount}</p>
                                     <p className="text-sm text-gray-500">
                                       {job.estimated_time} min • {job.distance ? job.distance.toFixed(1) : 'N/A'} mi
                                     </p>
                                  </div>
                                </div>
                                
                                 <div className="flex justify-between items-center">
                                   <div className="text-sm text-gray-600">
                                     Agent: {job.agent_name} ({job.agent_company})
                                   </div>
                                   <div className="flex space-x-2">
                                     <Button 
                                       onClick={() => setDetailsJob(job)}
                                       size="sm"
                                       variant="outline"
                                     >
                                       View Details
                                     </Button>
                                     <Button 
                                       onClick={() => setSelectedJob(job)}
                                       size="sm"
                                     >
                                       Assign
                                     </Button>
                                   </div>
                                 </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="accepted-jobs" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Accepted Jobs</CardTitle>
                    <p className="text-xs text-gray-600">Jobs that have been claimed and are in progress</p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {acceptedJobs.length === 0 ? (
                        <p className="text-gray-500 text-center py-8">No accepted jobs</p>
                      ) : (
                        acceptedJobs.map(job => {
                          const assignedInstaller = installers.find(i => i.user_id === (job.assigned_installer || job.user_id));
                          return (
                            <div key={job.id} className={`border rounded-lg ${isMobile ? 'p-3' : 'p-4'} hover:shadow-md transition-shadow bg-blue-50`}>
                              {isMobile ? (
                                /* Mobile Layout */
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                      <h3 className="font-semibold text-sm truncate">{job.property_address}</h3>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        <Badge variant="secondary" className="text-xs">{job.status.toUpperCase()}</Badge>
                                        <Badge variant={getPriorityColor(job.priority)} className="text-xs">
                                          {job.priority}
                                        </Badge>
                                      </div>
                                    </div>
                                    <div className="text-right ml-2">
                                      <p className="font-semibold text-green-600 text-sm">${job.payment_amount}</p>
                                      <p className="text-xs text-gray-500">{job.estimated_time}min</p>
                                    </div>
                                  </div>
                                  
                                  <div className="text-xs text-gray-600">
                                    {job.sign_type} • {job.order_type}
                                  </div>
                                  
                                  {assignedInstaller ? (
                                    <Badge variant="outline" className="text-xs">
                                      {assignedInstaller.name}
                                    </Badge>
                                  ) : (
                                    <Badge variant="destructive" className="text-xs">
                                      Unassigned
                                    </Badge>
                                  )}
                                  
                                  {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      <span className="text-xs text-gray-500">Riders:</span>
                                      {job.riders.map((rider, index) => (
                                        <Badge key={index} variant="outline" className="text-xs">
                                          {rider}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                  
                                   <div className="flex justify-between items-center pt-2 border-t">
                                     <div className="text-xs text-gray-600 truncate flex-1">
                                       {job.agent_name}
                                     </div>
                                     <div className="flex gap-1 ml-2">
                                       <Button 
                                         onClick={() => setDetailsJob(job)}
                                         size="sm"
                                         variant="outline"
                                         className="text-xs px-2 py-1 h-7"
                                       >
                                         Details
                                       </Button>
                                       {assignedInstaller && (
                                         <Button 
                                           variant="outline" 
                                           size="sm"
                                           onClick={() => setContactModalInstaller(assignedInstaller)}
                                           className="text-xs px-2 py-1 h-7"
                                         >
                                           Contact
                                         </Button>
                                       )}
                                     </div>
                                   </div>
                                </div>
                              ) : (
                                /* Desktop Layout */
                                <>
                                  <div className="flex justify-between items-start mb-3">
                                    <div className="flex-1">
                                      <div className="flex items-center space-x-2 mb-2">
                                        <Badge variant="secondary">{job.status.toUpperCase()}</Badge>
                                        {assignedInstaller ? (
                                          <Badge variant="outline">
                                            Installer: {assignedInstaller.name}
                                          </Badge>
                                        ) : (
                                          <Badge variant="destructive">
                                            Installer: Unassigned
                                          </Badge>
                                        )}
                                      </div>
                                      <h3 className="font-semibold">{job.property_address}</h3>
                                       <div className="flex items-center space-x-4 mt-2">
                                         <Badge variant={getPriorityColor(job.priority)}>
                                           {job.priority} priority
                                         </Badge>
                                         <span className="text-sm text-gray-600">
                                           {job.sign_type} • {job.order_type}
                                         </span>
                                       </div>
                                       {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                         <div className="flex flex-wrap gap-1 mt-2">
                                           <span className="text-xs text-gray-500">Riders:</span>
                                           {job.riders.map((rider, index) => (
                                             <Badge key={index} variant="outline" className="text-xs">
                                               {rider}
                                             </Badge>
                                           ))}
                                         </div>
                                       )}
                                    </div>
                                    <div className="text-right">
                                      <p className="font-semibold text-green-600">${job.payment_amount}</p>
                                       <p className="text-sm text-gray-500">
                                         {job.estimated_time} min • {job.distance ? job.distance.toFixed(1) : 'N/A'} mi
                                       </p>
                                    </div>
                                  </div>
                                  
                                   <div className="flex justify-between items-center">
                                     <div className="text-sm text-gray-600">
                                       Agent: {job.agent_name} ({job.agent_company})
                                     </div>
                                      <div className="space-x-2">
                                        <Button 
                                          onClick={() => setDetailsJob(job)}
                                          size="sm"
                                          variant="outline"
                                        >
                                          View Details
                                        </Button>
                                        {assignedInstaller && (
                                          <Button 
                                            variant="outline" 
                                            size="sm"
                                            onClick={() => setContactModalInstaller(assignedInstaller)}
                                          >
                                            Contact Installer
                                          </Button>
                                        )}
                                      </div>
                                   </div>
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="post-up" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2 text-lg">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span>Post Up - Completed Installations</span>
                    </CardTitle>
                    <p className="text-xs text-gray-600">Successfully completed installation jobs</p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {completedJobs.filter(job => job.order_type === 'installation').length === 0 ? (
                        <p className="text-gray-500 text-center py-8">No completed installations</p>
                      ) : (
                        completedJobs.filter(job => job.order_type === 'installation').map(job => (
                          <div key={job.id} className={`border rounded-lg ${isMobile ? 'p-3' : 'p-4'} hover:shadow-md transition-shadow bg-green-50`}>
                            {isMobile ? (
                              /* Mobile Layout */
                              <div className="space-y-3">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-sm truncate">{job.property_address}</h3>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      <Badge variant="default" className="bg-green-600 text-xs">COMPLETED</Badge>
                                      <Badge variant="outline" className="text-xs">
                                        {new Date(job.completed_at).toLocaleDateString()}
                                      </Badge>
                                    </div>
                                  </div>
                                  <div className="text-right ml-2">
                                    <p className="font-semibold text-green-600 text-sm">${job.payment_amount}</p>
                                    <p className="text-xs text-gray-500">
                                      {installers.find(i => i.user_id === (job.assigned_installer || job.user_id))?.name || 'Unknown'}
                                    </p>
                                  </div>
                                </div>
                                
                                <div className="text-xs text-gray-600">
                                  {job.sign_type} • {job.order_type}
                                  {job.installation_notes && (
                                    <Badge variant="outline" className="ml-1 text-xs">Has Notes</Badge>
                                  )}
                                </div>
                                
                                {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    <span className="text-xs text-gray-500">Riders:</span>
                                    {job.riders.map((rider, index) => (
                                      <Badge key={index} variant="outline" className="text-xs">
                                        {rider}
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                                
                                <div className="flex justify-between items-center pt-2 border-t">
                                  <div className="text-xs text-gray-600 truncate flex-1">
                                    {job.agent_name}
                                  </div>
                                   <div className="flex gap-1 ml-2">
                                     <Button 
                                       onClick={() => setDetailsJob(job)}
                                       size="sm"
                                       variant="outline"
                                       className="text-xs px-2 py-1 h-7"
                                     >
                                       Details
                                     </Button>
                                     <Button 
                                       variant="outline" 
                                       size="sm"
                                       onClick={() => handleViewPhotos(job)}
                                       className="text-xs px-2 py-1 h-7"
                                     >
                                       Photos
                                     </Button>
                                     <Button 
                                       variant="outline" 
                                       size="sm"
                                       onClick={() => handleGenerateReport(job)}
                                       className="text-xs px-2 py-1 h-7"
                                     >
                                       Report
                                     </Button>
                                   </div>
                                </div>
                              </div>
                            ) : (
                              /* Desktop Layout */
                              <>
                                <div className="flex justify-between items-start mb-3">
                                  <div className="flex-1">
                                    <div className="flex items-center space-x-2 mb-2">
                                      <Badge variant="default" className="bg-green-600">COMPLETED</Badge>
                                      <Badge variant="outline">
                                        {new Date(job.completed_at).toLocaleDateString()}
                                      </Badge>
                                    </div>
                                    <h3 className="font-semibold">{job.property_address}</h3>
                                     <div className="flex items-center space-x-4 mt-2">
                                       <span className="text-sm text-gray-600">
                                         {job.sign_type} • {job.order_type}
                                       </span>
                                       {job.installation_notes && (
                                         <Badge variant="outline">Has Notes</Badge>
                                       )}
                                     </div>
                                     {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                       <div className="flex flex-wrap gap-1 mt-2">
                                         <span className="text-xs text-gray-500">Riders:</span>
                                         {job.riders.map((rider, index) => (
                                           <Badge key={index} variant="outline" className="text-xs">
                                             {rider}
                                           </Badge>
                                         ))}
                                       </div>
                                     )}
                                  </div>
                                  <div className="text-right">
                                    <p className="font-semibold text-green-600">${job.payment_amount}</p>
                                     <p className="text-sm text-gray-500">
                                        Completed by: {installers.find(i => i.user_id === (job.assigned_installer || job.user_id))?.name || 'Unknown'}
                                     </p>
                                  </div>
                                </div>
                                
                                <div className="flex justify-between items-center">
                                  <div className="text-sm text-gray-600">
                                    Agent: {job.agent_name} ({job.agent_company})
                                  </div>
                                    <div className="space-x-2">
                                      <Button 
                                        onClick={() => setDetailsJob(job)}
                                        size="sm"
                                        variant="outline"
                                      >
                                        View Details
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm"
                                        onClick={() => handleViewPhotos(job)}
                                      >
                                        View Photos
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm"
                                        onClick={() => handleGenerateReport(job)}
                                      >
                                        Generate Report
                                      </Button>
                                    </div>
                                </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="post-down" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2 text-lg">
                      <CheckCircle className="w-5 h-5 text-red-600" />
                      <span>Post Down - Completed Removals</span>
                    </CardTitle>
                    <p className="text-xs text-gray-600">Successfully completed removal jobs</p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {completedJobs.filter(job => job.order_type === 'removal').length === 0 ? (
                        <p className="text-gray-500 text-center py-8">No completed removals</p>
                      ) : (
                        completedJobs.filter(job => job.order_type === 'removal').map(job => (
                          <div key={job.id} className={`border rounded-lg ${isMobile ? 'p-3' : 'p-4'} hover:shadow-md transition-shadow bg-red-50`}>
                            {isMobile ? (
                              /* Mobile Layout */
                              <div className="space-y-3">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-sm truncate">{job.property_address}</h3>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      <Badge variant="default" className="bg-red-600 text-xs">REMOVED</Badge>
                                      <Badge variant="outline" className="text-xs">
                                        {new Date(job.completed_at).toLocaleDateString()}
                                      </Badge>
                                    </div>
                                  </div>
                                  <div className="text-right ml-2">
                                    <p className="font-semibold text-green-600 text-sm">${job.payment_amount}</p>
                                    <p className="text-xs text-gray-500">
                                      {installers.find(i => i.user_id === (job.assigned_installer || job.user_id))?.name || 'Unknown'}
                                    </p>
                                  </div>
                                </div>
                                
                                <div className="text-xs text-gray-600">
                                  {job.sign_type} • {job.order_type}
                                  {job.installation_notes && (
                                    <Badge variant="outline" className="ml-1 text-xs">Has Notes</Badge>
                                  )}
                                </div>
                                
                                {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    <span className="text-xs text-gray-500">Riders:</span>
                                    {job.riders.map((rider, index) => (
                                      <Badge key={index} variant="outline" className="text-xs">
                                        {rider}
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                                
                                <div className="flex justify-between items-center pt-2 border-t">
                                  <div className="text-xs text-gray-600 truncate flex-1">
                                    {job.agent_name}
                                  </div>
                                   <div className="flex gap-1 ml-2">
                                     <Button 
                                       onClick={() => setDetailsJob(job)}
                                       size="sm"
                                       variant="outline"
                                       className="text-xs px-2 py-1 h-7"
                                     >
                                       Details
                                     </Button>
                                     <Button 
                                       variant="outline" 
                                       size="sm"
                                       onClick={() => handleViewPhotos(job)}
                                       className="text-xs px-2 py-1 h-7"
                                     >
                                       Photos
                                     </Button>
                                     <Button 
                                       variant="outline" 
                                       size="sm"
                                       onClick={() => handleGenerateReport(job)}
                                       className="text-xs px-2 py-1 h-7"
                                     >
                                       Report
                                     </Button>
                                   </div>
                                </div>
                              </div>
                            ) : (
                              /* Desktop Layout */
                              <>
                                <div className="flex justify-between items-start mb-3">
                                  <div className="flex-1">
                                    <div className="flex items-center space-x-2 mb-2">
                                      <Badge variant="default" className="bg-red-600">REMOVED</Badge>
                                      <Badge variant="outline">
                                        {new Date(job.completed_at).toLocaleDateString()}
                                      </Badge>
                                    </div>
                                    <h3 className="font-semibold">{job.property_address}</h3>
                                     <div className="flex items-center space-x-4 mt-2">
                                       <span className="text-sm text-gray-600">
                                         {job.sign_type} • {job.order_type}
                                       </span>
                                       {job.installation_notes && (
                                         <Badge variant="outline">Has Notes</Badge>
                                       )}
                                     </div>
                                     {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                       <div className="flex flex-wrap gap-1 mt-2">
                                         <span className="text-xs text-gray-500">Riders:</span>
                                         {job.riders.map((rider, index) => (
                                           <Badge key={index} variant="outline" className="text-xs">
                                             {rider}
                                           </Badge>
                                         ))}
                                       </div>
                                     )}
                                  </div>
                                  <div className="text-right">
                                    <p className="font-semibold text-green-600">${job.payment_amount}</p>
                                     <p className="text-sm text-gray-500">
                                       Completed by: {installers.find(i => i.user_id === (job.assigned_installer || job.user_id))?.name || 'Unknown'}
                                     </p>
                                  </div>
                                </div>
                                
                                <div className="flex justify-between items-center">
                                  <div className="text-sm text-gray-600">
                                    Agent: {job.agent_name} ({job.agent_company})
                                  </div>
                                    <div className="space-x-2">
                                      <Button 
                                        onClick={() => setDetailsJob(job)}
                                        size="sm"
                                        variant="outline"
                                      >
                                        View Details
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm"
                                        onClick={() => handleViewPhotos(job)}
                                      >
                                        View Photos
                                      </Button>
                                      <Button 
                                        variant="outline" 
                                        size="sm"
                                        onClick={() => handleGenerateReport(job)}
                                      >
                                        Generate Report
                                      </Button>
                                   </div>
                                </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="inventory-manager" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2 text-lg">
                      <Package className="w-5 h-5 text-purple-600" />
                      <span>Inventory Management</span>
                    </CardTitle>
                    <p className="text-xs text-gray-600">Manage sign inventory, track deployments, and handle replacements</p>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12">
                      <div className="bg-gray-50 rounded-lg p-8 max-w-md mx-auto">
                        <div className="text-6xl mb-4">📦</div>
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">Feature Coming Soon</h3>
                        <p className="text-gray-600">
                          Inventory management tools are currently under development. 
                          This feature will help you track sign inventory, manage deployments, and handle replacements.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="unclaimed" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2 text-lg">
                      <Settings className="w-5 h-5 text-red-600" />
                      <span>Unclaimed Jobs - No Installer Coverage</span>
                    </CardTitle>
                    <p className="text-xs text-gray-600">
                      These jobs are in areas not covered by any installer and need assignment or territory expansion.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {unclaimedJobs.length === 0 ? (
                        <div className="text-center py-8">
                          <Settings className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500">No unclaimed jobs</p>
                          <p className="text-sm text-gray-400">All current jobs have installer coverage</p>
                        </div>
                      ) : (
                        unclaimedJobs.map(job => {
                          const jobZipCode = extractZipCode(job.property_address);
                          return (
                            <div key={job.id} className={`border-2 border-red-200 bg-red-50 rounded-lg ${isMobile ? 'p-3' : 'p-4'} hover:shadow-md transition-shadow`}>
                              {isMobile ? (
                                /* Mobile Layout */
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                      <h3 className="font-semibold text-sm truncate text-gray-900">{job.property_address}</h3>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        <Badge variant={getPriorityColor(job.priority)} className="text-xs">
                                          {job.priority}
                                        </Badge>
                                      </div>
                                    </div>
                                    <div className="text-right ml-2">
                                      <p className="font-semibold text-green-600 text-sm">${job.payment_amount}</p>
                                      <p className="text-xs text-gray-500">{job.estimated_time}min</p>
                                    </div>
                                  </div>
                                  
                                  <div className="text-xs text-gray-600">
                                    {job.sign_type} • {job.order_type}
                                  </div>
                                  
                                  {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      <span className="text-xs text-gray-500">Riders:</span>
                                      {job.riders.map((rider, index) => (
                                        <Badge key={index} variant="outline" className="text-xs">
                                          {rider}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                  
                                  <div className="flex justify-between items-center pt-2 border-t">
                                    <div className="text-xs text-gray-600 truncate flex-1">
                                      {job.agent_name}
                                    </div>
                                    <Button 
                                      onClick={() => setSelectedJob(job)}
                                      size="sm"
                                      variant="outline"
                                      className="border-red-300 text-red-600 hover:bg-red-50 text-xs px-2 py-1 h-7 ml-2"
                                    >
                                      Assign
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                /* Desktop Layout */
                                <>
                                  <div className="flex justify-between items-start mb-3">
                                    <div className="flex-1">
                                     <h3 className="font-semibold text-gray-900">{job.property_address}</h3>
                                      <div className="flex items-center space-x-4 mt-2">
                                        <Badge variant={getPriorityColor(job.priority)}>
                                          {job.priority} priority
                                        </Badge>
                                        <span className="text-sm text-gray-600">
                                          {job.sign_type} • {job.order_type}
                                        </span>
                                      </div>
                                      {job.riders && Array.isArray(job.riders) && job.riders.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                          <span className="text-xs text-gray-500">Riders:</span>
                                          {job.riders.map((rider, index) => (
                                            <Badge key={index} variant="outline" className="text-xs">
                                              {rider}
                                            </Badge>
                                          ))}
                                        </div>
                                      )}
                                   </div>
                                    <div className="text-right">
                                      <p className="font-semibold text-green-600">${job.payment_amount}</p>
                                      <p className="text-sm text-gray-500">
                                        {job.estimated_time} min • {job.distance ? job.distance.toFixed(1) : 'N/A'} mi
                                      </p>
                                    </div>
                                 </div>
                                 
                                 <div className="flex justify-between items-center">
                                   <div className="text-sm text-gray-600">
                                     Agent: {job.agent_name} ({job.agent_company})
                                   </div>
                                    <div className="space-x-2">
                                      <Button 
                                        onClick={() => setSelectedJob(job)}
                                        size="sm"
                                        variant="outline"
                                        className="border-red-300 text-red-600 hover:bg-red-50"
                                      >
                                        Assign to Installer
                                      </Button>
                                    </div>
                                 </div>
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="installer-management" className="space-y-4">
            <InstallerManagement />
          </TabsContent>

          <TabsContent value="territories" className="space-y-4">
            <TerritoryManager />
          </TabsContent>

          <TabsContent value="admin-territories" className="space-y-4">
            <AdminTerritoryManager />
          </TabsContent>

          <TabsContent value="performance" className="space-y-4">
            <AdminPerformanceDashboard user={user} />
          </TabsContent>

          <TabsContent value="payments" className="space-y-4">
            <PaymentManagement user={user} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Contact Installer Modal */}
      <Dialog open={!!contactModalInstaller} onOpenChange={() => setContactModalInstaller(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Contact Installer</DialogTitle>
          </DialogHeader>
          {contactModalInstaller && (
            <div className="space-y-6">
              <div className="flex items-center space-x-4">
                <Avatar className="w-16 h-16">
                  <AvatarImage src={contactModalInstaller.avatar_url || undefined} />
                  <AvatarFallback className="text-lg">
                    {contactModalInstaller.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-xl font-semibold">{contactModalInstaller.name}</h3>
                  <p className="text-gray-600">Professional Installer</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <Mail className="w-5 h-5 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Email</p>
                    <p className="font-medium">{contactModalInstaller.email || 'Not provided'}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <Phone className="w-5 h-5 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="font-medium">{contactModalInstaller.phone || 'Not provided'}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <UserIcon className="w-5 h-5 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Service Territories</p>
                    <p className="font-medium">{contactModalInstaller.service_territories.length} territories</p>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3">
                {contactModalInstaller.phone && (
                  <Button 
                    className="flex-1"
                    onClick={() => window.open(`tel:${contactModalInstaller.phone}`)}
                  >
                    <Phone className="w-4 h-4 mr-2" />
                    Call
                  </Button>
                )}
                {contactModalInstaller.email && (
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => window.open(`mailto:${contactModalInstaller.email}`)}
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    Email
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* View Photos Modal */}
      <Dialog open={!!viewPhotosJob} onOpenChange={() => setViewPhotosJob(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Installation Photos</DialogTitle>
          </DialogHeader>
          {viewPhotosJob && (
            <div className="space-y-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-lg">{viewPhotosJob.property_address}</h3>
                <div className="flex items-center space-x-4 mt-2">
                  <Badge variant="default" className="bg-green-600">COMPLETED</Badge>
                  <span className="text-sm text-gray-600">
                    {viewPhotosJob.sign_type} • {viewPhotosJob.order_type}
                  </span>
                  <span className="text-sm text-gray-600">
                    Completed: {viewPhotosJob.completed_at ? new Date(viewPhotosJob.completed_at).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="font-medium mb-4">Installation Photos</h4>
                {jobPhotos.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <div className="text-6xl mb-4">📷</div>
                    <p className="text-gray-500">No photos available for this installation</p>
                    <p className="text-sm text-gray-400">Photos may not have been uploaded during completion</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {jobPhotos.map((photo, index) => (
                      <div key={index} className="border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                        <img 
                          src={photo.url || photo} 
                          alt={`Installation photo ${index + 1}`}
                          className="w-full h-48 object-cover"
                          onError={(e) => {
                            e.currentTarget.src = '/placeholder.svg';
                          }}
                        />
                        <div className="p-3">
                          <p className="text-sm text-gray-600">
                            Photo {index + 1}
                          </p>
                          {photo.caption && (
                            <p className="text-sm text-gray-500 mt-1">{photo.caption}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <Button onClick={() => setViewPhotosJob(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Job Details Modal */}
      <JobDetailsModal
        job={detailsJob}
        isOpen={!!detailsJob}
        onClose={() => setDetailsJob(null)}
        getPriorityColor={getPriorityColor}
      />
    </div>
  );
};

export default AdminDashboard;