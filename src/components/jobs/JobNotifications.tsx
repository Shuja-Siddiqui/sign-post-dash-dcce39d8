
import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, X, MapPin, Clock, DollarSign } from "lucide-react";
import { JobOpportunity } from "@/types/job";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface JobNotificationsProps {
  onJobSelect: (job: JobOpportunity) => void;
}

const JobNotifications = ({ onJobSelect }: JobNotificationsProps) => {
  const [notifications, setNotifications] = useState<JobOpportunity[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const { toast } = useToast();
  const { profile } = useAuth();

  useEffect(() => {
    // Simulate receiving real-time job notifications
    const interval = setInterval(() => {
      const shouldAddNotification = Math.random() > 0.7;
      
      if (shouldAddNotification && notifications.length < 3) {
        // Miami-Dade area properties only
        const miamiProperties = [
          { address: "789 Biscayne Blvd, Miami, FL 33132", coords: { lat: 25.7887, lng: -80.1876 } },
          { address: "321 Ocean Drive, Miami Beach, FL 33139", coords: { lat: 25.7814, lng: -80.1300 } },
          { address: "654 SW 8th St, Miami, FL 33130", coords: { lat: 25.7664, lng: -80.2072 } },
          { address: "987 Coral Way, Coral Gables, FL 33145", coords: { lat: 25.7481, lng: -80.2547 } },
          { address: "147 NE 1st Ave, Miami, FL 33132", coords: { lat: 25.7753, lng: -80.1901 } }
        ];
        
        const selectedProperty = miamiProperties[Math.floor(Math.random() * miamiProperties.length)];
        
        const newJob: JobOpportunity = {
          id: `notification-${Date.now()}`,
          propertyAddress: selectedProperty.address,
          coordinates: selectedProperty.coords,
          signType: ["For Sale", "Sold", "Open House"][Math.floor(Math.random() * 3)] as any,
          orderType: Math.random() > 0.5 ? "installation" : "removal",
          estimatedTime: Math.floor(Math.random() * 60) + 15,
          distance: Math.round((Math.random() * 10 + 1) * 10) / 10,
          priority: ["high", "normal", "low"][Math.floor(Math.random() * 3)] as any,
          deadline: new Date(Date.now() + 48 * 60 * 60 * 1000),
          agentId: `agent-${Math.floor(Math.random() * 100)}`,
          agentName: ["Sarah Johnson", "Mike Wilson", "Lisa Chen"][Math.floor(Math.random() * 3)],
          agentCompany: "Premium Realty",
          paymentAmount: Math.floor(Math.random() * 50) + 45,
          createdAt: new Date(),
          status: "available"
        };

        setNotifications(prev => [newJob, ...prev].slice(0, 3));
        setIsVisible(true);
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [notifications.length]);

  const dismissNotification = (jobId: string) => {
    setNotifications(prev => prev.filter(job => job.id !== jobId));
    if (notifications.length <= 1) {
      setIsVisible(false);
    }
  };

  const handleAcceptFromNotification = async (job: JobOpportunity) => {
    try {
      // Get current user
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('User not authenticated');

      // Insert into accepted_jobs table
      const { error } = await supabase
        .from('accepted_jobs')
        .insert({
          user_id: userData.user.id,
          job_id: job.id,
          property_address: job.propertyAddress,
          sign_type: job.signType,
          order_type: job.orderType,
          estimated_time: job.estimatedTime,
          distance: job.distance,
          priority: job.priority,
          deadline: job.deadline.toISOString(),
          agent_name: job.agentName,
          agent_company: job.agentCompany,
          payment_amount: job.paymentAmount,
          coordinates: job.coordinates,
          special_instructions: job.specialInstructions
        });

      if (error) throw error;

      onJobSelect(job);
      dismissNotification(job.id);
      
      toast({
        title: "Job Accepted!",
        description: `Installation added to your pending list.`,
      });
    } catch (error) {
      console.error('Error accepting job:', error);
      toast({
        title: "Error",
        description: "Failed to accept job. Please try again.",
        variant: "destructive"
      });
    }
  };

  if (!isVisible || notifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 w-80 space-y-2">
      {notifications.map((job) => (
        <Card key={job.id} className="shadow-lg border-0 bg-white animate-slide-in-right">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Bell className="w-4 h-4 text-orange-500" />
                <CardTitle className="text-sm font-medium">New Job Available!</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => dismissNotification(job.id)}
                className="h-6 w-6 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Badge className={
                  job.priority === "high" ? "bg-red-100 text-red-800" :
                  job.priority === "normal" ? "bg-blue-100 text-blue-800" :
                  "bg-gray-100 text-gray-800"
                }>
                  {job.priority} priority
                </Badge>
              </div>
              
              <p className="text-sm text-gray-600 flex items-center">
                <MapPin className="w-3 h-3 mr-1" />
                {job.propertyAddress}
              </p>
              
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="flex items-center">
                  <Clock className="w-3 h-3 mr-1" />
                  {job.estimatedTime} min
                </span>
                <span>{job.distance} miles away</span>
              </div>
              
              <div className="flex space-x-2 pt-2">
                <Button
                  size="sm"
                  onClick={() => handleAcceptFromNotification(job)}
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white text-xs"
                >
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onJobSelect(job)}
                  className="flex-1 text-xs"
                >
                  View Details
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default JobNotifications;
