import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { AlertTriangle, Clock, MapPin, DollarSign, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";

interface UrgentJob {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  deadline: string;
  payment_amount: number;
  estimated_time: number;
  distance?: number;
  agent_name: string;
  agent_company?: string;
  special_instructions?: string;
  created_at: string;
  status?: string;
}

interface UrgentJobsAccordionProps {
  userId: string;
  onJobClaimed?: () => void;
}

const UrgentJobsAccordion = ({ userId, onJobClaimed }: UrgentJobsAccordionProps) => {
  const [urgentJobs, setUrgentJobs] = useState<UrgentJob[]>([]);
  const [ignoredJobs, setIgnoredJobs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const isMobile = useIsMobile();

  useEffect(() => {
    fetchUrgentJobs();
    
    // Set up real-time subscription for new urgent jobs
    const channel = supabase
      .channel('urgent-jobs-changes')
        .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'available_jobs',
          filter: `priority=eq.high`
        },
        () => {
          fetchUrgentJobs();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'available_jobs',
          filter: `priority=eq.high`
        },
        () => {
          fetchUrgentJobs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchUrgentJobs = async () => {
    try {
      // Use the territory-based function to get available jobs
      const { data, error } = await supabase.rpc('get_installer_available_jobs', {
        installer_user_id: userId
      });

      if (error) throw error;
      
      // Filter for urgent jobs only and remove ignored jobs
      const urgentFiltered = (data || []).filter((job: any) => 
        job.priority === 'high' && 
        !ignoredJobs.has(job.id)
      );
      
      setUrgentJobs(urgentFiltered);
    } catch (error) {
      console.error('Error fetching urgent jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClaimJob = async (job: UrgentJob) => {
    try {
      // First, update the available job status to claimed
      const { error: updateError } = await supabase
        .from('available_jobs')
        .update({ status: 'claimed' })
        .eq('id', job.id);

      if (updateError) throw updateError;

      // Then, create an accepted job record
      const { error: insertError } = await supabase
        .from('accepted_jobs')
        .insert({
          job_id: `urgent-${job.id}`,
          available_job_id: job.id,
          user_id: userId,
          property_address: job.property_address,
          sign_type: job.sign_type,
          order_type: job.order_type,
          priority: job.priority,
          deadline: job.deadline,
          payment_amount: job.payment_amount,
          estimated_time: job.estimated_time,
          distance: job.distance || 0,
          agent_name: job.agent_name,
          agent_company: job.agent_company,
          special_instructions: job.special_instructions,
          status: 'pending'
        });

      if (insertError) throw insertError;

      toast.success("Urgent job claimed successfully!");
      fetchUrgentJobs();
      onJobClaimed?.();
    } catch (error) {
      console.error('Error claiming job:', error);
      toast.error("Failed to claim job");
    }
  };

  const handleIgnoreJob = (jobId: string) => {
    setIgnoredJobs(prev => new Set(prev).add(jobId));
    setUrgentJobs(prev => prev.filter(job => job.id !== jobId));
    toast.success("Job removed from urgent list");
  };

  const getTimeAgo = (createdAt: string) => {
    const now = new Date();
    const created = new Date(createdAt);
    const diffInMinutes = Math.floor((now.getTime() - created.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}h ago`;
    } else {
      return `${Math.floor(diffInMinutes / 1440)}d ago`;
    }
  };

  const getDeadlineStatus = (deadline: string) => {
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const hoursUntilDeadline = (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    if (hoursUntilDeadline < 0) {
      return { color: 'text-red-600', text: 'OVERDUE' };
    } else if (hoursUntilDeadline < 24) {
      return { color: 'text-orange-600', text: `${Math.round(hoursUntilDeadline)}h left` };
    } else {
      return { color: 'text-yellow-600', text: `${Math.round(hoursUntilDeadline / 24)}d left` };
    }
  };

  const urgentJobCount = urgentJobs.length;

  if (loading || (urgentJobCount === 0 && isMobile)) {
    return null;
  }

  return (
    <Card className="border-red-200 bg-red-50/50">
      <CardHeader className="pb-3">
        <CardTitle className={`flex items-center gap-2 text-red-700 ${isMobile ? 'text-sm' : ''}`}>
          <AlertTriangle className="w-5 h-5" />
          {isMobile ? "Urgent Jobs" : "Urgent Jobs Available"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible className="w-full">
          <AccordionItem value="urgent-jobs" className="border-none">
            <AccordionTrigger className="hover:no-underline py-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-red-700">
                  Urgent Jobs ({urgentJobCount})
                </span>
                {urgentJobCount > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {urgentJobCount} available
                  </Badge>
                )}
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-2">
              {urgentJobCount === 0 ? (
                <p className="text-center text-gray-500 py-4">
                  No urgent jobs available at the moment
                </p>
              ) : (
                <div className="space-y-3">
                  {urgentJobs.map((job) => {
                    const deadlineStatus = getDeadlineStatus(job.deadline);
                    
                    return (
                      <div key={job.id} className="border border-red-200 rounded-lg p-4 bg-white">
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <h4 className="font-semibold text-sm">{job.property_address}</h4>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="destructive" className="text-xs">
                                URGENT
                              </Badge>
                              <span className="text-xs text-gray-600">
                                {job.sign_type} • {job.order_type}
                              </span>
                              <span className="text-xs text-gray-500">
                                {getTimeAgo(job.created_at)}
                              </span>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleIgnoreJob(job.id)}
                            className="h-6 w-6 p-0 text-gray-400 hover:text-red-600"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-xs mb-3">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-blue-600" />
                            <span>{job.estimated_time} min</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-orange-600" />
                            <span className={deadlineStatus.color}>
                              {deadlineStatus.text}
                            </span>
                          </div>
                          {job.distance && (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-purple-600" />
                              <span>{job.distance} mi</span>
                            </div>
                          )}
                        </div>

                        <div className="text-xs text-gray-600 mb-3">
                          <span className="font-medium">Agent:</span> {job.agent_name}
                          {job.agent_company && ` (${job.agent_company})`}
                        </div>

                        {job.special_instructions && (
                          <div className="text-xs text-gray-700 mb-3 p-2 bg-gray-50 rounded">
                            <span className="font-medium">Instructions:</span> {job.special_instructions}
                          </div>
                        )}

                        <Button
                          onClick={() => handleClaimJob(job)}
                          className="w-full bg-red-600 hover:bg-red-700 text-white"
                          size="sm"
                        >
                          Claim Urgent Job
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
};

export default UrgentJobsAccordion;