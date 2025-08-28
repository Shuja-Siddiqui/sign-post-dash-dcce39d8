-- Simplify installer system for SignPostDash master company model
-- Remove complex company/employee structure and focus on territory-based assignments

-- Add service territories to profiles for installers
ALTER TABLE public.profiles 
ADD COLUMN service_territories TEXT[] DEFAULT '{}',
ADD COLUMN is_active BOOLEAN DEFAULT true,
ADD COLUMN contractor_id TEXT, -- For 1099 tracking
ADD COLUMN license_info JSONB DEFAULT '{}';

-- Update territories table to be simpler - just geographic coverage areas
DROP TABLE IF EXISTS public.territories CASCADE;
CREATE TABLE public.territories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  coordinates JSONB, -- Geographic boundaries
  zip_codes TEXT[], -- Supported zip codes
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on territories (viewable by all authenticated users)
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to view territories for registration
CREATE POLICY "All users can view territories" 
ON public.territories 
FOR SELECT 
TO authenticated
USING (true);

-- Only admins can manage territories (we'll handle this in application logic)
CREATE POLICY "Admins can manage territories" 
ON public.territories 
FOR ALL 
TO authenticated
USING (auth.uid() IN (
  SELECT user_id FROM public.profiles 
  WHERE role = 'admin' OR email LIKE '%@signpostdash.com'
));

-- Remove company management fields that are no longer needed
ALTER TABLE public.profiles 
DROP COLUMN IF EXISTS installer_type,
DROP COLUMN IF EXISTS company_id,
DROP COLUMN IF EXISTS employee_permissions;

-- Update accepted_jobs to hide agent information from installers
ALTER TABLE public.accepted_jobs 
ADD COLUMN installation_notes TEXT, -- SignPostDash internal notes
ADD COLUMN installer_payment_rate DECIMAL(10,2), -- What installer gets paid
ADD COLUMN signpostdash_fee DECIMAL(10,2), -- SignPostDash service fee
ADD COLUMN hide_agent_info BOOLEAN DEFAULT true; -- Hide agent details from installer

-- Remove employee invitations table as it's no longer needed
DROP TABLE IF EXISTS public.employee_invitations CASCADE;

-- Remove team_members table as installers are now independent contractors
DROP TABLE IF EXISTS public.team_members CASCADE;

-- Create installation completion tracking
CREATE TABLE public.installation_completions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.accepted_jobs(id) ON DELETE CASCADE,
  installer_id UUID NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  photos JSONB DEFAULT '[]', -- Array of photo URLs
  installer_notes TEXT,
  signpostdash_verified BOOLEAN DEFAULT false,
  signpostdash_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on installation completions
ALTER TABLE public.installation_completions ENABLE ROW LEVEL SECURITY;

-- Installers can view their own completions
CREATE POLICY "Installers can view their completions" 
ON public.installation_completions 
FOR SELECT 
TO authenticated
USING (installer_id = auth.uid());

-- Installers can update their own completions
CREATE POLICY "Installers can update their completions" 
ON public.installation_completions 
FOR UPDATE 
TO authenticated
USING (installer_id = auth.uid());

-- Installers can insert their own completions
CREATE POLICY "Installers can insert their completions" 
ON public.installation_completions 
FOR INSERT 
TO authenticated
WITH CHECK (installer_id = auth.uid());

-- Add triggers for updated_at
CREATE TRIGGER update_territories_updated_at
BEFORE UPDATE ON public.territories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_installation_completions_updated_at
BEFORE UPDATE ON public.installation_completions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some default territories for testing
INSERT INTO public.territories (name, description, zip_codes) VALUES
('Downtown Metro', 'Central business district and downtown area', ARRAY['10001', '10002', '10003', '10004', '10005']),
('North Suburbs', 'Northern suburban residential areas', ARRAY['10010', '10011', '10012', '10013', '10014']),
('West Side', 'Western residential and commercial districts', ARRAY['10020', '10021', '10022', '10023', '10024']),
('East Valley', 'Eastern valley commercial corridor', ARRAY['10030', '10031', '10032', '10033', '10034']),
('South County', 'Southern county residential areas', ARRAY['10040', '10041', '10042', '10043', '10044']);