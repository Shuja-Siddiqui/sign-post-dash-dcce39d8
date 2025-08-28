import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, MapPin, Clock, DollarSign, Calendar, User, Package, AlertCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface JobDetailsModalProps {
  job: {
    id: string;
    property_address: string;
    estimated_time: number;
    payment_amount: number;
    priority: string;
    sign_type: string;
    distance?: number;
    coordinates: { lat: number; lng: number } | null;
    agent_name: string;
    agent_company?: string;
    deadline: string;
    order_type: string;
    special_instructions?: string;
    number_of_posts?: number;
    sign_placements?: any[];
    territory_zip_codes?: string[];
    riders?: string[];
  };
  onClose: () => void;
  onClaimJob: (jobId: string) => void;
}

export const JobDetailsModal: React.FC<JobDetailsModalProps> = ({ job, onClose, onClaimJob }) => {
  const { profile } = useAuth();
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': case 'high': return 'bg-destructive';
      case 'normal': return 'bg-primary';
      default: return 'bg-muted';
    }
  };

  const formatDeadline = (deadline: string) => {
    const date = new Date(deadline);
    return date.toLocaleDateString() + ' at ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getDirectionsUrl = () => {
    if (!job.coordinates) return '';
    return `https://www.google.com/maps/dir/?api=1&destination=${job.coordinates.lat},${job.coordinates.lng}`;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xl font-semibold">
            {job.order_type === 'installation' ? 'Sign Installation' : 'Sign Removal'} Details
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Property Information */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="flex-1">
                <h3 className="font-medium text-lg">{job.property_address}</h3>
                {job.distance && job.distance < 999 && (
                  <p className="text-sm text-muted-foreground">
                    {Math.round(job.distance * 10) / 10} miles away
                  </p>
                )}
                {job.coordinates && (
                  <Button 
                    variant="link" 
                    className="p-0 h-auto text-primary"
                    onClick={() => window.open(getDirectionsUrl(), '_blank')}
                  >
                    Get Directions
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Job Details Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">Est. Time: {job.estimated_time} minutes</span>
            </div>
            {profile?.role !== 'installer' && (
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">${job.payment_amount}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">Deadline: {formatDeadline(job.deadline)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{job.sign_type} Sign</span>
            </div>
          </div>

          {/* Agent Information */}
          <div className="border rounded-lg p-4 bg-muted/50">
            <div className="flex items-center gap-2 mb-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Agent Information</span>
            </div>
            <p className="text-sm">{job.agent_name}</p>
            {job.agent_company && (
              <p className="text-sm text-muted-foreground">{job.agent_company}</p>
            )}
          </div>

          {/* Priority & Status */}
          <div className="flex gap-2">
            <Badge className={getPriorityColor(job.priority)}>
              {job.priority === 'high' ? 'Urgent' : job.priority} Priority
            </Badge>
            <Badge variant="outline">{job.order_type}</Badge>
            {job.number_of_posts && job.number_of_posts > 1 && (
              <Badge variant="secondary">{job.number_of_posts} Posts</Badge>
            )}
          </div>

          {/* Installation Details (for installations) */}
          {job.order_type === 'installation' && (
            <div className="border rounded-lg p-4">
              <h4 className="font-medium mb-2">Installation Details</h4>
              <div className="space-y-2 text-sm">
                <p><strong>Number of Posts:</strong> {job.number_of_posts || 1}</p>
                {job.riders && job.riders.length > 0 && (
                  <div>
                    <p><strong>Riders:</strong></p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {job.riders.map((rider, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          {rider}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                {job.sign_placements && job.sign_placements.length > 0 && (
                  <p><strong>Placement Instructions:</strong> Specific positions marked on property layout</p>
                )}
                {job.territory_zip_codes && (
                  <p><strong>Territory:</strong> {job.territory_zip_codes.join(', ')}</p>
                )}
              </div>
            </div>
          )}

          {/* Special Instructions */}
          {job.special_instructions && (
            <div className="border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">Special Instructions</span>
              </div>
              <p className="text-sm text-muted-foreground">{job.special_instructions}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <Button 
              onClick={() => onClaimJob(job.id)}
              className="flex-1"
            >
              Claim This Job
            </Button>
            <Button 
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Close
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};