import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, AlertTriangle, CheckCircle, Calendar, Play, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import JobInstallationWorkflow from "@/components/jobs/JobInstallationWorkflow";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { JobDetailsModal } from "@/components/jobs/JobDetailsModal";

interface TodaysScheduleProps {
  onMissingSignReport: (jobDetails: any) => void;
}

interface TodaysJob {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  status: string;
  priority: string;
  payment_amount: number;
  deadline: string;
  scheduled_date: string;
  agent_name: string;
  agent_company?: string;
  estimated_time: number;
  distance: number;
  coordinates: { lat: number; lng: number } | null;
  job_id: string;
  special_instructions?: string;
  riders?: string[];
  minutes_since_assignment?: number; // For overdue jobs
  accepted_at?: string; // For overdue jobs
  is_overdue?: boolean; // Flag to identify overdue jobs
}

const TodaysScheduleNew = ({ onMissingSignReport }: TodaysScheduleProps) => {
  const [todaysJobs, setTodaysJobs] = useState<TodaysJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<TodaysJob | null>(null);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [viewJobOpen, setViewJobOpen] = useState(false);
  const [showReportIssueModal, setShowReportIssueModal] = useState(false);
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (user && !authLoading) {
      fetchTodaysJobs();
      
      // Set up real-time subscription
      const channel = supabase
        .channel('todays-jobs-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accepted_jobs',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchTodaysJobs();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user, authLoading]);

  const fetchTodaysJobs = async () => {
    try {
      setLoading(true);
      console.log('=== FETCHING TODAY\'S JOBS ===');
      
      const today = new Date();
      const todayStr = today.toISOString().split('T')[0];

      // Get regular today's jobs
      const { data: regularJobs, error: regularError } = await supabase
        .from('accepted_jobs')
        .select('*, riders')
        .eq('user_id', user?.id)
        .or(`scheduled_date.gte.${todayStr}T00:00:00,scheduled_date.lt.${todayStr}T23:59:59,status.eq.claimed,status.eq.pending,status.eq.in_progress`)
        .in('status', ['claimed', 'pending', 'scheduled', 'in_progress'])
        .order('scheduled_date', { ascending: true });

      if (regularError) throw regularError;

      // Get overdue jobs (jobs that should have been scheduled but weren't)
      const { data: overdueJobs, error: overdueError } = await supabase
        .rpc('get_overdue_unscheduled_jobs', { installer_user_id: user?.id });

      if (overdueError) throw overdueError;

      // Filter for today's regular jobs (scheduled for today OR claimed/pending without schedule OR in_progress)
      const filteredRegularJobs = (regularJobs || []).filter(job => {
        // Always include in_progress jobs regardless of date
        if (job.status === 'in_progress') {
          return true;
        }
        
        if (job.scheduled_date) {
          const jobDate = new Date(job.scheduled_date).toISOString().split('T')[0];
          return jobDate === todayStr;
        }
        // Include claimed/pending jobs without schedule
        return job.status === 'claimed' || job.status === 'pending';
      }).map(job => ({
        ...job,
        riders: Array.isArray(job.riders) ? job.riders : [],
        is_overdue: false
      }));

      // Convert overdue jobs to the same format and mark them as overdue
      const formattedOverdueJobs = (overdueJobs || []).map(overdueJob => {
        // Find the full job details from accepted_jobs table
        const fullJobDetails = regularJobs?.find(job => job.id === overdueJob.job_id);
        
        return {
          ...fullJobDetails,
          id: overdueJob.job_id,
          property_address: overdueJob.property_address,
          sign_type: overdueJob.sign_type,
          priority: 'urgent', // Set as urgent priority for overdue jobs
          minutes_since_assignment: overdueJob.minutes_since_assignment,
          accepted_at: overdueJob.accepted_at,
          riders: fullJobDetails?.riders ? (Array.isArray(fullJobDetails.riders) ? fullJobDetails.riders : []) : [],
          is_overdue: true
        };
      });

      // Combine regular jobs and overdue jobs, with overdue jobs at the top
      const allJobs = [...formattedOverdueJobs, ...filteredRegularJobs];

      console.log('Today\'s jobs found:', filteredRegularJobs.length);
      console.log('Overdue jobs found:', formattedOverdueJobs.length);
      console.log('Total jobs:', allJobs.length);
      
      setTodaysJobs(allJobs.map(job => ({
        ...job,
        coordinates: job.coordinates as { lat: number; lng: number } | null
      })) as TodaysJob[]);
    } catch (error) {
      console.error('Error fetching today\'s jobs:', error);
      toast({
        title: "Error loading today's jobs",
        description: "Could not load today's schedule. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const startJob = async (jobId: string) => {
    try {
      const job = todaysJobs.find(j => j.id === jobId);
      const jobName = job?.property_address || 'Job';
      
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ status: 'in_progress' })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job started",
        description: `${jobName} is now in progress!`
      });

      fetchTodaysJobs();
    } catch (error) {
      console.error('Error starting job:', error);
      toast({
        title: "Error starting job",
        description: "Could not start the job. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleViewJob = (job: TodaysJob) => {
    console.log('View job clicked:', job.id);
    setSelectedJob(job);
    setViewJobOpen(true);
  };

  const handleCompleteJob = (job: TodaysJob) => {
    console.log('Complete job clicked:', job.id);
    setSelectedJob(job);
    setWorkflowOpen(true);
  };

  const handleReportIssue = () => {
    console.log('Report issue clicked');
    setShowReportIssueModal(true);
  };

  const handleJobCompleted = (jobId: string) => {
    setTodaysJobs(todaysJobs.filter(job => job.id !== jobId));
    setWorkflowOpen(false);
    setSelectedJob(null);
    
    toast({
      title: "Job completed!",
      description: "Job has been marked as completed."
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent": return "bg-destructive";
      case "high": return "bg-orange-500";
      case "normal": return "bg-primary";
      default: return "bg-muted";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'claimed': return 'bg-blue-500';
      case 'scheduled': return 'bg-green-500';
      case 'in_progress': return 'bg-orange-500';
      default: return 'bg-muted';
    }
  };

  if (authLoading || loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Calendar className="mr-2 h-5 w-5" />
            Today's Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading today's schedule...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Calendar className="mr-2 h-5 w-5" />
              Today's Schedule
              {todaysJobs.filter(job => job.is_overdue).length > 0 && (
                <Badge variant="destructive" className="ml-2 animate-pulse">
                  {todaysJobs.filter(job => job.is_overdue).length} Overdue
                </Badge>
              )}
            </div>
            <Badge variant="outline">
              {todaysJobs.length} job{todaysJobs.length !== 1 ? 's' : ''}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {todaysJobs.length > 0 ? (
            <div className="space-y-4">
              <div className={isMobile ? "grid grid-cols-3 gap-2 mb-4" : "grid md:grid-cols-3 gap-4 mb-6"}>
                <div className={isMobile ? "p-2 border rounded text-center" : "p-4 border rounded-lg"}>
                  <div className={isMobile ? "text-lg font-bold" : "text-2xl font-bold"}>{todaysJobs.length}</div>
                  <div className={isMobile ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>Total Jobs</div>
                </div>
                <div className={isMobile ? "p-2 border rounded text-center" : "p-4 border rounded-lg"}>
                  <div className={isMobile ? "text-lg font-bold text-green-600" : "text-2xl font-bold text-green-600"}>
                    Rate
                  </div>
                  <div className={isMobile ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>Per Job</div>
                </div>
                <div className={isMobile ? "p-2 border rounded text-center" : "p-4 border rounded-lg"}>
                  <div className={isMobile ? "text-lg font-bold" : "text-2xl font-bold"}>
                    {Math.round(todaysJobs.reduce((sum, job) => sum + job.estimated_time, 0) / 60)}h
                  </div>
                  <div className={isMobile ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>Total Time</div>
                </div>
              </div>

              <div className="space-y-3">
                {todaysJobs.map((job, index) => (
                  <Card key={job.id} className={`hover:shadow-md transition-shadow ${
                    job.is_overdue ? 'border-red-500 bg-red-50' : ''
                  }`}>
                    <CardContent className={isMobile ? "p-4" : "p-6"}>
                      <div className={isMobile ? "space-y-3" : "flex items-start justify-between"}>
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            {job.is_overdue && (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            )}
                            <span className="text-sm font-medium text-primary">#{index + 1}</span>
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span className={isMobile ? "text-sm font-medium break-all" : "font-medium"}>{job.property_address}</span>
                            {job.is_overdue && (
                              <Badge variant="destructive" className="animate-pulse text-xs">
                                OVERDUE {Math.floor((job.minutes_since_assignment || 0) / 60)}h {Math.floor((job.minutes_since_assignment || 0) % 60)}m
                              </Badge>
                            )}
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
                            <span className="text-green-600 font-medium text-xs">Rate</span>
                            <span className="text-xs">Due: {new Date(job.deadline).toLocaleDateString()}</span>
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

                        <div className={isMobile ? "flex flex-row gap-2 mt-3" : "ml-4 flex flex-col gap-2"}>
                          <div className={isMobile ? "flex gap-1 flex-1" : "flex gap-2"}>
                            <Button 
                              variant="outline"
                              size={isMobile ? "sm" : "sm"}
                              onClick={() => handleViewJob(job)}
                              className={isMobile ? "flex-1 text-xs" : ""}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              {isMobile ? "View" : "View"}
                            </Button>
                            {(job.status === 'claimed' || job.status === 'pending' || job.status === 'scheduled') && (
                              <Button 
                                onClick={() => startJob(job.id)}
                                size={isMobile ? "sm" : "sm"}
                                className={`bg-green-600 hover:bg-green-700 ${isMobile ? 'flex-1 text-xs' : ''}`}
                              >
                                <Play className="h-4 w-4 mr-1" />
                                Start
                              </Button>
                            )}
                            {job.status === 'in_progress' && (
                              <Button 
                                onClick={() => handleCompleteJob(job)}
                                size={isMobile ? "sm" : "sm"}
                                className={`bg-blue-600 hover:bg-blue-700 ${isMobile ? 'flex-1 text-xs' : ''}`}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Complete
                              </Button>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleReportIssue}
                            className={isMobile ? "text-xs" : ""}
                          >
                            <AlertTriangle className="h-4 w-4 mr-1" />
                            {isMobile ? "Issue" : "Report Issue"}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-lg font-medium mb-2">No jobs scheduled for today</h3>
              <p className="text-muted-foreground">
                Check the Job Opportunities tab to claim new jobs or Upcoming Jobs to schedule work.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Job Details Modal - Read Only */}
      <Dialog open={viewJobOpen} onOpenChange={setViewJobOpen}>
        <DialogContent className="max-w-md" aria-describedby="view-job-description">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Eye className="w-5 h-5 mr-2" />
              Job Details
            </DialogTitle>
          </DialogHeader>
          <div id="view-job-description" className="sr-only">
            View detailed information about this installation job
          </div>
          
          {selectedJob && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className={getPriorityColor(selectedJob.priority)}>
                  {selectedJob.priority} priority
                </Badge>
                <Badge variant="outline">
                  {selectedJob.sign_type}
                </Badge>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Property Address</h3>
                <p className="text-sm text-gray-600 flex items-center">
                  <MapPin className="w-4 h-4 mr-1" />
                  {selectedJob.property_address}
                </p>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Order Type</h3>
                <p className="text-sm text-gray-600">{selectedJob.order_type}</p>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Agent Contact</h3>
                <p className="text-sm text-gray-900 font-medium">{selectedJob.agent_name}</p>
                {selectedJob.agent_company && (
                  <p className="text-sm text-gray-600">{selectedJob.agent_company}</p>
                )}
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Payment</h3>
                <p className="text-lg font-bold text-green-600">Your Rate Applied</p>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Status</h3>
                <Badge className={getStatusColor(selectedJob.status)}>
                  {selectedJob.status}
                </Badge>
              </div>

              {selectedJob.special_instructions && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">Special Instructions</h3>
                  <p className="text-sm text-gray-600 bg-yellow-50 p-2 rounded border border-yellow-200">
                    {selectedJob.special_instructions}
                  </p>
                </div>
              )}

              {selectedJob.riders && selectedJob.riders.length > 0 && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">Riders</h3>
                  <div className="flex flex-wrap gap-1">
                    {selectedJob.riders.map((rider, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {rider}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <Button 
                onClick={() => setViewJobOpen(false)}
                className="w-full"
              >
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Installation Workflow Modal - For Completion */}
      <JobInstallationWorkflow
        job={selectedJob}
        open={workflowOpen}
        onOpenChange={setWorkflowOpen}
        onJobCompleted={handleJobCompleted}
      />

      <Dialog open={showReportIssueModal} onOpenChange={setShowReportIssueModal}>
        <DialogContent className="max-w-md" aria-describedby="report-issue-description">
          <DialogHeader>
            <DialogTitle>Report Issue</DialogTitle>
          </DialogHeader>
          <div id="report-issue-description" className="sr-only">
            Report an issue with this installation job
          </div>
          <div className="py-6 text-center">
            <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">Feature Coming Soon</h3>
            <p className="text-muted-foreground">
              The ability to report issues will be available soon. Please contact support if you need immediate assistance.
            </p>
            <Button 
              onClick={() => setShowReportIssueModal(false)}
              className="mt-4"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TodaysScheduleNew;