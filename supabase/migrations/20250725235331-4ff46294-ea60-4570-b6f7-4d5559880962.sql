-- Create a jobs table for new orders that are available for claiming
CREATE TABLE public.available_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID NOT NULL,
  agent_name TEXT NOT NULL,
  agent_company TEXT,
  property_address TEXT NOT NULL,
  coordinates JSONB,
  sign_type TEXT NOT NULL,
  order_type TEXT NOT NULL CHECK (order_type IN ('installation', 'removal')),
  number_of_posts INTEGER DEFAULT 1,
  estimated_time INTEGER NOT NULL DEFAULT 30,
  payment_amount INTEGER NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'normal', 'low')),
  deadline TIMESTAMP WITH TIME ZONE NOT NULL,
  special_instructions TEXT,
  sign_placements JSONB DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'claimed')),
  territory_zip_codes TEXT[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.available_jobs ENABLE ROW LEVEL SECURITY;

-- Create policies for available_jobs
CREATE POLICY "Anyone can view available jobs" 
ON public.available_jobs 
FOR SELECT 
USING (status = 'available');

CREATE POLICY "Agents can create their own jobs" 
ON public.available_jobs 
FOR INSERT 
WITH CHECK (auth.uid() = agent_id);

CREATE POLICY "Agents can update their own jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (auth.uid() = agent_id);

-- Add trigger for updated_at
CREATE TRIGGER update_available_jobs_updated_at
BEFORE UPDATE ON public.available_jobs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Modify accepted_jobs table to reference available_jobs
ALTER TABLE public.accepted_jobs 
ADD COLUMN available_job_id UUID REFERENCES public.available_jobs(id);

-- Create policy for installers to claim jobs
CREATE POLICY "Installers can update job status to claimed" 
ON public.available_jobs 
FOR UPDATE 
USING (status = 'available')
WITH CHECK (status = 'claimed');