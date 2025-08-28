-- Create team_members table to manage installer teams
CREATE TABLE public.team_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('installer', 'lead_installer', 'apprentice')),
  phone TEXT,
  email TEXT,
  vehicle_type TEXT,
  vehicle_plate TEXT,
  is_online BOOLEAN NOT NULL DEFAULT false,
  current_location JSONB,
  last_location_update TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Create policies for team_members
CREATE POLICY "Users can view their own team members" 
ON public.team_members 
FOR SELECT 
USING (auth.uid() = owner_id);

CREATE POLICY "Users can create their own team members" 
ON public.team_members 
FOR INSERT 
WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update their own team members" 
ON public.team_members 
FOR UPDATE 
USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete their own team members" 
ON public.team_members 
FOR DELETE 
USING (auth.uid() = owner_id);

-- Add assigned_installer column to accepted_jobs
ALTER TABLE public.accepted_jobs 
ADD COLUMN assigned_installer UUID REFERENCES public.team_members(id);

-- Create trigger for team_members updated_at
CREATE TRIGGER update_team_members_updated_at
BEFORE UPDATE ON public.team_members
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Update the auto_reschedule_missed_jobs function to also unassign jobs
CREATE OR REPLACE FUNCTION auto_reschedule_missed_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Update jobs that are scheduled for yesterday or earlier but still in 'scheduled' status
  -- Reschedule them for today and unassign them
  UPDATE accepted_jobs 
  SET 
    scheduled_date = CURRENT_DATE,
    assigned_installer = NULL,
    updated_at = NOW()
  WHERE 
    status = 'scheduled' 
    AND scheduled_date::date < CURRENT_DATE;
    
  -- Log the number of jobs rescheduled (optional)
  RAISE NOTICE 'Auto-rescheduled % missed jobs to today and unassigned them', 
    (SELECT COUNT(*) FROM accepted_jobs 
     WHERE status = 'scheduled' 
     AND scheduled_date::date = CURRENT_DATE 
     AND updated_at::date = CURRENT_DATE);
END;
$$;