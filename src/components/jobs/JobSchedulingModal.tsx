import React, { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

interface JobSchedulingModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: {
    id: string;
    property_address: string;
    sign_type: string;
    order_type: string;
    deadline: string;
    agent_name: string;
    agent_company?: string;
    payment_amount: number;
    priority: string;
    special_instructions?: string;
  } | null;
  onConfirm: (jobId: string, scheduledDate: Date) => void;
  isLoading?: boolean;
}

export const JobSchedulingModal = ({
  isOpen,
  onClose,
  job,
  onConfirm,
  isLoading = false
}: JobSchedulingModalProps) => {
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [showCalendar, setShowCalendar] = useState(false);
  const { profile } = useAuth();

  if (!job) return null;

  const today = new Date();
  const deadline = new Date(job.deadline);
  
  // Ensure deadline is not before today
  const maxDate = deadline < today ? today : deadline;

  const handleConfirm = () => {
    if (selectedDate) {
      onConfirm(job.id, selectedDate);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'high':
        return 'destructive';
      case 'normal':
        return 'secondary';
      case 'low':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  const formatDeadline = (deadline: string) => {
    return format(new Date(deadline), "PPP p");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Schedule Job</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Job Details Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">{job.property_address}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-medium">{job.sign_type}</span>
                <Badge variant={getPriorityColor(job.priority)}>
                  {job.priority}
                </Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Type:</span>
                <span className="capitalize font-medium">{job.order_type}</span>
              </div>
              
              {/* Hide payment info from installers */}
              {profile?.role !== 'installer' && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Payment:</span>
                  <span className="font-medium">${job.payment_amount}</span>
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Agent:</span>
                <span className="font-medium text-right">{job.agent_name}</span>
              </div>
              
              {job.agent_company && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Company:</span>
                  <span className="font-medium text-right">{job.agent_company}</span>
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Deadline:</span>
                <span className="font-medium text-right">{formatDeadline(job.deadline)}</span>
              </div>
              
              {job.special_instructions && (
                <div className="space-y-1">
                  <span className="text-sm text-muted-foreground">Instructions:</span>
                  <p className="text-sm bg-muted p-2 rounded">
                    {job.special_instructions}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Date Picker */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Installation Date:</label>
            <Popover open={showCalendar} onOpenChange={setShowCalendar}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !selectedDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    setShowCalendar(false);
                  }}
                  disabled={(date) => date < today || date > maxDate}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
              Choose a date between today and {format(maxDate, "PPP")}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-2 pt-4">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button 
              onClick={handleConfirm} 
              disabled={!selectedDate || isLoading}
              className="flex-1"
            >
              {isLoading ? "Scheduling..." : "Confirm Schedule"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};