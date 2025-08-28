import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, DollarSign, Navigation, Filter, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { JobDetailsModal } from "./JobDetailsModal";
import { JobSchedulingModal } from "./JobSchedulingModal";
import { useAuth } from "@/hooks/useAuth";
import { calculateDistance, parseCoordinates, type Coordinates } from "@/utils/coordinateUtils";

interface JobOpportunity {
  id: string;
  property_address: string;
  estimated_time: number;
  payment_amount: number;
  priority: string;
  sign_type: string;
  distance?: number;
  coordinates: Coordinates | null;
  agent_name: string;
  agent_company?: string;
  deadline: string;
  order_type: string;
  special_instructions?: string;
  number_of_posts?: number;
  sign_placements?: any[];
  territory_zip_codes?: string[];
  riders?: string[];
}

export const JobOpportunitiesMap = () => {
  const [opportunities, setOpportunities] = useState<JobOpportunity[]>([]);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [maxDistance, setMaxDistance] = useState(25);
  const [minPayment, setMinPayment] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<JobOpportunity | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showScheduling, setShowScheduling] = useState(false);
  const [claimingJobId, setClaimingJobId] = useState<string | null>(null);
  const { toast } = useToast();
  const { user, profile, loading } = useAuth();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!loading) {
      getUserLocation();
      fetchOpportunities();
      
      // Set up real-time subscription for available jobs
      const channel = supabase
        .channel('available-jobs-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'available_jobs'
          },
          () => {
            fetchOpportunities();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [maxDistance, minPayment, loading, profile]);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error('Error getting location:', error);
          toast({
            title: "Location access denied",
            description: "Using default search area. Enable location for better results.",
            variant: "destructive"
          });
        }
      );
    }
  };

  // Remove duplicate distance calculation - now using centralized utility

  const fetchOpportunities = async () => {
    try {
      setIsLoading(true);
      console.log('=== FETCHOPPORTUNITIES DEBUG ===');
      console.log('User ID:', user?.id);
      console.log('Profile:', profile);
      
      // Make sure we have both user and profile before proceeding
      if (!user?.id || !profile) {
        console.log('Missing user or profile, skipping fetch');
        setOpportunities([]);
        setIsLoading(false);
        return;
      }
      
      // For installers, first try to get jobs via RPC function, but if that fails,
      // fall back to direct query to ensure premium installers see jobs
      if (profile.role === 'installer') {
        console.log('Fetching jobs for installer with ID:', user.id);
        console.log('Profile tier:', profile?.tier);
        
        let availableJobs = null;
        let error = null;
        
        // Try the RPC function first
        try {
          const result = await supabase.rpc('get_installer_available_jobs', {
            installer_user_id: user.id,
            min_payment: minPayment
          });
          availableJobs = result.data;
          error = result.error;
        } catch (rpcError) {
          console.log('RPC function failed, falling back to direct query:', rpcError);
          error = rpcError;
        }

        // If RPC fails or returns no results, fall back to direct query for premium users
        if (error || !availableJobs || availableJobs.length === 0) {
          console.log('Using fallback query for premium installer');
          
          const { data: directJobs, error: directError } = await supabase
            .from('available_jobs')
            .select('*')
            .eq('status', 'available')
            .eq('order_type', 'installation') // ONLY SHOW INSTALLATION JOBS
            .gte('payment_amount', minPayment)
            .order('created_at', { ascending: false });

          if (directError) {
            console.error('Error with direct query:', directError);
            throw directError;
          }

          availableJobs = directJobs || [];
        }

        // Filter available jobs to only include installations
        availableJobs = (availableJobs || []).filter(job => job.order_type === 'installation');

        console.log('Available installation jobs from query:', availableJobs);
        console.log('Number of installation jobs found:', availableJobs?.length || 0);
        console.log('Jobs with riders:', availableJobs?.filter(job => Array.isArray(job.riders) && job.riders.length > 0) || []);
        
        // Process the jobs directly
        processJobs(availableJobs || []);
      } else {
        // For non-installers, show all available jobs
        const { data, error } = await supabase
          .from('available_jobs')
          .select('*')
          .eq('status', 'available')
          .gte('payment_amount', minPayment)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Fetch error:', error);
          throw error;
        }

        console.log('Available jobs found:', data?.length || 0);
        processJobs(data || []);
      }
    } catch (error) {
      console.error('Error fetching opportunities:', error);
      toast({
        title: "Error loading opportunities",
        description: "Could not load job opportunities. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const processJobs = (jobs: any[]) => {
    console.log('=== PROCESSJOBS DEBUG ===');
    console.log('Raw jobs received:', jobs);
    console.log('Jobs length:', jobs.length);
    
    // Calculate distances if user location is available and map to JobOpportunity type
    const mappedJobs: JobOpportunity[] = jobs.map(job => {
      const parsedCoords = parseCoordinates(job.coordinates);
      return {
        id: job.id,
        property_address: job.property_address,
        estimated_time: job.estimated_time,
        payment_amount: job.payment_amount,
        priority: job.priority,
        sign_type: job.sign_type,
        coordinates: parsedCoords,
        agent_name: job.agent_name,
        agent_company: job.agent_company,
        deadline: job.deadline,
        order_type: job.order_type,
        special_instructions: job.special_instructions,
        number_of_posts: job.number_of_posts,
        sign_placements: Array.isArray(job.sign_placements) ? job.sign_placements : [],
        territory_zip_codes: job.territory_zip_codes,
        riders: Array.isArray(job.riders) ? job.riders : [],
        distance: userLocation && parsedCoords 
          ? calculateDistance(userLocation, parsedCoords)
          : 0
      };
    });

    console.log('Mapped jobs length:', mappedJobs.length);
    console.log('User location:', userLocation);
    console.log('Max distance:', maxDistance);
    console.log('All mapped jobs:', mappedJobs.map(j => ({id: j.id, address: j.property_address, distance: j.distance, coordinates: j.coordinates})));
    
    // Remove all distance filtering - show all jobs regardless of location
    let filteredJobs = mappedJobs;
    
    // Sort by distance (jobs without coordinates will have distance 0)
    filteredJobs = filteredJobs.sort((a, b) => (a.distance || 0) - (b.distance || 0));

    console.log('Filtered jobs length:', filteredJobs.length);
    console.log('Final filtered jobs:', filteredJobs.map(j => ({id: j.id, address: j.property_address, distance: j.distance})));
    console.log('Jobs with riders:', filteredJobs.filter(job => job.riders && job.riders.length > 0));

    setOpportunities(filteredJobs);
    console.log('Set opportunities called with:', filteredJobs.length, 'jobs');
  };

  const openSchedulingModal = (job: JobOpportunity) => {
    setSelectedJob(job);
    setShowScheduling(true);
  };

  const claimJob = async (jobId: string, scheduledDate: Date) => {
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to claim jobs",
        variant: "destructive",
      });
      return;
    }

    if (profile?.role !== 'installer') {
      toast({
        title: "Error", 
        description: "Only installers can claim jobs",
        variant: "destructive",
      });
      return;
    }

    setClaimingJobId(jobId);
    
    try {
      // First verify the installer can claim this job
      const { data: canClaim, error: accessError } = await supabase
        .rpc('can_installer_claim_job', {
          installer_user_id: user.id,
          job_id: jobId
        });

      if (accessError) {
        console.error('Error checking job access:', accessError);
        toast({
          title: "Error",
          description: "Failed to verify territory access. Please try again.",
          variant: "destructive",
        });
        return;
      }

      if (!canClaim) {
        toast({
          title: "Territory Access Required",
          description: "You don't have access to claim jobs in this territory. Please contact your administrator.",
          variant: "destructive",
        });
        return;
      }

      // STEP 1: Update the available job status to claimed first
      console.log('Step 1: Updating available job status to claimed...');
      const { error: updateError } = await supabase
        .from('available_jobs')
        .update({ status: 'claimed' })
        .eq('id', jobId);

      if (updateError) {
        console.error('Error updating available job:', updateError);
        toast({
          title: "Error",
          description: "Failed to claim job. Please try again.",
          variant: "destructive",
        });
        return;
      }

      console.log('Step 1 SUCCESS: Available job status updated to claimed');

      // STEP 2: Create accepted job record with pending status initially
      console.log('Step 2: Creating accepted job record...');
      const acceptedJobData = {
        user_id: user.id,
        assigned_installer: user.id,
        available_job_id: jobId,
        property_address: selectedJob?.property_address || '',
        sign_type: selectedJob?.sign_type || '',
        order_type: selectedJob?.order_type || '',
        estimated_time: selectedJob?.estimated_time || 30,
        payment_amount: selectedJob?.payment_amount || 0,
        distance: selectedJob?.distance || 0,
        deadline: selectedJob?.deadline || new Date().toISOString(),
        coordinates: selectedJob?.coordinates ? JSON.stringify(selectedJob.coordinates) : null,
        agent_name: selectedJob?.agent_name || '',
        agent_company: selectedJob?.agent_company || '',
        priority: selectedJob?.priority || 'normal',
        special_instructions: selectedJob?.special_instructions || '',
        job_id: `job_${Date.now()}`,
        scheduled_date: scheduledDate.toISOString(),
        status: 'pending' // Always start with pending
      };

      const { data: acceptedJobResult, error: insertError } = await supabase
        .from('accepted_jobs')
        .insert(acceptedJobData)
        .select()
        .single();

      if (insertError) {
        console.error('Error creating accepted job:', insertError);
        
        // Rollback the available job status
        await supabase
          .from('available_jobs')
          .update({ status: 'available' })
          .eq('id', jobId);

        toast({
          title: "Error",
          description: "Failed to claim job. Please try again.",
          variant: "destructive",
        });
        return;
      }

      console.log('Step 2 SUCCESS: Accepted job created with ID:', acceptedJobResult.id);

      // STEP 3: Update the accepted job status based on scheduled date
      const isToday = scheduledDate.toDateString() === new Date().toDateString();
      const finalStatus = isToday ? 'scheduled' : 'pending';
      
      console.log('Step 3: Updating accepted job status to:', finalStatus);
      const { error: statusUpdateError } = await supabase
        .from('accepted_jobs')
        .update({ status: finalStatus })
        .eq('id', acceptedJobResult.id);

      if (statusUpdateError) {
        console.error('Error updating accepted job status:', statusUpdateError);
        // Continue anyway - the job is claimed, just status might be wrong
      } else {
        console.log('Step 3 SUCCESS: Accepted job status updated to:', finalStatus);
      }

      toast({
        title: "Job Claimed Successfully!",
        description: `Job scheduled for ${scheduledDate.toLocaleDateString()}. ${isToday ? 'Check Today\'s Jobs tab.' : 'Check Upcoming Jobs tab.'}`,
      });

      // Remove the job from the opportunities list
      setOpportunities(opportunities.filter(job => job.id !== jobId));
      
      // Close the scheduling modal
      setShowScheduling(false);
      setSelectedJob(null);

    } catch (error) {
      console.error('Unexpected error claiming job:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setClaimingJobId(null);
    }
  };

  // Show loading if auth is still loading
  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading authentication...</p>
        </CardContent>
      </Card>
    );
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-destructive';
      case 'high': return 'bg-orange-500';
      case 'normal': return 'bg-primary';
      default: return 'bg-muted';
    }
  };

  const formatDeadline = (deadline: string) => {
    return new Date(deadline).toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      {/* Debug info - remove in production */}
      {/* <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-4">
          <p className="text-sm text-blue-800">
            <strong>Debug:</strong> User: {user?.email || 'Not logged in'} | 
            Role: {profile?.role || 'Unknown'} | 
            Available Jobs: {opportunities.length}
          </p>
        </CardContent>
      </Card> */}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Navigation className="h-5 w-5" />
            Job Opportunities 
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            {/* <div className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              <label htmlFor="distance">Max Distance:</label>
              <select
                id="distance"
                value={maxDistance}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="px-3 py-1 border rounded-md"
              >
                <option value={10}>10 miles</option>
                <option value={25}>25 miles</option>
                <option value={50}>50 miles</option>
                <option value={100}>100 miles</option>
              </select>
            </div> */}
            <div className="flex items-center gap-2">
              <label htmlFor="payment">Min Payment:</label>
              <select
                id="payment"
                value={minPayment}
                onChange={(e) => setMinPayment(Number(e.target.value))}
                className="px-3 py-1 border rounded-md"
              >
                <option value={0}>Any amount</option>
                <option value={50}>$50+</option>
                <option value={100}>$100+</option>
                <option value={200}>$200+</option>
              </select>
            </div>
          </div>

          {/* <div className="grid md:grid-cols-3 gap-4">
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">{opportunities.length}</div>
              <div className="text-sm text-muted-foreground">Available Jobs</div>
            </div>
            {profile?.role !== 'installer' && (
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold">
                  ${opportunities.reduce((sum, job) => sum + job.payment_amount, 0)}
                </div>
                <div className="text-sm text-muted-foreground">Total Value</div>
              </div>
            )}
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">
                {Math.round(opportunities.reduce((sum, job) => sum + job.estimated_time, 0) / 60)}h
              </div>
              <div className="text-sm text-muted-foreground">Total Time</div>
            </div>
          </div> */}
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="py-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading opportunities...</p>
          </CardContent>
        </Card>
      ) : opportunities.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <MapPin className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">No opportunities found</h3>
            <p className="text-muted-foreground">
              Try adjusting your filters or check back later for new jobs.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {opportunities.map((job) => (
            <Card key={job.id} className="hover:shadow-md transition-shadow">
              <CardContent className={isMobile ? "p-4" : "p-6"}>
                <div className={isMobile ? "space-y-3" : "flex items-start justify-between"}>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className={isMobile ? "text-sm font-medium break-all" : "font-medium"}>{job.property_address}</span>
                      {userLocation && job.distance && job.distance < 999 && (
                        <Badge variant="outline" className="text-xs">
                          {Math.round(job.distance * 10) / 10} mi
                        </Badge>
                      )}
                    </div>
                    
                    <div className={`flex items-center gap-2 text-sm text-muted-foreground ${isMobile ? 'flex-wrap' : 'gap-4'}`}>
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {job.estimated_time} min
                      </div>
                      {profile?.role !== 'installer' && (
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-4 w-4" />
                          ${job.payment_amount}
                        </div>
                      )}
                      <span className="text-xs">Due: {formatDeadline(job.deadline)}</span>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      <Badge className={`${getPriorityColor(job.priority)} text-xs`}>
                        {job.priority}
                      </Badge>
                      <Badge variant="outline" className="text-xs">{job.sign_type}</Badge>
                      <Badge variant="secondary" className="text-xs">
                        {job.order_type === 'installation' ? 'Install' : 'Remove'}
                      </Badge>
                    </div>

                    <p className={isMobile ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>
                      Agent: {job.agent_name}
                      {job.agent_company && ` • ${job.agent_company}`}
                    </p>

                    {job.special_instructions && (
                      <p className={`text-blue-600 bg-blue-50 p-2 rounded ${isMobile ? 'text-xs' : 'text-sm'}`}>
                        <strong>Instructions:</strong> {job.special_instructions}
                      </p>
                    )}

                    {job.riders && job.riders.length > 0 && (
                      <div className="text-sm">
                        <span className="font-medium text-muted-foreground text-xs">Riders: </span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {job.riders.map((rider, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {rider}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={isMobile ? "flex flex-row gap-2 mt-3" : "ml-4 flex gap-2"}>
                    <Button 
                      variant="outline"
                      size={isMobile ? "sm" : "sm"}
                      onClick={() => {
                        setSelectedJob(job);
                        setShowDetails(true);
                      }}
                      className={isMobile ? "flex-1 text-xs" : ""}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View
                    </Button>
                    {profile?.role === 'installer' && (
                      <Button 
                        onClick={() => openSchedulingModal(job)}
                        size={isMobile ? "sm" : "sm"}
                        className={`bg-green-600 hover:bg-green-700 ${isMobile ? 'flex-1 text-xs' : ''}`}
                      >
                        {isMobile ? "Claim" : "Claim Job"}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {selectedJob && showDetails && (
        <JobDetailsModal
          job={selectedJob}
          onClose={() => {
            setShowDetails(false);
            setSelectedJob(null);
          }}
          onClaimJob={() => openSchedulingModal(selectedJob!)}
        />
      )}

      <JobSchedulingModal
        job={selectedJob}
        isOpen={showScheduling}
        onClose={() => {
          setShowScheduling(false);
          setSelectedJob(null);
        }}
        onConfirm={claimJob}
        isLoading={claimingJobId === selectedJob?.id}
      />
    </div>
  );
};