
import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Clock, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import JobInstallationWorkflow from "@/components/jobs/JobInstallationWorkflow";

interface TodaysJob {
  id: string;
  job_id: string;
  property_address: string;
  sign_type: string;
  status: string;
  payment_amount: number;
  agent_name: string;
  scheduled_date?: string;
  started_at?: string;
  order_type?: string;
  priority?: string;
  agent_phone?: string;
  installation_location?: string;
  special_instructions?: string;
}

const QuickActions = () => {
  const [todaysJobs, setTodaysJobs] = useState<TodaysJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [selectedJob, setSelectedJob] = useState<any | null>(null);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const { toast } = useToast();

  useEffect(() => {
    fetchTodaysJobs();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchTodaysJobs = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toDateString();
      const { data: jobsData } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('assigned_installer', user.id)
        .gte('scheduled_date', new Date(today).toISOString())
        .lt('scheduled_date', new Date(new Date(today).getTime() + 24 * 60 * 60 * 1000).toISOString())
        .order('scheduled_date', { ascending: true });

      if (jobsData) {
        setTodaysJobs(jobsData);
      }
    } catch (error) {
      console.error('Error fetching today\'s jobs:', error);
    }
  };

  const handleStartInstallation = async () => {
    if (!selectedJobId) {
      toast({
        title: "No Property Selected",
        description: "Please select a property to start installation.",
        variant: "destructive",
      });
      return;
    }

    const job = todaysJobs.find(j => j.id === selectedJobId);
    if (!job) return;

    try {
      // Update job status to 'in_progress' and record start time
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ 
          status: 'in_progress',
          started_at: new Date().toISOString()
        })
        .eq('id', selectedJobId);

      if (error) throw error;

      // Format job for workflow component
      const formattedJob = {
        id: job.id,
        property_address: job.property_address,
        sign_type: job.sign_type,
        order_type: job.order_type || 'Installation',
        priority: job.priority || 'Standard',
        payment_amount: job.payment_amount,
        agent_name: job.agent_name,
        agent_phone: job.agent_phone || '+1 (555) 123-4567',
        installation_location: job.installation_location || 'Front yard, 6 feet from sidewalk, facing street',
        special_instructions: job.special_instructions
      };

      setSelectedJob(formattedJob);
      setShowWorkflow(true);
      fetchTodaysJobs();

      toast({
        title: "Installation Started",
        description: `Started installation at ${job.property_address}`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleJobCompleted = () => {
    setShowWorkflow(false);
    setSelectedJobId("");
    setSelectedJob(null);
    fetchTodaysJobs();
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getJobStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'in_progress': return 'secondary';
      default: return 'outline';
    }
  };

  const pendingJobs = todaysJobs.filter(job => job.status === 'scheduled');
  const inProgressJobs = todaysJobs.filter(job => job.status === 'in_progress');
  const completedJobs = todaysJobs.filter(job => job.status === 'completed');

  if (showWorkflow && selectedJob) {
    return (
      <JobInstallationWorkflow
        job={selectedJob}
        open={showWorkflow}
        onOpenChange={setShowWorkflow}
        onJobCompleted={handleJobCompleted}
      />
    );
  }

  return (
    <Card className="shadow-lg border-0 h-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-lg font-semibold text-gray-900">
          <span>Installation Actions</span>
          <div className="text-sm font-normal text-gray-600">
            {formatTime(currentTime)}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Stats */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-lg font-bold text-blue-600">{pendingJobs.length}</div>
            <div className="text-xs text-gray-600">Pending</div>
          </div>
          <div>
            <div className="text-lg font-bold text-orange-600">{inProgressJobs.length}</div>
            <div className="text-xs text-gray-600">In Progress</div>
          </div>
          <div>
            <div className="text-lg font-bold text-green-600">{completedJobs.length}</div>
            <div className="text-xs text-gray-600">Completed</div>
          </div>
        </div>

        {/* Property Selection */}
        <div className="space-y-3">
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Property</label>
            <Select value={selectedJobId} onValueChange={setSelectedJobId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a property you've arrived at" />
              </SelectTrigger>
              <SelectContent>
                {pendingJobs.map((job) => (
                  <SelectItem key={job.id} value={job.id}>
                    <div className="flex items-center justify-between w-full">
                      <span className="text-sm">{job.property_address}</span>
                      <Badge variant="outline" className="ml-2">
                        Your Rate
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
                {inProgressJobs.map((job) => (
                  <SelectItem key={job.id} value={job.id}>
                    <div className="flex items-center justify-between w-full">
                      <span className="text-sm">{job.property_address}</span>
                      <Badge variant="secondary" className="ml-2">
                        In Progress
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Start Installation Button */}
          <Button 
            onClick={handleStartInstallation}
            disabled={!selectedJobId}
            className="w-full bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white"
            size="lg"
          >
            <Play className="h-4 w-4 mr-2" />
            Start Installation
          </Button>
        </div>

        {/* Today's Progress */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700">Today's Progress</h4>
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {todaysJobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between p-2 bg-gray-50 rounded text-xs">
                <div className="flex items-center space-x-2">
                  <MapPin className="h-3 w-3 text-gray-400" />
                  <span className="truncate max-w-32">{job.property_address}</span>
                </div>
                <Badge variant={getJobStatusColor(job.status)} className="text-xs">
                  {job.status === 'in_progress' ? 'Active' : job.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Installation Tips */}
        <div className="bg-blue-50 p-3 rounded border border-blue-200">
          <h4 className="text-sm font-medium text-blue-900 mb-1">Installation Reminder</h4>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• Verify installation position before starting</li>
            <li>• Take clear photos from multiple angles</li>
            <li>• Ensure sign is level and secure</li>
            <li>• Complete installation workflow in app</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};

export default QuickActions;
