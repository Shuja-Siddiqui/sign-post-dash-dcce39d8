import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, DollarSign, Calendar, Trash2 } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { format } from 'date-fns';
import { JobSchedulingModal } from "@/components/jobs/JobSchedulingModal";

interface RemovalJob {
  id: string;
  property_address: string;
  sign_type: string;
  payment_amount: number;
  priority: string;
  deadline: string;
  agent_name: string;
  agent_company: string;
  special_instructions?: string;
  coordinates: any;
  created_at: string;
}

export const RemovalRequests = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [removalJobs, setRemovalJobs] = useState<RemovalJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<RemovalJob | null>(null);
  const [showScheduling, setShowScheduling] = useState(false);
  const [claimingJobId, setClaimingJobId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      fetchRemovalJobs();
    }
  }, [user?.id]);

  const fetchRemovalJobs = async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      // Get removal jobs specifically assigned to this installer
      const { data: jobs, error } = await supabase
        .from('available_jobs')
        .select('*')
        .eq('status', 'available')
        .eq('order_type', 'removal')
        .eq('original_installer_id', user.id)
        .not('property_address', 'ilike', '%test%')
        .not('agent_name', 'ilike', '%test%')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching removal jobs:', error);
        toast({
          title: "Error",
          description: "Failed to load removal requests",
          variant: "destructive",
        });
        return;
      }

      setRemovalJobs(jobs || []);
    } catch (error) {
      console.error('Error in fetchRemovalJobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const openSchedulingModal = (job: RemovalJob) => {
    setSelectedJob(job);
    setShowScheduling(true);
  };

  const claimRemovalJob = async (jobId: string, scheduledDate: Date) => {
    if (!user?.id) return;

    setClaimingJobId(jobId);
    
    try {
      // Get the job details first
      const { data: jobData, error: jobError } = await supabase
        .from('available_jobs')
        .select('*')
        .eq('id', jobId)
        .single();

      if (jobError) {
        throw jobError;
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
          description: "Failed to claim removal request. Please try again.",
          variant: "destructive",
        });
        return;
      }

      console.log('Step 1 SUCCESS: Available job status updated to claimed');

      // STEP 2: Create accepted job with pending status initially
      console.log('Step 2: Creating accepted job record...');
      const { data: acceptedJobResult, error } = await supabase
        .from('accepted_jobs')
        .insert({
          user_id: user.id,
          available_job_id: jobId,
          job_id: `removal-${Date.now()}`,
          property_address: jobData.property_address,
          sign_type: jobData.sign_type,
          order_type: jobData.order_type,
          status: 'pending', // Always start with pending
          scheduled_date: scheduledDate.toISOString(),
          estimated_time: jobData.estimated_time,
          distance: 0, // Will be calculated if needed
          deadline: jobData.deadline,
          payment_amount: jobData.payment_amount,
          coordinates: jobData.coordinates,
          agent_name: jobData.agent_name,
          agent_company: jobData.agent_company,
          priority: jobData.priority,
          special_instructions: jobData.special_instructions,
          riders: jobData.riders || []
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating accepted job:', error);
        
        // Rollback the available job status
        await supabase
          .from('available_jobs')
          .update({ status: 'available' })
          .eq('id', jobId);
        
        throw error;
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
        title: "Removal Claimed Successfully!",
        description: `Job scheduled for ${scheduledDate.toLocaleDateString()}. ${isToday ? 'Check Today\'s Jobs tab.' : 'Check Upcoming Jobs tab.'}`,
      });

      // Close the scheduling modal
      setShowScheduling(false);
      setSelectedJob(null);
      
      fetchRemovalJobs(); // Refresh the list
    } catch (error) {
      console.error('Error claiming removal job:', error);
      toast({
        title: "Error",
        description: "Failed to claim removal request",
        variant: "destructive",
      });
    } finally {
      setClaimingJobId(null);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'normal': return 'secondary';
      case 'low': return 'outline';
      default: return 'secondary';
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Trash2 className="h-5 w-5" />
          <h3 className="text-lg font-semibold">Removal Requests</h3>
        </div>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trash2 className="h-5 w-5" />
          <h3 className="text-lg font-semibold">Removal Requests</h3>
          <Badge variant="secondary">{removalJobs.length}</Badge>
        </div>
      </div>

      {removalJobs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-8">
            <Trash2 className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">No removal requests assigned to you</p>
            <p className="text-sm text-muted-foreground text-center mt-1">
              Removal requests from agents will appear here for properties you originally installed
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {removalJobs.map((job) => (
            <Card key={job.id} className="hover:shadow-md transition-shadow">
              <CardContent className={isMobile ? "p-4" : "p-6"}>
                <div className={isMobile ? "space-y-3" : "flex items-start justify-between"}>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className={isMobile ? "text-sm font-medium break-all" : "font-medium"}>{job.property_address}</span>
                    </div>
                    
                    <div className={`flex items-center gap-2 text-sm text-muted-foreground ${isMobile ? 'flex-wrap' : 'gap-4'}`}>
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        Deadline: {format(new Date(job.deadline), 'MMM d, h:mm a')}
                      </div>
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-4 w-4" />
                        <span className="text-xs">Rate</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      <Badge variant={getPriorityColor(job.priority)} className="text-xs">
                        {job.priority}
                      </Badge>
                      <Badge variant="outline" className="text-xs">{job.sign_type}</Badge>
                      <Badge variant="secondary" className="text-xs">Removal</Badge>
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

                    <p className={isMobile ? "text-xs text-muted-foreground" : "text-xs text-muted-foreground"}>
                      Posted: {format(new Date(job.created_at), 'MMM d, h:mm a')}
                    </p>
                  </div>

                  <div className={isMobile ? "w-full mt-3" : "ml-4"}>
                    <Button 
                      onClick={() => openSchedulingModal(job)}
                      className={`bg-destructive hover:bg-destructive/90 ${isMobile ? 'w-full text-xs' : ''}`}
                      size={isMobile ? "sm" : "default"}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      {isMobile ? "Claim Removal" : "Claim Removal"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      
      <JobSchedulingModal
        job={selectedJob ? {
          id: selectedJob.id,
          property_address: selectedJob.property_address,
          sign_type: selectedJob.sign_type,
          order_type: 'removal',
          deadline: selectedJob.deadline,
          agent_name: selectedJob.agent_name,
          agent_company: selectedJob.agent_company,
          payment_amount: selectedJob.payment_amount,
          priority: selectedJob.priority,
          special_instructions: selectedJob.special_instructions
        } : null}
        isOpen={showScheduling}
        onClose={() => {
          setShowScheduling(false);
          setSelectedJob(null);
        }}
        onConfirm={claimRemovalJob}
        isLoading={claimingJobId === selectedJob?.id}
      />
    </div>
  );
};