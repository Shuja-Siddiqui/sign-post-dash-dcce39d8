import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Clock, MapPin, Calendar, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface OverdueJob {
  job_id: string;
  property_address: string;
  sign_type: string;
  priority: string;
  minutes_since_assignment: number;
  accepted_at: string;
}

interface PriorityAlertsSectionProps {
  userId: string;
  onJobScheduled: () => void;
}

const PriorityAlertsSection = ({ userId, onJobScheduled }: PriorityAlertsSectionProps) => {
  const [overdueJobs, setOverdueJobs] = useState<OverdueJob[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  useEffect(() => {
    fetchOverdueJobs();
    // Refresh every minute to update timing
    const interval = setInterval(fetchOverdueJobs, 60000);
    return () => clearInterval(interval);
  }, [userId]);

  const fetchOverdueJobs = async () => {
    try {
      const { data, error } = await supabase.rpc('get_overdue_unscheduled_jobs', {
        installer_user_id: userId
      });

      if (error) throw error;
      setOverdueJobs(data || []);
    } catch (error) {
      console.error('Error fetching overdue jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSchedule = async (jobId: string) => {
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);

      const { error } = await supabase
        .from('accepted_jobs')
        .update({ 
          scheduled_date: tomorrow.toISOString(),
          status: 'scheduled'
        })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job Scheduled",
        description: "Job scheduled for tomorrow at 9:00 AM",
      });

      fetchOverdueJobs();
      onJobScheduled();
    } catch (error) {
      console.error('Error scheduling job:', error);
      toast({
        title: "Error",
        description: "Failed to schedule job",
        variant: "destructive",
      });
    }
  };

  const handleStartNow = async (jobId: string) => {
    try {
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ 
          status: 'in_progress',
          scheduled_date: new Date().toISOString() // Set current time as start
        })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job Started",
        description: "Job is now in progress! Check Today's Schedule to complete it.",
      });

      fetchOverdueJobs();
      onJobScheduled(); // This will refresh the Today's Schedule
    } catch (error) {
      console.error('Error starting job:', error);
      toast({
        title: "Error",
        description: "Failed to start job",
        variant: "destructive",
      });
    }
  };

  if (loading) return null;

  if (overdueJobs.length === 0) {
    // Don't show "All caught up" message on mobile
    if (isMobile) {
      return null;
    }
    
    return (
      <Card className="border-green-200 bg-green-50">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-green-700">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span className="font-medium">All caught up! No overdue jobs.</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-destructive bg-destructive/5 animate-pulse">
      <CardHeader>
        <CardTitle className={`flex items-center gap-2 text-destructive ${isMobile ? 'text-sm' : ''}`}>
          <AlertTriangle className="w-5 h-5 animate-bounce" />
          {isMobile ? "URGENT: Schedule Jobs" : "URGENT: Jobs Requiring Immediate Scheduling"}
          <Badge variant="destructive" className="animate-pulse text-xs">
            {overdueJobs.length} Overdue
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {overdueJobs.map((job) => (
            <div
              key={job.job_id}
              className="flex items-center justify-between p-4 bg-background rounded-lg border border-destructive/20 animate-fade-in"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{job.property_address}</span>
                  <Badge variant="outline">{job.sign_type}</Badge>
                  <Badge 
                    variant={job.priority === 'high' ? 'destructive' : 'secondary'}
                    className="animate-pulse"
                  >
                    {job.priority}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span className="text-destructive font-medium">
                      {Math.floor(job.minutes_since_assignment / 60)}h {Math.floor(job.minutes_since_assignment % 60)}m overdue
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>Assigned: {new Date(job.accepted_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => handleStartNow(job.job_id)}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  size="sm"
                >
                  <Play className="w-4 h-4 mr-1" />
                  Start Now
                </Button>
                <Button
                  onClick={() => handleQuickSchedule(job.job_id)}
                  variant="outline"
                  className="border-destructive text-destructive hover:bg-destructive/10"
                  size="sm"
                >
                  Schedule Later
                </Button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-sm text-amber-800">
            <strong>⚠️ Reminder:</strong> All jobs must be scheduled within 5 minutes of assignment. 
            Delays impact your performance metrics and customer satisfaction.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default PriorityAlertsSection;