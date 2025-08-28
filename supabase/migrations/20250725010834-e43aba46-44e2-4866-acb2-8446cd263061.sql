-- Create accepted_jobs table to track user's committed installations
CREATE TABLE public.accepted_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL,
  property_address TEXT NOT NULL,
  sign_type TEXT NOT NULL,
  order_type TEXT NOT NULL CHECK (order_type IN ('installation', 'removal')),
  estimated_time INTEGER NOT NULL,
  distance DECIMAL(5,2) NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('high', 'normal', 'low')),
  deadline TIMESTAMP WITH TIME ZONE NOT NULL,
  agent_name TEXT NOT NULL,
  agent_company TEXT,
  payment_amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  coordinates JSONB,
  special_instructions TEXT,
  accepted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  scheduled_date TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.accepted_jobs ENABLE ROW LEVEL SECURITY;

-- Create policies for users to manage their own accepted jobs
CREATE POLICY "Users can view their own accepted jobs" 
ON public.accepted_jobs 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own accepted jobs" 
ON public.accepted_jobs 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own accepted jobs" 
ON public.accepted_jobs 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_accepted_jobs_updated_at
  BEFORE UPDATE ON public.accepted_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for better performance
CREATE INDEX idx_accepted_jobs_user_status ON public.accepted_jobs(user_id, status);
CREATE INDEX idx_accepted_jobs_scheduled_date ON public.accepted_jobs(scheduled_date) WHERE status = 'pending';