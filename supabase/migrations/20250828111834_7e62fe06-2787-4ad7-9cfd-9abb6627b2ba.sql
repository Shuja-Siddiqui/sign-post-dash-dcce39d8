-- Create job_rate_schedules table to store historical job rates
CREATE TABLE public.job_rate_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  installation_rate INTEGER NOT NULL,
  removal_rate INTEGER NOT NULL,
  effective_from TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_rate_schedules ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Anyone can view job rate schedules" 
ON public.job_rate_schedules 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can insert job rate schedules" 
ON public.job_rate_schedules 
FOR INSERT 
WITH CHECK (get_current_user_role() = 'admin');

-- Create function to get current job rates
CREATE OR REPLACE FUNCTION public.get_current_job_rates()
RETURNS TABLE(installation_rate integer, removal_rate integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT installation_rate, removal_rate
  FROM public.job_rate_schedules
  WHERE effective_from <= now()
  ORDER BY effective_from DESC
  LIMIT 1;
$$;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_job_rate_schedules_updated_at
BEFORE UPDATE ON public.job_rate_schedules
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default rates
INSERT INTO public.job_rate_schedules (installation_rate, removal_rate, created_by)
VALUES (75, 35, '00000000-0000-0000-0000-000000000000');