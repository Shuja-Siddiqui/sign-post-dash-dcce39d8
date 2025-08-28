import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MapPin, Clock, DollarSign, Calendar, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import JobInstallationWorkflow from "@/components/jobs/JobInstallationWorkflow";
import { JobDetailsModal } from "@/components/jobs/JobDetailsModal";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface AcceptedJob {
  id: string;
  property_address: string;
  estimated_time: number;
  payment_amount: number;
  priority: string;
  sign_type: string;
  agent_name: string;
  agent_company?: string;
  deadline: string;
  order_type: string;
  special_instructions?: string;
  status: string;
  scheduled_date?: string;
  distance: number;
  coordinates: { lat: number; lng: number } | null;
  job_id: string;
  riders?: string[];
}

export const UpcomingJobs = () => {
  const [acceptedJobs, setAcceptedJobs] = useState<AcceptedJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<AcceptedJob | null>(null);
  const [workflowJob, setWorkflowJob] = useState<AcceptedJob | null>(null);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState<string | null>(null);
  const { toast } = useToast();
  const { user, profile, loading } = useAuth();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (user && !loading) {
      fetchAcceptedJobs();
      
      // Set up real-time subscription
      const channel = supabase
        .channel('upcoming-jobs-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchAcceptedJobs();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user, loading]);

  const fetchAcceptedJobs = async () => {
    try {
      setIsLoading(true);
      console.log('=== FETCHING UPCOMING JOBS ===');
      console.log('Fetching upcoming jobs for user:', user?.id);
      
      // Get tomorrow's date to filter upcoming jobs
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];
      
      // Check if user is an installer - if not, show all accepted jobs
      if (profile?.role !== 'installer') {
        const { data, error } = await supabase
          .from('accepted_jobs')
          .select('*, riders')
          .eq('user_id', user?.id)
          .in('status', ['pending', 'scheduled'])
          .gte('scheduled_date', tomorrowStr)
          .order('scheduled_date', { ascending: true });
          
        if (error) throw error;
        const processedJobs = data?.map(job => ({
          ...job,
          coordinates: job.coordinates as { lat: number; lng: number } | null,
          riders: Array.isArray(job.riders) ? job.riders : []
        })) || [];
        setAcceptedJobs(processedJobs as AcceptedJob[]);
        return;
      }

      // For installers, get their pending jobs scheduled for future dates
      const { data, error } = await supabase
        .from('accepted_jobs')
        .select('*, riders')
        .eq('user_id', user?.id)
        .in('status', ['pending', 'scheduled'])
        .gte('scheduled_date', tomorrowStr)
        .order('scheduled_date', { ascending: true });
      
      const filteredJobs = data || [];

      console.log('=== UPCOMING JOBS DEBUG ===');
      console.log('Tomorrow date string:', tomorrowStr);
      console.log('Total upcoming jobs for user:', filteredJobs?.length || 0);
      console.log('Jobs data:', filteredJobs?.map(job => ({ 
        id: job.id, 
        address: job.property_address, 
        status: job.status,
        scheduled_date: job.scheduled_date
      })));
      
      // Also check ALL accepted jobs for this user to debug
      const { data: allJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('user_id', user?.id);
      
      console.log('ALL accepted jobs for user:', allJobs?.map(job => ({ 
        id: job.id, 
        address: job.property_address, 
        status: job.status,
        scheduled_date: job.scheduled_date
      })));
      
      // Process the data to handle coordinates type and riders
      const processedJobs = filteredJobs?.map(job => ({
        ...job,
        coordinates: job.coordinates as { lat: number; lng: number } | null,
        riders: Array.isArray(job.riders) ? job.riders : []
      })) || [];
      
      setAcceptedJobs(processedJobs as AcceptedJob[]);
    } catch (error) {
      console.error('Error fetching accepted jobs:', error);
      toast({
        title: "Error loading jobs",
        description: "Could not load your upcoming jobs. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const scheduleJobForToday = async (jobId: string) => {
    try {
      const today = new Date();
      const todayISOString = today.toISOString();
      
      // Get job details for success message
      const job = acceptedJobs.find(j => j.id === jobId);
      const jobName = job?.property_address || 'Job';
      
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ 
          scheduled_date: todayISOString,
          status: 'scheduled' 
        })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job scheduled for today",
        description: `${jobName} is scheduled for today.`
      });

      fetchAcceptedJobs();
    } catch (error) {
      console.error('Error scheduling job:', error);
      toast({
        title: "Error scheduling job",
        description: "Could not schedule the job. Please try again.",
        variant: "destructive"
      });
    }
  };

  const scheduleJobManually = async (jobId: string, date: Date) => {
    try {
      // Get job details for success message
      const job = acceptedJobs.find(j => j.id === jobId);
      const jobName = job?.property_address || 'Job';
      
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ 
          scheduled_date: date.toISOString(),
          status: 'scheduled' 
        })
        .eq('id', jobId);

      if (error) throw error;

      const isToday = date.toDateString() === new Date().toDateString();
      const destination = isToday ? "Today's Schedule" : "scheduled";
      
      toast({
        title: isToday ? "Job scheduled for today" : "Job scheduled",
        description: isToday 
          ? `${jobName} is scheduled for today.`
          : `${jobName} scheduled for ${date.toLocaleDateString()}.`
      });

      fetchAcceptedJobs();
    } catch (error) {
      console.error('Error scheduling job:', error);
      toast({
        title: "Error scheduling job",
        description: "Could not schedule the job. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleStartJob = (job: AcceptedJob) => {
    setWorkflowJob(job);
    setShowWorkflow(true);
  };

  const handleJobCompleted = (jobId: string) => {
    fetchAcceptedJobs();
    setShowWorkflow(false);
    setWorkflowJob(null);
  };

  const isWithinDeadline = (date: Date, deadline: string) => {
    const deadlineDate = new Date(deadline);
    return date <= deadlineDate;
  };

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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'scheduled': return 'bg-blue-500';
      case 'in_progress': return 'bg-orange-500';
      default: return 'bg-muted';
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

  return (
    <div className="space-y-6">
      {/* <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Your Upcoming Jobs
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">{acceptedJobs.length}</div>
              <div className="text-sm text-muted-foreground">Total Jobs</div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">
                ${acceptedJobs.reduce((sum, job) => sum + job.payment_amount, 0)}
              </div>
              <div className="text-sm text-muted-foreground">Total Earnings</div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">
                {Math.round(acceptedJobs.reduce((sum, job) => sum + job.estimated_time, 0) / 60)}h
              </div>
              <div className="text-sm text-muted-foreground">Total Time</div>
            </div>
          </div>
        </CardContent>
      </Card> */}

      {isLoading ? (
        <Card>
          <CardContent className="py-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading your jobs...</p>
          </CardContent>
        </Card>
      ) : acceptedJobs.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">No upcoming jobs</h3>
            <p className="text-muted-foreground">
              Claim jobs from the Job Opportunities tab to see them here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {acceptedJobs.map((job) => (
            <Card key={job.id} className="hover:shadow-md transition-shadow">
              <CardContent className={isMobile ? "p-4" : "p-6"}>
                <div className={isMobile ? "space-y-3" : "flex items-start justify-between"}>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className={isMobile ? "text-sm font-medium break-all" : "font-medium"}>{job.property_address}</span>
                      {job.distance > 0 && (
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
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-4 w-4" />
                        <span className="text-xs">Rate</span>
                      </div>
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
                      <Badge className={`${getStatusColor(job.status)} text-xs`}>
                        {job.status}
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

                  <div className={isMobile ? "w-full mt-3" : "ml-4"}>
                    <Button 
                      variant="outline"
                      size={isMobile ? "sm" : "sm"}
                      onClick={() => setSelectedJob(job)}
                      className={isMobile ? "w-full text-xs" : ""}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      {isMobile ? "View" : "View Details"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      
      <JobInstallationWorkflow
        job={workflowJob}
        open={showWorkflow}
        onOpenChange={setShowWorkflow}
        onJobCompleted={handleJobCompleted}
      />

      {/* View Job Modal */}
      {selectedJob && (
        <JobDetailsModal 
          job={{
            id: selectedJob.id,
            property_address: selectedJob.property_address,
            estimated_time: selectedJob.estimated_time,
            payment_amount: selectedJob.payment_amount,
            priority: selectedJob.priority,
            sign_type: selectedJob.sign_type,
            coordinates: selectedJob.coordinates,
            agent_name: selectedJob.agent_name,
            agent_company: selectedJob.agent_company,
            deadline: selectedJob.deadline,
            order_type: selectedJob.order_type,
            special_instructions: selectedJob.special_instructions,
            riders: selectedJob.riders || []
          }}
          onClose={() => setSelectedJob(null)}
          onClaimJob={() => {}} // Remove claim functionality since already claimed
        />
      )}
    </div>
  );
};