import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { format } from "date-fns";
import { CheckCircle, MapPin, Calendar, DollarSign, Eye } from "lucide-react";
import OrderDetailModal from "../OrderDetailModal";

interface CompletedJob {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  installer_payment_rate: number;
  completed_at: string;
  agent_name: string;
  installation_notes?: string;
  status: string;
  riders?: string[];
  paid?: boolean;
  payment_id?: string;
}


const DoneJobs = () => {
  const [completedJobs, setCompletedJobs] = useState<CompletedJob[]>([]);
  const [selectedJob, setSelectedJob] = useState<CompletedJob | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (user) {
      fetchCompletedJobs();
    }
  }, [user]);

  const fetchCompletedJobs = async () => {
    try {
      const { data, error } = await supabase
        .from('accepted_jobs')
        .select('*, paid, payment_id')
        .eq('assigned_installer', user?.id)
        .eq('status', 'completed')
        .in('order_type', ['installation', 'removal'])
        .order('completed_at', { ascending: false });

      if (error) throw error;
      
      // Process the data to handle the riders type conversion
      const processedJobs = (data || []).map(job => ({
        ...job,
        riders: Array.isArray(job.riders) ? job.riders : []
      })) as CompletedJob[];
      
      setCompletedJobs(processedJobs);
    } catch (error) {
      console.error('Error fetching completed jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const showJobDetails = (job: CompletedJob) => {
    setSelectedJob(job);
    setDetailsOpen(true);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'normal': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  const parsePhotos = (photosString: string) => {
    try {
      return JSON.parse(photosString);
    } catch {
      return [];
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-gray-500">Loading completed jobs...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {completedJobs.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <CheckCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No completed jobs yet</p>
              <p className="text-sm text-gray-400 mt-1">Your completed jobs will appear here</p>
            </CardContent>
          </Card>
        ) : (
          completedJobs.map(job => (
            <Card key={job.id} className="hover:shadow-md transition-shadow">
              <CardContent className={isMobile ? "p-4" : "p-6"}>
                <div className={isMobile ? "space-y-3" : "flex justify-between items-start mb-4"}>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <h3 className={isMobile ? "font-semibold text-base break-all" : "font-semibold text-lg"}>{job.property_address}</h3>
                    </div>
                    <div className="flex items-center space-x-2 flex-wrap gap-2">
                      <Badge variant={getPriorityColor(job.priority)} className="text-xs">
                        {job.priority} priority
                      </Badge>
                      {job.paid && (
                        <Badge variant="default" className="bg-green-100 text-green-800 text-xs">
                          Paid ✓
                        </Badge>
                      )}
                      <span className={isMobile ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>
                        {job.sign_type} • {job.order_type}
                      </span>
                    </div>
                    <div className={`flex items-center space-x-2 mt-2 text-muted-foreground ${isMobile ? 'text-xs flex-wrap gap-2' : 'text-sm space-x-4'}`}>
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        Completed: {format(new Date(job.completed_at), 'MMM d, yyyy')}
                      </div>
                      <div className="flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        Agent: {job.agent_name}
                      </div>
                    </div>

                    {job.riders && job.riders.length > 0 && (
                      <div className="mt-2">
                        <span className={isMobile ? "text-xs font-medium text-muted-foreground" : "text-sm font-medium text-gray-700"}>Riders: </span>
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
                  <div className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => showJobDetails(job)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View Details
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {selectedJob && (
        <OrderDetailModal
          isOpen={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          order={selectedJob}
        />
      )}
    </>
  );
};

export default DoneJobs;