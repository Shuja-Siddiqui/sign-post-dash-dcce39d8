import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, MapPin, FileText, Camera, CheckCircle, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface OrderDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: any; // Can be single job or cycle with both installation and removal
}

interface OrderData {
  // Available job data
  available_job: {
    id: string;
    property_address: string;
    sign_type: string;
    order_type: string;
    status: string;
    special_instructions?: string;
    created_at: string;
    payment_amount: number;
    priority: string;
    riders?: string[];
  };
  // Accepted job data (if exists)
  accepted_job?: {
    id: string;
    status: string;
    accepted_at: string;
    scheduled_date?: string;
    completed_at?: string;
    riders?: string[];
  };
  // Installation completion data (if exists)
  completion?: {
    installer_notes?: string;
    photos: any[];
    completed_at: string;
  };
}

const OrderDetailModal = ({ isOpen, onClose, order }: OrderDetailModalProps) => {
  const [orderData, setOrderData] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(false);
  const { profile } = useAuth();

  useEffect(() => {
    if (isOpen && order) {
      fetchOrderDetails();
    } else {
      setOrderData(null);
    }
  }, [isOpen, order]);

  const fetchOrderDetails = async () => {
    if (!order?.id) return;
    
    setLoading(true);
    try {
      let availableJob;
      let acceptedJob = null;
      
      // Determine if this is an available job or an accepted job
      const isAcceptedJob = order.available_job_id || order.available_jobs;
      
      if (isAcceptedJob) {
        // This is an accepted job, so we need to get the available job using available_job_id
        const availableJobId = order.available_job_id || order.available_jobs?.id;
        
        if (!availableJobId) {
          console.error('No available_job_id found for accepted job');
          return;
        }
        
        // Get the available job details
        const { data: availableJobData, error: availableJobError } = await supabase
          .from('available_jobs')
          .select('*')
          .eq('id', availableJobId)
          .single();

        if (availableJobError) {
          console.error('Error fetching available job:', availableJobError);
          return;
        }
        
        availableJob = availableJobData;
        // For accepted jobs, the order itself is the accepted job
        acceptedJob = order;
      } else {
        // This is an available job directly
        const { data: availableJobData, error: availableJobError } = await supabase
          .from('available_jobs')
          .select('*')
          .eq('id', order.id)
          .single();

        if (availableJobError) {
          console.error('Error fetching available job:', availableJobError);
          return;
        }
        
        availableJob = availableJobData;
        
        // Check if there's an accepted job for this available job
        const { data: acceptedJobData } = await supabase
          .from('accepted_jobs')
          .select('*')
          .eq('available_job_id', order.id)
          .maybeSingle();
          
        acceptedJob = acceptedJobData;
      }

      let completionData = null;

      // Step 3: If there's an accepted job, get completion details
      if (acceptedJob?.id) {
        console.log('Looking for installation completion with job_id:', acceptedJob.id);
        
        const { data: completion, error: completionError } = await supabase
          .from('installation_completions')
          .select('installer_notes, photos, completed_at')
          .eq('job_id', acceptedJob.id)
          .maybeSingle();

        if (completionError) {
          console.error('Error fetching completion:', completionError);
        }

        if (completion) {
          console.log('Found completion data:', completion);
          completionData = {
            installer_notes: completion.installer_notes,
            photos: Array.isArray(completion.photos) 
              ? completion.photos 
              : typeof completion.photos === 'string' 
                ? JSON.parse(completion.photos || '[]') 
                : [],
            completed_at: completion.completed_at
          };
        } else {
          console.log('No completion data found for job_id:', acceptedJob.id);
        }
      }

      // Set all the data
      setOrderData({
        available_job: {
          id: availableJob.id,
          property_address: availableJob.property_address,
          sign_type: availableJob.sign_type,
          order_type: availableJob.order_type,
          status: availableJob.status,
          special_instructions: availableJob.special_instructions,
          created_at: availableJob.created_at,
          payment_amount: availableJob.payment_amount,
          priority: availableJob.priority,
          riders: Array.isArray(availableJob.riders) ? availableJob.riders as string[] : []
        },
        accepted_job: acceptedJob ? {
          id: acceptedJob.id,
          status: acceptedJob.status,
          accepted_at: acceptedJob.accepted_at,
          scheduled_date: acceptedJob.scheduled_date,
          completed_at: acceptedJob.completed_at
        } : undefined,
        completion: completionData
      });

    } catch (error) {
      console.error('Error fetching order details:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return <CheckCircle className="w-5 h-5 text-green-600" />;
      case "in_progress": return <Clock className="w-5 h-5 text-blue-600" />;
      case "claimed": return <Clock className="w-5 h-5 text-blue-600" />;
      default: return <Clock className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "in_progress": return "bg-blue-100 text-blue-800";
      case "claimed": return "bg-blue-100 text-blue-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!order) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Order Details</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="text-center py-8">Loading order details...</div>
        ) : orderData ? (
          <div className="space-y-6">
            {/* Check if this is a completed cycle with both installation and removal */}
            {order.installJob && order.removeJob ? (
              <Tabs defaultValue="installation" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="installation">Post Up / Installation</TabsTrigger>
                  <TabsTrigger value="removal">Post Down / Removal</TabsTrigger>
                </TabsList>
                
                <TabsContent value="installation" className="space-y-6 mt-6">
                  {/* Installation Job Details */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="w-5 h-5" />
                        Installation Job Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600">Job ID</label>
                          <p className="font-mono text-sm bg-gray-50 p-2 rounded">{order.installJob.id}</p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600">Status</label>
                          <div className="flex items-center gap-2 mt-1">
                            {getStatusIcon(order.installJob.status)}
                            <Badge className={getStatusColor(order.installJob.status)}>
                              {order.installJob.status.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-600 flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          Property Address
                        </label>
                        <p className="mt-1 p-2 bg-gray-50 rounded">{order.propertyAddress}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600">Sign Type</label>
                          <p className="mt-1 font-medium">{order.installJob.sign_type}</p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600">Install Date</label>
                          <p className="mt-1">{order.installDate ? formatDate(order.installDate) : 'N/A'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="removal" className="space-y-6 mt-6">
                  {/* Removal Job Details */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="w-5 h-5" />
                        Removal Job Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600">Job ID</label>
                          <p className="font-mono text-sm bg-gray-50 p-2 rounded">{order.removeJob.id}</p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600">Status</label>
                          <div className="flex items-center gap-2 mt-1">
                            {getStatusIcon(order.removeJob.status)}
                            <Badge className={getStatusColor(order.removeJob.status)}>
                              {order.removeJob.status.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-600 flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          Property Address
                        </label>
                        <p className="mt-1 p-2 bg-gray-50 rounded">{order.propertyAddress}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600">Sign Type</label>
                          <p className="mt-1 font-medium">{order.removeJob.sign_type}</p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600">Removal Date</label>
                          <p className="mt-1">{order.endDate ? formatDate(order.endDate) : 'N/A'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            ) : (
              /* Single Job View - Original functionality */
              <div>
                {/* Basic Order Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Order Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Order ID</label>
                        <p className="font-mono text-sm bg-gray-50 p-2 rounded">{orderData.available_job.id}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Status</label>
                        <div className="flex items-center gap-2 mt-1">
                          {getStatusIcon(orderData.available_job.status)}
                          <Badge className={getStatusColor(orderData.available_job.status)}>
                            {orderData.available_job.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-600 flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        Property Address
                      </label>
                      <p className="mt-1 p-2 bg-gray-50 rounded">{orderData.available_job.property_address}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Sign Type</label>
                        <p className="mt-1 font-medium">{orderData.available_job.sign_type}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Order Type</label>
                        <Badge variant={orderData.available_job.order_type === 'installation' ? 'default' : 'destructive'}>
                          {orderData.available_job.order_type === 'installation' ? 'Post Up' : 'Post Down'}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {profile?.role !== 'installer' && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Payment Amount</label>
                          <p className="mt-1 font-semibold text-green-600">${orderData.available_job.payment_amount}</p>
                        </div>
                      )}
                      <div>
                        <label className="text-sm font-medium text-gray-600">Priority</label>
                        <Badge variant={orderData.available_job.priority === 'high' ? 'destructive' : 'default'}>
                          {orderData.available_job.priority}
                        </Badge>
                      </div>
                    </div>

                    {orderData.available_job.riders && orderData.available_job.riders.length > 0 && (
                      <div>
                        <label className="text-sm font-medium text-gray-600">Riders</label>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {orderData.available_job.riders.map((rider, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {rider}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {orderData.available_job.special_instructions && (
                      <div>
                        <label className="text-sm font-medium text-gray-600">Special Instructions</label>
                        <p className="mt-1 p-2 bg-gray-50 rounded">{orderData.available_job.special_instructions}</p>
                      </div>
                    )}

                    <div>
                      <label className="text-sm font-medium text-gray-600 flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        Created Date
                      </label>
                      <p className="mt-1">{formatDate(orderData.available_job.created_at)}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Job Progress Information - If job has been accepted */}
                {orderData.accepted_job && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-600" />
                        Job Progress
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600">Job Status</label>
                          <div className="flex items-center gap-2 mt-1">
                            {getStatusIcon(orderData.accepted_job.status)}
                            <Badge className={getStatusColor(orderData.accepted_job.status)}>
                              {orderData.accepted_job.status.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600">Accepted At</label>
                          <p className="mt-1">{formatDate(orderData.accepted_job.accepted_at)}</p>
                        </div>
                      </div>

                      {orderData.accepted_job.scheduled_date && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Scheduled Date</label>
                          <p className="mt-1">{formatDate(orderData.accepted_job.scheduled_date)}</p>
                        </div>
                      )}

                      {orderData.accepted_job.completed_at && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Completed At</label>
                          <p className="mt-1">{formatDate(orderData.accepted_job.completed_at)}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Installation Completion Details - Only for completed jobs */}
                {orderData.completion && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-green-600" />
                        {orderData.available_job.order_type === 'installation' ? 'Installation' : 'Removal'} Completion
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600 flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          Completed At
                        </label>
                        <p className="mt-1">{formatDate(orderData.completion.completed_at)}</p>
                      </div>

                      {orderData.completion.installer_notes && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Installer Notes</label>
                          <p className="mt-1 p-3 bg-blue-50 border border-blue-200 rounded">
                            {orderData.completion.installer_notes}
                          </p>
                        </div>
                      )}

                      {orderData.completion.photos && orderData.completion.photos.length > 0 && (
                        <div>
                          <label className="text-sm font-medium text-gray-600 flex items-center gap-1 mb-3">
                            <Camera className="w-4 h-4" />
                            Completion Photos ({orderData.completion.photos.length})
                          </label>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {orderData.completion.photos.map((photo: any, index: number) => (
                              <div key={index} className="relative">
                                <img
                                  src={photo.url || photo}
                                  alt={`Completion photo ${index + 1}`}
                                  className="w-full h-48 object-cover rounded-lg border border-gray-200 shadow-sm"
                                  onError={(e) => {
                                    console.error('Failed to load image:', photo);
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                                {photo.caption && (
                                  <p className="mt-2 text-sm text-gray-600 italic">{photo.caption}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">Failed to load order details</div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default OrderDetailModal;