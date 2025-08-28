import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { MapPin, Clock, DollarSign, User, Building, Calendar, AlertTriangle, Package } from 'lucide-react';

interface Job {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  deadline: string;
  status: string;
  agent_name: string;
  agent_company: string;
  assigned_installer?: string;
  user_id?: string;
  installer_payment_rate?: number;
  signpostdash_fee?: number;
  payment_amount: number;
  estimated_time: number;
  distance?: number;
  completed_at?: string;
  installation_notes?: string;
  special_instructions?: string;
  riders?: string[];
  coordinates?: any;
  number_of_posts?: number;
  sign_placements?: any;
  territory_zip_codes?: string[];
  created_at?: string;
  updated_at?: string;
  scheduled_date?: string;
}

interface JobDetailsModalProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
  getPriorityColor: (priority: string) => any;
}

const JobDetailsModal = ({ job, isOpen, onClose, getPriorityColor }: JobDetailsModalProps) => {
  if (!job) return null;

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Job Details - {job.property_address}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Package className="h-4 w-4" />
                Basic Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Property Address</label>
                  <p className="text-sm">{job.property_address}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Sign Type</label>
                  <p className="text-sm">{job.sign_type}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Order Type</label>
                  <p className="text-sm capitalize">{job.order_type}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <Badge variant="secondary" className="mt-1">
                    {job.status === 'pending' ? 'CLAIMED & SCHEDULED' : job.status.toUpperCase()}
                  </Badge>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Priority</label>
                  <Badge variant={getPriorityColor(job.priority)} className="mt-1">
                    {job.priority} priority
                  </Badge>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Number of Posts</label>
                  <p className="text-sm">{job.number_of_posts || 1}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Agent Information */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <User className="h-4 w-4" />
                Agent Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Agent Name</label>
                  <p className="text-sm">{job.agent_name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Company</label>
                  <p className="text-sm">{job.agent_company || 'N/A'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Payment Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Total Payment</label>
                  <p className="text-lg font-semibold text-green-600">${job.payment_amount}</p>
                </div>
                {job.installer_payment_rate && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Installer Rate</label>
                    <p className="text-sm">${job.installer_payment_rate}</p>
                  </div>
                )}
                {job.signpostdash_fee && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">SignPostDash Fee</label>
                    <p className="text-sm">${job.signpostdash_fee}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Schedule Information */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Schedule Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Estimated Time</label>
                  <p className="text-sm flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {job.estimated_time} minutes
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Deadline</label>
                  <p className="text-sm">{formatDate(job.deadline)}</p>
                </div>
                {job.scheduled_date && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Scheduled Date</label>
                    <p className="text-sm">{formatDate(job.scheduled_date)}</p>
                  </div>
                )}
                {job.completed_at && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Completed At</label>
                    <p className="text-sm">{formatDate(job.completed_at)}</p>
                  </div>
                )}
                {job.distance && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Distance</label>
                    <p className="text-sm">{job.distance.toFixed(1)} miles</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Special Instructions & Riders */}
          {(job.special_instructions || (job.riders && job.riders.length > 0)) && (
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Special Instructions & Riders
                </h3>
                <div className="space-y-4">
                  {job.special_instructions && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Special Instructions</label>
                      <p className="text-sm mt-1 p-2 bg-muted rounded">{job.special_instructions}</p>
                    </div>
                  )}
                  {job.riders && job.riders.length > 0 && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Riders</label>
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
              </CardContent>
            </Card>
          )}

          {/* Installation Notes */}
          {job.installation_notes && (
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold mb-3">Installation Notes</h3>
                <p className="text-sm p-2 bg-muted rounded">{job.installation_notes}</p>
              </CardContent>
            </Card>
          )}

          {/* Metadata */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3">Job Metadata</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-muted-foreground">
                <div>
                  <label className="text-sm font-medium">Job ID</label>
                  <p className="font-mono">{job.id}</p>
                </div>
                {job.created_at && (
                  <div>
                    <label className="text-sm font-medium">Created At</label>
                    <p>{formatDate(job.created_at)}</p>
                  </div>
                )}
                {job.updated_at && (
                  <div>
                    <label className="text-sm font-medium">Last Updated</label>
                    <p>{formatDate(job.updated_at)}</p>
                  </div>
                )}
                {job.territory_zip_codes && job.territory_zip_codes.length > 0 && (
                  <div>
                    <label className="text-sm font-medium">Territory Zip Codes</label>
                    <p>{job.territory_zip_codes.join(', ')}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default JobDetailsModal;