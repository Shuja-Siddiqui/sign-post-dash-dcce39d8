import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/use-mobile';

interface AdminTodaysJobsProps {
  installers: any[];
  onAssignJob: (job: any) => void;
  onReassignJob: (job: any) => void;
  onViewPhotos: (job: any) => void;
  onViewDetails: (job: any) => void;
  getPriorityColor: (priority: string) => any;
}

interface TodayJob {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  status: string;
  agent_name: string;
  agent_company: string;
  payment_amount: number;
  estimated_time: number;
  distance?: number;
  created_at: string;
  riders?: string[];
  source: 'available' | 'accepted';
  assigned_installer?: string;
  user_id?: string; // For self-claimed jobs
  scheduled_date?: string;
}

const AdminTodaysJobs = ({ 
  installers, 
  onAssignJob, 
  onReassignJob, 
  onViewPhotos, 
  onViewDetails,
  getPriorityColor 
}: AdminTodaysJobsProps) => {
  const [todaysJobs, setTodaysJobs] = useState<TodayJob[]>([]);
  const [loading, setLoading] = useState(true);
  const isMobile = useIsMobile();

  const fetchTodaysJobs = async () => {
    try {
      console.log('CHECKPOINT: AdminTodaysJobs - Job duplications fixed, fetching today\'s jobs without duplicates');
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Fetch available jobs created today
      const { data: availableJobs, error: availableError } = await supabase
        .from('available_jobs')
        .select('*')
        .gte('created_at', today.toISOString())
        .lt('created_at', tomorrow.toISOString());

      if (availableError) {
        console.error('Error fetching available jobs:', availableError);
      }

      // Fetch ALL accepted jobs created today (all statuses)
      const { data: acceptedJobs, error: acceptedError } = await supabase
        .from('accepted_jobs')
        .select('*')
        .gte('created_at', today.toISOString())
        .lt('created_at', tomorrow.toISOString());

      if (acceptedError) {
        console.error('Error fetching accepted jobs:', acceptedError);
      }

      // Combine and format jobs without duplicates
      const allJobs: TodayJob[] = [];
      const acceptedJobIds = new Set();

      // First, add ALL accepted jobs (all statuses)
      if (acceptedJobs) {
        acceptedJobs.forEach(job => {
          acceptedJobIds.add(job.available_job_id); // Track which available jobs have been accepted
          allJobs.push({
            id: job.id,
            property_address: job.property_address,
            sign_type: job.sign_type,
            order_type: job.order_type,
            priority: job.priority,
            status: job.status,
            agent_name: job.agent_name,
            agent_company: job.agent_company || '',
            payment_amount: job.payment_amount,
            estimated_time: job.estimated_time,
            distance: job.distance,
            created_at: job.created_at,
            riders: Array.isArray(job.riders) ? job.riders.map(r => String(r)) : [],
            source: 'accepted',
            assigned_installer: job.assigned_installer,
            user_id: job.user_id,
            scheduled_date: job.scheduled_date
          });
        });
      }

      // Then, add available jobs that haven't been accepted
      if (availableJobs) {
        availableJobs.forEach(job => {
          // Only add if this job hasn't been accepted yet
          if (!acceptedJobIds.has(job.id)) {
            allJobs.push({
              id: job.id,
              property_address: job.property_address,
              sign_type: job.sign_type,
              order_type: job.order_type,
              priority: job.priority,
              status: job.status,
              agent_name: job.agent_name,
              agent_company: job.agent_company || '',
              payment_amount: job.payment_amount,
              estimated_time: job.estimated_time,
              created_at: job.created_at,
              riders: Array.isArray(job.riders) ? job.riders.map(r => String(r)) : [],
              source: 'available'
            });
          }
        });
      }

      // Sort by creation time (most recent first)
      allJobs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setTodaysJobs(allJobs);
    } catch (error) {
      console.error('Error fetching today\'s jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodaysJobs();
  }, []);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Today's Jobs</CardTitle>
          <p className="text-xs text-gray-600">Available and completed jobs created today</p>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-center py-8">Loading today's jobs...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Today's Jobs</CardTitle>
        <p className="text-xs text-gray-600">
          All jobs created today ({todaysJobs.length} total)
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {todaysJobs.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No jobs created today</p>
          ) : (
            todaysJobs.map(job => {
              const assignedInstaller = installers.find(i => i.user_id === (job.assigned_installer || job.user_id));
              const isAvailable = job.source === 'available';
              
              return (
                <div 
                  key={`${job.source}-${job.id}`} 
                  className={`border rounded-lg ${isMobile ? 'p-3' : 'p-4'} hover:shadow-md transition-shadow ${
                    isAvailable ? 'bg-yellow-50' : 'bg-blue-50'
                  }`}
                >
                  {isMobile ? (
                    /* Mobile Layout */
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm truncate">{job.property_address}</h3>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <Badge variant="secondary" className="text-xs">
                              {job.status === 'pending' ? 'CLAIMED & SCHEDULED' : job.status.toUpperCase()}
                            </Badge>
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
                      
                      {!isAvailable && assignedInstaller && (
                        <Badge variant="outline" className="text-xs">
                          {assignedInstaller.name}
                        </Badge>
                      )}
                      {!isAvailable && !assignedInstaller && (
                        <Badge variant="destructive" className="text-xs">
                          Installer: Unassigned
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
                        <div className="flex gap-2 ml-2">
                          <Button 
                            onClick={() => onViewDetails(job)}
                            size="sm"
                            variant="outline"
                            className="text-xs px-2 py-1 h-7"
                          >
                            Details
                          </Button>
                          {job.status === 'completed' && (
                            <Button 
                              onClick={() => onViewPhotos(job)}
                              size="sm"
                              variant="outline"
                              className="text-xs px-2 py-1 h-7"
                            >
                              Photos
                            </Button>
                          )}
                          {isAvailable && (
                            <Button 
                              onClick={() => onAssignJob(job)}
                              size="sm"
                              className="text-xs px-2 py-1 h-7"
                            >
                              Assign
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
                            <Badge variant="secondary">
                              {job.status === 'pending' ? 'CLAIMED & SCHEDULED' : job.status.toUpperCase()}
                            </Badge>
                             {!isAvailable && assignedInstaller && (
                               <Badge variant="outline">
                                 Installer: {assignedInstaller.name}
                               </Badge>
                             )}
                             {!isAvailable && !assignedInstaller && (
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
                          <p className="text-xs text-gray-400">
                            {new Date(job.created_at).toLocaleTimeString()}
                          </p>
                          {job.scheduled_date && (
                            <p className="text-xs text-blue-600">
                              Scheduled: {new Date(job.scheduled_date).toLocaleTimeString()}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex justify-between items-center">
                        <div className="text-sm text-gray-600">
                          Agent: {job.agent_name} ({job.agent_company})
                        </div>
                        <div className="flex space-x-2">
                          <Button 
                            onClick={() => onViewDetails(job)}
                            size="sm"
                            variant="outline"
                          >
                            View Details
                          </Button>
                          {job.status === 'completed' && (
                            <Button 
                              onClick={() => onViewPhotos(job)}
                              size="sm"
                              variant="outline"
                            >
                              View Photos
                            </Button>
                          )}
                          {isAvailable && (
                            <Button 
                              onClick={() => onAssignJob(job)}
                              size="sm"
                            >
                              Assign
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
  );
};

export default AdminTodaysJobs;