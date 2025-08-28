import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { DollarSign } from 'lucide-react';

interface JobRateSettingsProps {
  userId: string;
}

interface JobRate {
  installation_rate: number;
  removal_rate: number;
  urgent_installation_rate: number;
  urgent_removal_rate: number;
}

const JobRateSettings = ({ userId }: JobRateSettingsProps) => {
  const [rates, setRates] = useState<JobRate>({
    installation_rate: 75,
    removal_rate: 35,
    urgent_installation_rate: 25,
    urgent_removal_rate: 15
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchCurrentRates();
  }, []);

  const fetchCurrentRates = async () => {
    try {
      const { data, error } = await supabase.rpc('get_current_job_rates');
      
      if (error) throw error;
      
      if (data && data.length > 0) {
        setRates({
          installation_rate: data[0].installation_rate,
          removal_rate: data[0].removal_rate,
          urgent_installation_rate: data[0].urgent_installation_rate,
          urgent_removal_rate: data[0].urgent_removal_rate
        });
      }
    } catch (error) {
      console.error('Error fetching current rates:', error);
      toast({
        title: "Error",
        description: "Failed to load current rates",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRates = async () => {
    try {
      setSaving(true);
      
      const { error } = await supabase
        .from('job_rate_schedules')
        .insert({
          installation_rate: rates.installation_rate,
          removal_rate: rates.removal_rate,
          urgent_installation_rate: rates.urgent_installation_rate,
          urgent_removal_rate: rates.urgent_removal_rate,
          created_by: userId,
          effective_from: new Date().toISOString()
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Job rates have been updated successfully",
      });
    } catch (error) {
      console.error('Error saving rates:', error);
      toast({
        title: "Error",
        description: "Failed to save job rates",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRateChange = (field: keyof JobRate, value: string) => {
    const numValue = parseInt(value) || 0;
    setRates(prev => ({
      ...prev,
      [field]: numValue
    }));
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Job Rate Settings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading current rates...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="w-5 h-5" />
          Job Rate Settings
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Set the payment rates for different types of jobs. Changes will only affect new jobs created after saving.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="installation-rate">Installation Rate ($)</Label>
            <Input
              id="installation-rate"
              type="number"
              min="0"
              step="1"
              value={rates.installation_rate}
              onChange={(e) => handleRateChange('installation_rate', e.target.value)}
              placeholder="75"
            />
            <p className="text-xs text-muted-foreground">Base rate for sign installation jobs</p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="removal-rate">Removal Rate ($)</Label>
            <Input
              id="removal-rate"
              type="number"
              min="0"
              step="1"
              value={rates.removal_rate}
              onChange={(e) => handleRateChange('removal_rate', e.target.value)}
              placeholder="35"
            />
            <p className="text-xs text-muted-foreground">Base rate for sign removal jobs</p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="urgent-installation-rate">Urgent Installation Rate ($)</Label>
            <Input
              id="urgent-installation-rate"
              type="number"
              min="0"
              step="1"
              value={rates.urgent_installation_rate}
              onChange={(e) => handleRateChange('urgent_installation_rate', e.target.value)}
              placeholder="25"
            />
            <p className="text-xs text-muted-foreground">Additional rate added for urgent installation jobs</p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="urgent-removal-rate">Urgent Removal Rate ($)</Label>
            <Input
              id="urgent-removal-rate"
              type="number"
              min="0"
              step="1"
              value={rates.urgent_removal_rate}
              onChange={(e) => handleRateChange('urgent_removal_rate', e.target.value)}
              placeholder="15"
            />
            <p className="text-xs text-muted-foreground">Additional rate added for urgent removal jobs</p>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <p className="text-blue-800 text-sm">
            <strong>Rate Calculation:</strong> Urgent jobs receive the base rate plus the urgent rate. 
            For example: Installation ($50) + Urgent ($25) = Total $75 for urgent installation jobs.
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <p className="text-amber-800 text-sm">
            <strong>Important:</strong> Rate changes will only apply to new jobs created after saving. 
            Existing jobs will maintain their original rates.
          </p>
        </div>

        <div className="flex justify-end">
          <Button
            onClick={handleSaveRates}
            disabled={saving}
            className="w-full md:w-auto"
          >
            {saving ? 'Saving...' : 'Save Rate Changes'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default JobRateSettings;