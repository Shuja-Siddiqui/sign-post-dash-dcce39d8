import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import ChargeConfirmationModal from "./ChargeConfirmationModal";

interface ReportLostModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSign: any;
  onReportComplete: () => void;
}

const ReportLostModal = ({ isOpen, onClose, activeSign, onReportComplete }: ReportLostModalProps) => {
  const [priority, setPriority] = useState<"normal" | "high">("normal");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showChargeConfirmation, setShowChargeConfirmation] = useState(false);
  const { toast } = useToast();

  const handleInitialSubmit = () => {
    setShowChargeConfirmation(true);
  };

  const handleConfirmedSubmit = async () => {
    if (!activeSign) return;

    setIsSubmitting(true);
    try {
      // Step 1: Mark the current job as lost in installation_notes
      await supabase
        .from('accepted_jobs')
        .update({
          installation_notes: `LOST: ${additionalNotes || 'Sign reported as lost'}`
        })
        .eq('id', activeSign.id);

      // Step 2: Get the original available job details
      const { data: originalJob } = await supabase
        .from('available_jobs')
        .select('*')
        .eq('id', activeSign.available_job_id)
        .single();

      if (!originalJob) {
        throw new Error('Original job not found');
      }

      // Step 3: Calculate payment for replacement job
      const baseRate = originalJob.order_type === 'installation' ? 75 : 50;
      const priorityMultiplier = priority === 'high' ? 1.5 : 1;
      const paymentAmount = Math.round(baseRate * priorityMultiplier);

      // Step 4: Create deadline (3 days from now for normal, 1 day for urgent)
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + (priority === 'high' ? 1 : 3));

      // Step 5: Create new replacement job
      const replacementInstructions = `${originalJob.special_instructions || ''}\n\nREPLACEMENT JOB: The sign is lost, please replace it. ${additionalNotes}`.trim();

      const { error: insertError } = await supabase
        .from('available_jobs')
        .insert({
          agent_id: originalJob.agent_id,
          agent_name: originalJob.agent_name,
          agent_company: originalJob.agent_company,
          property_address: originalJob.property_address,
          coordinates: originalJob.coordinates,
          sign_type: originalJob.sign_type,
          order_type: 'installation', // Always installation for replacement
          number_of_posts: originalJob.number_of_posts || 1,
          estimated_time: 45, // Standard installation time
          payment_amount: paymentAmount,
          priority: priority,
          deadline: deadline.toISOString(),
          special_instructions: replacementInstructions,
          sign_placements: originalJob.sign_placements || [],
          territory_zip_codes: originalJob.territory_zip_codes
        });

      if (insertError) throw insertError;

      toast({
        title: "Sign Replacement Requested",
        description: `A replacement job has been created with ${priority} priority. Payment: $${paymentAmount}`,
      });

      onReportComplete();
      setShowChargeConfirmation(false);
      onClose();
    } catch (error) {
      console.error('Error reporting lost sign:', error);
      toast({
        title: "Error",
        description: "Failed to report lost sign. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setPriority("normal");
    setAdditionalNotes("");
    setShowChargeConfirmation(false);
    onClose();
  };

  if (!activeSign) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-600" />
            Report Lost Sign
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <h4 className="font-medium text-red-800 mb-2">Sign Details</h4>
            <p className="text-sm text-red-700">
              <strong>Property:</strong> {activeSign.property_address}
            </p>
            <p className="text-sm text-red-700">
              <strong>Sign Type:</strong> {activeSign.sign_type}
            </p>
            <p className="text-sm text-red-700">
              <strong>Job ID:</strong> {activeSign.job_id}
            </p>
          </div>

          <div>
            <Label className="text-base font-medium">Replacement Priority</Label>
            <p className="text-sm text-gray-600 mb-3">
              Set the priority for the replacement job
            </p>
            <RadioGroup value={priority} onValueChange={(value: "normal" | "high") => setPriority(value)}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="normal" id="normal" />
                <Label htmlFor="normal" className="flex-1">
                  <div>
                    <div className="font-medium">Normal Priority</div>
                    <div className="text-sm text-gray-600">3-day deadline • $75 payment</div>
                  </div>
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="high" id="high" />
                <Label htmlFor="high" className="flex-1">
                  <div>
                    <div className="font-medium">High Priority</div>
                    <div className="text-sm text-gray-600">1-day deadline • $112 payment (50% bonus)</div>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </div>

          <div>
            <Label htmlFor="notes">Additional Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Describe circumstances of loss, special replacement instructions, etc."
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              className="mt-1"
              rows={3}
            />
          </div>

          <div className="flex space-x-3 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex-1"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleInitialSubmit}
              disabled={isSubmitting}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white"
            >
              <Package className="w-4 h-4 mr-2" />
              Continue to Charges
            </Button>
          </div>
        </div>
      </DialogContent>

      <ChargeConfirmationModal
        isOpen={showChargeConfirmation}
        onClose={() => setShowChargeConfirmation(false)}
        onConfirm={handleConfirmedSubmit}
        activeSign={activeSign}
        priority={priority}
      />
    </Dialog>
  );
};

export default ReportLostModal;