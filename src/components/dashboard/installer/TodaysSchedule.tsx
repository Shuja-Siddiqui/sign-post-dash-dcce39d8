import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, AlertTriangle, CheckCircle, Calendar, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format, startOfDay, endOfDay, isToday, startOfWeek, endOfWeek, isSameDay } from "date-fns";
import JobInstallationWorkflow from "@/components/jobs/JobInstallationWorkflow";

interface TodaysScheduleProps {
  onMissingSignReport: (jobDetails: any) => void;
}

interface ScheduledJob {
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
}

const TodaysSchedule = ({ onMissingSignReport }: TodaysScheduleProps) => {
  const [weekJobs, setWeekJobs] = useState<ScheduledJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<ScheduledJob | null>(null);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchWeekJobs();
    }
  }, [user]);

  const fetchWeekJobs = async () => {
    try {
      const today = new Date();
      const todayStr = today.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('user_id', user?.id)
        .in('status', ['scheduled', 'claimed', 'pending', 'in_progress'])
        .order('scheduled_date', { ascending: true });

      if (error) throw error;

      setWeekJobs(data || []);
    } catch (error) {
      console.error('Error fetching week\'s jobs:', error);
      toast({
        title: "Error",
        description: "Failed to fetch week's schedule",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const startJob = async (jobId: string) => {
    try {
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ status: 'in_progress' })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job started",
        description: "Job is now in progress!"
      });

      fetchWeekJobs();
    } catch (error) {
      console.error('Error starting job:', error);
      toast({
        title: "Error starting job",
        description: "Could not start the job. Please try again.",
        variant: "destructive"
      });
    }
  };

  const markJobDone = async (jobId: string) => {
    try {
      console.log('Attempting to mark job as completed:', jobId);
      
      const { data, error } = await supabase
        .from('accepted_jobs')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString()
        })
        .eq('id', jobId)
        .select();

      if (error) {
        console.error('Database error marking job as completed:', error);
        throw error;
      }

      console.log('Job marked as completed successfully:', data);

      // Remove from today's list if completed
      setWeekJobs(weekJobs.filter(job => job.id !== jobId));

      toast({
        title: "Success",
        description: "Job marked as completed!",
      });
    } catch (error) {
      console.error('Error marking job as completed:', error);
      toast({
        title: "Error",
        description: "Failed to mark job as completed",
        variant: "destructive",
      });
    }
  };

  const handleJobClick = (job: ScheduledJob) => {
    setSelectedJob(job);
    setWorkflowOpen(true);
  };

  const handleJobCompleted = (jobId: string) => {
    setWeekJobs(weekJobs.filter(job => job.id !== jobId));
    setWorkflowOpen(false);
    setSelectedJob(null);
  };

  const getTodayJobs = () => {
    const today = new Date();
    const todayDateString = today.toISOString().split('T')[0];
    
    return weekJobs.filter(job => {
      // If job has a scheduled_date, check if it's today
      if (job.scheduled_date) {
        const jobDate = new Date(job.scheduled_date).toISOString().split('T')[0];
        return jobDate === todayDateString;
      }
      
      // For jobs without scheduled_date, show pending/claimed jobs
      return job.status === 'pending' || job.status === 'claimed';
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800";
      case "normal": return "bg-blue-100 text-blue-800";
      case "low": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Calendar className="mr-2 h-5 w-5" />
            This Week's Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading this week's schedule...</div>
        </CardContent>
      </Card>
    );
  }

  const todayJobs = getTodayJobs();

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Calendar className="mr-2 h-5 w-5" />
              This Week's Schedule
            </div>
            <Badge variant="outline">
              {weekJobs.length} installation{weekJobs.length !== 1 ? 's' : ''} • {todayJobs.length} today
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {weekJobs.length > 0 ? (
            <div className="space-y-4">
              {/* Today's Jobs */}
              {todayJobs.length > 0 && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-2 flex items-center">
                    <Clock className="w-4 h-4 mr-1" />
                    Today ({todayJobs.length})
                  </h3>
                  <div className="space-y-2">
                    {todayJobs.map((job, index) => {
                      const scheduledTime = new Date(job.scheduled_date);
                      const deadlineDate = new Date(job.deadline);
                      const isOverdue = isToday(scheduledTime) && scheduledTime > deadlineDate;
                      
                      return (
                        <div key={job.id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200 cursor-pointer hover:bg-blue-100" onClick={() => handleJobClick(job)}>
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <span className="text-sm font-medium text-blue-600">#{index + 1}</span>
                              <h4 className="font-medium">{job.property_address}</h4>
                              <Badge className={getPriorityColor(job.priority)}>
                                {job.priority}
                              </Badge>
                              {isOverdue && (
                                <Badge variant="outline" className="text-red-600 border-red-300">
                                  OVERDUE
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-gray-600 space-y-1">
                              <div className="flex items-center space-x-4">
                                <span>{job.sign_type} • {job.order_type}</span>
                                <span className="text-green-600 font-medium">Your Rate</span>
                              </div>
                              <div className="flex items-center space-x-4">
                                <span>Agent: {job.agent_name}</span>
                                <span>Deadline: {format(deadlineDate, 'MMM d')}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex space-x-2 ml-4" onClick={(e) => e.stopPropagation()}>
                            {(job.status === 'claimed' || job.status === 'pending' || job.status === 'scheduled') && (
                              <Button
                                size="sm"
                                onClick={() => startJob(job.id)}
                              >
                                <Play className="h-4 w-4 mr-1" />
                                Start
                              </Button>
                            )}
                            {job.status === 'in_progress' && (
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => markJobDone(job.id)}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Mark Done
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => onMissingSignReport({
                                propertyAddress: job.property_address,
                                signType: job.sign_type,
                                expectedSignId: `SIGN-${job.id}`,
                                removalOrderId: job.id
                              })}
                            >
                              <AlertTriangle className="h-4 w-4 mr-1" />
                              Report Issue
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Rest of Week */}
              {weekJobs.filter(job => !isSameDay(new Date(job.scheduled_date), new Date())).length > 0 && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">
                    Rest of Week ({weekJobs.filter(job => !isSameDay(new Date(job.scheduled_date), new Date())).length})
                  </h3>
                  <div className="space-y-2">
                    {weekJobs
                      .filter(job => !isSameDay(new Date(job.scheduled_date), new Date()))
                      .map((job, index) => {
                        const scheduledTime = new Date(job.scheduled_date);
                        const deadlineDate = new Date(job.deadline);
                        
                        return (
                          <div key={job.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100" onClick={() => handleJobClick(job)}>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <span className="text-sm font-medium text-gray-500">{format(scheduledTime, 'EEE MMM d')}</span>
                                <h4 className="font-medium">{job.property_address}</h4>
                                <Badge className={getPriorityColor(job.priority)}>
                                  {job.priority}
                                </Badge>
                              </div>
                              <div className="text-sm text-gray-600 space-y-1">
                                <div className="flex items-center space-x-4">
                                  <span>{job.sign_type} • {job.order_type}</span>
                                  <span className="text-green-600 font-medium">Your Rate</span>
                                </div>
                                <div className="flex items-center space-x-4">
                                  <span>Agent: {job.agent_name}</span>
                                  <span>Deadline: {format(deadlineDate, 'MMM d')}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No installations scheduled for this week</p>
              <p className="text-sm text-gray-400 mt-1">Check the Pipeline tab to schedule jobs</p>
            </div>
          )}
        </CardContent>
      </Card>

      <JobInstallationWorkflow
        job={selectedJob}
        open={workflowOpen}
        onOpenChange={setWorkflowOpen}
        onJobCompleted={handleJobCompleted}
      />
    </>
  );
};

export default TodaysSchedule;