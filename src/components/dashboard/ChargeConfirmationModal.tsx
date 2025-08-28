import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CreditCard, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ChargeConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  activeSign: any;
  priority: "normal" | "high";
}

const ChargeConfirmationModal = ({ isOpen, onClose, onConfirm, activeSign, priority }: ChargeConfirmationModalProps) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const getChargeDetails = () => {
    const baseRate = 75; // Installation rate
    const priorityMultiplier = priority === 'high' ? 1.5 : 1;
    const amount = Math.round(baseRate * priorityMultiplier);
    const deadline = priority === 'high' ? '1 day' : '3 days';
    
    return { amount, deadline };
  };

  const handleConfirm = async () => {
    setIsProcessing(true);
    try {
      await onConfirm();
    } finally {
      setIsProcessing(false);
    }
  };

  if (!activeSign) return null;

  const { amount, deadline } = getChargeDetails();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-blue-600" />
            Confirm Replacement Charge
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
              <h4 className="font-medium text-orange-800">Replacement Installation Required</h4>
            </div>
            <p className="text-sm text-orange-700">
              Reporting this sign as lost will create a new installation job that will be charged to your account.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Property:</span>
              <span className="text-sm font-medium">{activeSign.property_address}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Sign Type:</span>
              <span className="text-sm font-medium">{activeSign.sign_type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Priority:</span>
              <Badge variant={priority === 'high' ? 'destructive' : 'secondary'}>
                {priority === 'high' ? 'High Priority' : 'Normal Priority'}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Deadline:</span>
              <span className="text-sm font-medium">{deadline}</span>
            </div>
          </div>

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="font-medium text-blue-800">Total Charge:</span>
              <span className="text-xl font-bold text-blue-800">${amount}</span>
            </div>
            <p className="text-sm text-blue-700 mt-1">
              This amount will be charged to your account upon confirmation.
            </p>
          </div>

          <div className="flex space-x-3 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1"
              disabled={isProcessing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isProcessing}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white"
            >
              {isProcessing ? (
                "Processing..."
              ) : (
                <>
                  <Package className="w-4 h-4 mr-2" />
                  Confirm & Pay ${amount}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ChargeConfirmationModal;