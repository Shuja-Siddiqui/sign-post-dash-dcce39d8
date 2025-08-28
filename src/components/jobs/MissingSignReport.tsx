
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, FileText, MapPin, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface MissingSignReportProps {
  propertyAddress: string;
  signType: string;
  expectedSignId?: string;
  removalOrderId: string;
  onReportSubmitted: () => void;
  onCancel: () => void;
}

const MissingSignReport = ({
  propertyAddress,
  signType,
  expectedSignId,
  removalOrderId,
  onReportSubmitted,
  onCancel
}: MissingSignReportProps) => {
  const [reportDetails, setReportDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSubmitReport = async () => {
    setIsSubmitting(true);
    
    // Simulate API call to report missing sign
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log("Missing sign reported:", {
      propertyAddress,
      signType,
      expectedSignId,
      removalOrderId,
      reportDetails,
      reportedAt: new Date()
    });

    toast({
      title: "Missing Sign Reported",
      description: "The missing sign has been reported and the agent will be notified to order a replacement.",
    });

    setIsSubmitting(false);
    onReportSubmitted();
  };

  return (
    <Card className="border-orange-200 bg-orange-50">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold text-orange-800 flex items-center">
          <AlertTriangle className="w-5 h-5 mr-2" />
          Report Missing Sign
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-white p-3 rounded-lg border">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium">Property:</span>
            <div className="flex items-center text-sm text-gray-600">
              <MapPin className="w-4 h-4 mr-1" />
              {propertyAddress}
            </div>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium">Expected Sign Type:</span>
            <Badge className="bg-orange-100 text-orange-800">{signType}</Badge>
          </div>
          {expectedSignId && (
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium">Expected Sign ID:</span>
              <span className="text-sm text-gray-600 font-mono">{expectedSignId}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="font-medium">Removal Order:</span>
            <span className="text-sm text-gray-600 font-mono">{removalOrderId}</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">
            Report Details (Optional)
          </label>
          <Textarea
            placeholder="Describe what you found at the property (e.g., no sign present, sign damaged beyond removal, etc.)"
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            className="min-h-20"
          />
        </div>

        <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200">
          <div className="flex items-start">
            <AlertTriangle className="w-4 h-4 text-yellow-600 mr-2 mt-0.5" />
            <div className="text-sm text-yellow-800">
              <p className="font-medium mb-1">What happens next:</p>
              <ul className="text-xs space-y-1">
                <li>• The agent will be notified of the missing sign</li>
                <li>• This removal order will be marked as "sign not found"</li>
                <li>• The agent can order a replacement from inventory if needed</li>
                <li>• You will still be compensated for the removal attempt</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex space-x-3">
          <Button
            onClick={handleSubmitReport}
            disabled={isSubmitting}
            className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
          >
            {isSubmitting ? (
              <>
                <FileText className="w-4 h-4 mr-2 animate-pulse" />
                Submitting Report...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 mr-2" />
                Submit Missing Sign Report
              </>
            )}
          </Button>
          
          <Button
            onClick={onCancel}
            variant="outline"
            className="flex-1 border-gray-300 text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default MissingSignReport;
