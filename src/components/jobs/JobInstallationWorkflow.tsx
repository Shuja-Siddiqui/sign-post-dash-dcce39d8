import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Camera, MapPin, Play, CheckCircle, Upload, FileImage } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Job {
  id: string;
  property_address: string;
  sign_type: string;
  order_type: string;
  priority: string;
  payment_amount: number;
  agent_name: string;
  agent_phone?: string;
  installation_location?: string;
  special_instructions?: string;
  status?: string;
  riders?: string[];
}

interface JobInstallationWorkflowProps {
  job: Job | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJobCompleted: (jobId: string) => void;
}

const JobInstallationWorkflow = ({ 
  job, 
  open, 
  onOpenChange, 
  onJobCompleted 
}: JobInstallationWorkflowProps) => {
  // Start at 'installation' step if job is already in_progress, otherwise start at 'details'
  const getInitialStep = () => {
    return job?.status === 'in_progress' ? 'installation' : 'details';
  };
  
  const [step, setStep] = useState<'details' | 'installation' | 'photo' | 'completed'>(getInitialStep());
  const [photo, setPhoto] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  // Reset step when dialog opens/closes or job changes
  React.useEffect(() => {
    if (open && job) {
      setStep(getInitialStep());
      setPhoto(null);
      setDescription('');
    }
  }, [open, job]);

  const handleBeginInstall = async () => {
    if (!job) return;
    
    try {
      const { error } = await supabase
        .from('accepted_jobs')
        .update({ status: 'in_progress' })
        .eq('id', job.id);

      if (error) throw error;
      
      setStep('installation');
      toast({
        title: "Installation Started",
        description: "Job status updated to in progress",
      });
    } catch (error) {
      console.error('Error starting installation:', error);
      toast({
        title: "Error",
        description: "Failed to start installation",
        variant: "destructive",
      });
    }
  };

  const handleTakePhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setPhoto(e.target?.result as string);
        setStep('photo');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCompleteJob = async () => {
    if (!job || !user) return;
    
    setUploading(true);
    try {
      // Save completion details to installation_completions table
      const completionData = {
        job_id: job.id,
        installer_id: user.id,
        photos: photo ? [photo] : [],
        installer_notes: description,
        completed_at: new Date().toISOString(),
        started_at: new Date().toISOString() // Using current time as started time
      };

      const { error: completionError } = await supabase
        .from('installation_completions')
        .insert(completionData);

      if (completionError) throw completionError;

      // Update job status
      const { error: jobError } = await supabase
        .from('accepted_jobs')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString(),
          assigned_installer: user.id
        })
        .eq('id', job.id);

      if (jobError) throw jobError;
      
      setStep('completed');
      onJobCompleted(job.id);
      
      toast({
        title: "Installation Completed!",
        description: "Installation completed successfully!",
      });

      // Reset workflow after 2 seconds
      setTimeout(() => {
        setStep('details');
        setPhoto(null);
        setDescription('');
        onOpenChange(false);
      }, 2000);
      
    } catch (error) {
      console.error('Error completing job:', error);
      toast({
        title: "Error",
        description: "Failed to complete job",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800";
      case "normal": return "bg-blue-100 text-blue-800";
      case "low": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (!job) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" aria-describedby="workflow-description">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <MapPin className="w-5 h-5 mr-2" />
            Installation Workflow
          </DialogTitle>
        </DialogHeader>
        <div id="workflow-description" className="sr-only">
          Complete the installation workflow by following the steps and taking completion photos
        </div>

        {step === 'details' && (
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge className={getPriorityColor(job.priority)}>
                  {job.priority} priority
                </Badge>
                <Badge variant="outline">
                  {job.sign_type}
                </Badge>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Property Address</h3>
                <p className="text-sm text-gray-600 flex items-center">
                  <MapPin className="w-4 h-4 mr-1" />
                  {job.property_address}
                </p>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Order Type</h3>
                <p className="text-sm text-gray-600">{job.order_type}</p>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Agent Contact</h3>
                <p className="text-sm text-gray-900 font-medium">{job.agent_name}</p>
                {job.agent_phone && (
                  <p className="text-sm text-blue-600 font-medium">
                    📞 {job.agent_phone}
                  </p>
                )}
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-1">Payment</h3>
                <p className="text-lg font-bold text-green-600">Your Rate Applied</p>
              </div>

              {job.riders && job.riders.length > 0 && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">Riders</h3>
                  <div className="flex flex-wrap gap-2">
                    {job.riders.map((rider, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {rider}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {job.special_instructions && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">Installation Notes</h3>
                  <p className="text-sm text-gray-600 bg-yellow-50 p-2 rounded border border-yellow-200">
                    {job.special_instructions}
                  </p>
                </div>
              )}

              <div className="bg-blue-50 p-3 rounded border border-blue-200">
                <h4 className="font-medium text-blue-900 mb-1">Installation Location</h4>
                <p className="text-sm text-blue-700">
                  {job.installation_location || "Install sign in front yard, visible from street. Ensure proper spacing from sidewalk and other signage."}
                </p>
              </div>
            </div>

            <Button 
              onClick={handleBeginInstall}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              <Play className="w-4 h-4 mr-2" />
              Begin Installation
            </Button>
          </div>
        )}

        {step === 'installation' && (
          <div className="space-y-4 text-center">
            <div className="bg-orange-50 p-6 rounded-lg border border-orange-200">
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Play className="w-8 h-8 text-orange-600" />
              </div>
              <h3 className="font-medium text-orange-900 mb-2">Installation in Progress</h3>
              <p className="text-sm text-orange-700 mb-4">
                Complete the installation according to the guidelines and take a photo when finished.
              </p>
            </div>

            <div className="space-y-3">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleTakePhoto}
                className="hidden"
                id="photo-input-camera"
              />
              <input
                type="file"
                accept="image/*"
                onChange={handleTakePhoto}
                className="hidden"
                id="photo-input-upload"
              />
              
              <label htmlFor="photo-input-camera">
                <Button asChild className="w-full">
                  <span>
                    <Camera className="w-4 h-4 mr-2" />
                    Take Photo with Camera
                  </span>
                </Button>
              </label>
              
              <label htmlFor="photo-input-upload">
                <Button asChild variant="outline" className="w-full">
                  <span>
                    <FileImage className="w-4 h-4 mr-2" />
                    Upload from Device
                  </span>
                </Button>
              </label>
            </div>
          </div>
        )}

        {step === 'photo' && (
          <div className="space-y-4">
            <div className="text-center">
              <h3 className="font-medium text-gray-900 mb-3">Review Installation Photo</h3>
              {photo && (
                <img 
                  src={photo} 
                  alt="Installation completion" 
                  className="w-full max-h-64 object-cover rounded-lg border"
                />
              )}
            </div>

            <div className="space-y-3">
              <div>
                <Label htmlFor="description">Installation Notes (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Add any notes about the installation..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="flex space-x-2">
              <Button 
                variant="outline" 
                onClick={() => setStep('installation')}
                className="flex-1"
              >
                Retake Photo
              </Button>
              <Button 
                onClick={handleCompleteJob}
                disabled={uploading}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {uploading ? (
                  <Upload className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4 mr-2" />
                )}
                Complete Job
              </Button>
            </div>
          </div>
        )}

        {step === 'completed' && (
          <div className="space-y-4 text-center py-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <div>
              <h3 className="font-medium text-green-900 mb-1">Installation Completed!</h3>
              <p className="text-sm text-green-700">
                Your earnings have been recorded
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default JobInstallationWorkflow;