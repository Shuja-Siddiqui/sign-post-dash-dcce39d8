
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Star, MapPin, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface InstallerApprovalScreenProps {
  installerName: string;
  installerId: string;
  referralCode: string;
  agentEmail: string;
  onApproval: (approved: boolean) => void;
}

const InstallerApprovalScreen = ({
  installerName,
  installerId,
  referralCode,
  agentEmail,
  onApproval
}: InstallerApprovalScreenProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  // Mock installer data - in real app this would come from the backend
  const installerProfile = {
    name: installerName,
    company: "Pro Sign Installations",
    rating: 4.8,
    totalJobs: 156,
    responseTime: "2 hours avg",
    serviceAreas: ["Downtown", "Westside", "North End"],
    yearsExperience: 3,
    specialties: ["Residential", "Commercial", "Rush Orders"]
  };

  const handleApproval = async (approved: boolean) => {
    setIsProcessing(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log("Installer approval decision:", {
      installerId,
      installerName,
      agentEmail,
      referralCode,
      approved,
      timestamp: new Date()
    });

    toast({
      title: approved ? "Installer Approved!" : "Request Declined",
      description: approved 
        ? `${installerName} is now your default installer with priority access to your jobs.`
        : "You can always change your installer preferences later in settings.",
    });

    setIsProcessing(false);
    onApproval(approved);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl border-0">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-4">
            <Avatar className="w-16 h-16 mx-auto">
              <AvatarFallback className="bg-gradient-to-r from-blue-400 to-purple-500 text-white text-lg">
                {installerName.split(' ').map(n => n[0]).join('')}
              </AvatarFallback>
            </Avatar>
          </div>
          <CardTitle className="text-xl text-gray-900">
            {installerName} wants to be your default installer
          </CardTitle>
          <p className="text-gray-600 text-sm">
            Do you approve this partnership?
          </p>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Installer Profile */}
          <div className="bg-gray-50 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-700">Company:</span>
              <span className="text-gray-900">{installerProfile.company}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-700">Rating:</span>
              <div className="flex items-center">
                <Star className="w-4 h-4 text-yellow-400 fill-current mr-1" />
                <span className="text-gray-900">{installerProfile.rating}</span>
                <span className="text-gray-500 text-sm ml-1">({installerProfile.totalJobs} jobs)</span>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-700">Response Time:</span>
              <span className="text-gray-900">{installerProfile.responseTime}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-700">Experience:</span>
              <span className="text-gray-900">{installerProfile.yearsExperience} years</span>
            </div>
          </div>

          {/* Service Areas */}
          <div>
            <div className="flex items-center mb-2">
              <MapPin className="w-4 h-4 text-gray-500 mr-2" />
              <span className="font-medium text-gray-700">Service Areas:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {installerProfile.serviceAreas.map((area) => (
                <Badge key={area} variant="outline" className="text-xs">
                  {area}
                </Badge>
              ))}
            </div>
          </div>

          {/* Specialties */}
          <div>
            <div className="flex items-center mb-2">
              <Star className="w-4 h-4 text-gray-500 mr-2" />
              <span className="font-medium text-gray-700">Specialties:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {installerProfile.specialties.map((specialty) => (
                <Badge key={specialty} variant="outline" className="text-xs bg-blue-50 text-blue-700">
                  {specialty}
                </Badge>
              ))}
            </div>
          </div>

          {/* Benefits */}
          <div className="bg-green-50 p-4 rounded-lg border border-green-200">
            <h4 className="font-medium text-green-800 mb-2">Partnership Benefits:</h4>
            <ul className="text-sm text-green-700 space-y-1">
              <li>• Priority service for all your sign installations</li>
              <li>• Streamlined communication and scheduling</li>
              <li>• Consistent, reliable service</li>
              <li>• Faster response times for urgent requests</li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-3">
            <Button
              onClick={() => handleApproval(true)}
              disabled={isProcessing}
              className="flex-1 bg-green-500 hover:bg-green-600 text-white"
            >
              {isProcessing ? (
                "Processing..."
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Accept Partnership
                </>
              )}
            </Button>
            
            <Button
              onClick={() => handleApproval(false)}
              disabled={isProcessing}
              variant="outline"
              className="flex-1 border-gray-300 text-gray-600 hover:bg-gray-50"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Decline
            </Button>
          </div>

          <p className="text-xs text-gray-500 text-center">
            You can change your installer preferences anytime in your account settings.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default InstallerApprovalScreen;
