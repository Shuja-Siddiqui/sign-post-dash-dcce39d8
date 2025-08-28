
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Package, RefreshCw, CheckCircle } from "lucide-react";
import { SignType, DeployedSign, SignInventory } from "@/types/sign";

interface LostSignHandlerProps {
  deployedSign: DeployedSign;
  onReplace: (signId: string, replacementType: SignType) => void;
  onMarkLost: (signId: string) => void;
  availableInventory: SignInventory[];
}

const LostSignHandler = ({ deployedSign, onReplace, onMarkLost, availableInventory }: LostSignHandlerProps) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const handleReplace = async () => {
    setIsProcessing(true);
    // Check if we have inventory available
    const availableSign = availableInventory.find(
      inv => inv.signType === deployedSign.signType && inv.inStorage > 0
    );

    if (availableSign) {
      onReplace(deployedSign.id, deployedSign.signType);
    }
    
    setTimeout(() => setIsProcessing(false), 1000);
  };

  const handleMarkLost = () => {
    onMarkLost(deployedSign.id);
  };

  const availableSign = availableInventory.find(
    inv => inv.signType === deployedSign.signType
  );

  const canReplace = availableSign && availableSign.inStorage > 0;

  return (
    <Card className="border-orange-200 bg-orange-50">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold text-orange-800 flex items-center">
          <AlertTriangle className="w-5 h-5 mr-2" />
          Sign Replacement Required
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-white p-3 rounded-lg border">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium">Property:</span>
            <span className="text-sm text-gray-600">{deployedSign.propertyAddress}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium">Sign Type:</span>
            <Badge className="bg-orange-100 text-orange-800">{deployedSign.signType}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-medium">Available in Storage:</span>
            <span className={`font-semibold ${canReplace ? 'text-green-600' : 'text-red-600'}`}>
              {availableSign?.inStorage || 0}
            </span>
          </div>
        </div>

        <div className="flex space-x-3">
          <Button
            onClick={handleReplace}
            disabled={!canReplace || isProcessing}
            className="flex-1 bg-green-500 hover:bg-green-600 text-white"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Replacing...
              </>
            ) : (
              <>
                <Package className="w-4 h-4 mr-2" />
                Replace from Storage
              </>
            )}
          </Button>
          
          <Button
            onClick={handleMarkLost}
            variant="outline"
            className="flex-1 border-red-300 text-red-600 hover:bg-red-50"
          >
            <AlertTriangle className="w-4 h-4 mr-2" />
            Mark as Lost
          </Button>
        </div>

        {!canReplace && (
          <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
            No signs of this type available in storage. Please restock before replacing.
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LostSignHandler;
