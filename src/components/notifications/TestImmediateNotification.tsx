import React from 'react';
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

export const TestImmediateNotification = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const createTestJob = async () => {
    if (!user?.id) {
      toast({
        title: "Error",
        description: "User not logged in",
        variant: "destructive",
      });
      return;
    }

    try {
      console.log('Creating test job to trigger immediate notifications...');
      
      // Create a test job that should trigger immediate notifications for premium installers
      const { data, error } = await supabase
        .from('available_jobs')
        .insert({
          agent_id: user.id,
          property_address: `Test Address ${Date.now()}`,
          sign_type: 'For Sale',
          order_type: 'installation',
          priority: 'high',
          estimated_time: 45,
          payment_amount: 75,
          deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours from now
          agent_name: 'Test Agent',
          agent_company: 'Test Company',
          special_instructions: 'TEST JOB - Immediate notification test',
          status: 'available',
          territory_zip_codes: ['33139', '33140'] // Sample zip codes
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating test job:', error);
        toast({
          title: "Error",
          description: "Failed to create test job: " + error.message,
          variant: "destructive",
        });
      } else {
        console.log('Test job created successfully:', data);
        toast({
          title: "Success",
          description: "Test job created! Premium installers should receive immediate notifications.",
        });
      }
    } catch (error) {
      console.error('Error in createTestJob:', error);
      toast({
        title: "Error",
        description: "Failed to create test job",
        variant: "destructive",
      });
    }
  };

  return (
    <Button onClick={createTestJob} variant="outline" size="sm" className="bg-green-50 border-green-300 text-green-700 hover:bg-green-100">
      Test Immediate Notifications
    </Button>
  );
};