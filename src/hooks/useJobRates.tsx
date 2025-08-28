import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface JobRates {
  installation_rate: number;
  removal_rate: number;
  urgent_installation_rate: number;
  urgent_removal_rate: number;
}

export const useJobRates = () => {
  const [rates, setRates] = useState<JobRates>({
    installation_rate: 75,
    removal_rate: 35,
    urgent_installation_rate: 25,
    urgent_removal_rate: 15
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRates = async () => {
    try {
      setLoading(true);
      setError(null);
      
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
    } catch (err) {
      console.error('Error fetching job rates:', err);
      setError('Failed to load job rates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRates();
  }, []);

  return {
    rates,
    loading,
    error,
    refetch: fetchRates
  };
};