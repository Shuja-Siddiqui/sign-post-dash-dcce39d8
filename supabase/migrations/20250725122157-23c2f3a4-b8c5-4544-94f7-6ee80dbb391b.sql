-- Add installer type and company relationship to profiles
ALTER TABLE public.profiles 
ADD COLUMN installer_type TEXT CHECK (installer_type IN ('company', 'employee')) DEFAULT 'company',
ADD COLUMN company_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN employee_permissions JSONB DEFAULT '{}';

-- Create territories table for companies
CREATE TABLE public.territories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  coordinates JSONB,
  subscription_active BOOLEAN DEFAULT false,
  subscription_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on territories
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;

-- Create policies for territories
CREATE POLICY "Companies can manage their territories" 
ON public.territories 
FOR ALL 
USING (company_id = auth.uid());

-- Create employee invitations table
CREATE TABLE public.employee_invitations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invitation_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on employee invitations
ALTER TABLE public.employee_invitations ENABLE ROW LEVEL SECURITY;

-- Create policies for employee invitations
CREATE POLICY "Companies can manage their invitations" 
ON public.employee_invitations 
FOR ALL 
USING (company_id = auth.uid());

-- Update accepted_jobs to track company assignment
ALTER TABLE public.accepted_jobs 
ADD COLUMN company_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Create trigger for updating timestamps
CREATE TRIGGER update_territories_updated_at
BEFORE UPDATE ON public.territories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();