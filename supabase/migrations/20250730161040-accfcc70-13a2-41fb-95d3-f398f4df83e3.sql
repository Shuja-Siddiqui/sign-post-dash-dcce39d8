-- Flush all non-user data and setup real-time application

-- Clear all existing job and order data (keeping users and profiles)
TRUNCATE TABLE public.accepted_jobs CASCADE;
TRUNCATE TABLE public.available_jobs CASCADE;
TRUNCATE TABLE public.installation_completions CASCADE;
TRUNCATE TABLE public.installer_territories CASCADE;

-- Enable realtime for all job-related tables
ALTER TABLE public.available_jobs REPLICA IDENTITY FULL;
ALTER TABLE public.accepted_jobs REPLICA IDENTITY FULL;
ALTER TABLE public.installation_completions REPLICA IDENTITY FULL;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.available_jobs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.accepted_jobs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.installation_completions;

-- Pre-seed with initial available jobs from agents
INSERT INTO public.available_jobs (
  agent_id,
  agent_name,
  agent_company,
  property_address,
  sign_type,
  order_type,
  priority,
  payment_amount,
  estimated_time,
  deadline,
  special_instructions,
  coordinates,
  territory_zip_codes
) VALUES 
-- Jobs from agent@demo.com
(
  (SELECT user_id FROM public.profiles WHERE role = 'agent' LIMIT 1),
  'Sarah Johnson',
  'Premium Real Estate',
  '123 Ocean Drive, Miami Beach, FL 33139',
  'For Sale',
  'installation',
  'high',
  75,
  45,
  NOW() + INTERVAL '2 days',
  'Install near front entrance, ensure visibility from street',
  '{"lat": 25.7617, "lng": -80.1918}',
  '{"33139", "33140"}'
),
(
  (SELECT user_id FROM public.profiles WHERE role = 'agent' LIMIT 1),
  'Sarah Johnson', 
  'Premium Real Estate',
  '456 Collins Avenue, Miami Beach, FL 33140',
  'Sold',
  'installation',
  'normal',
  65,
  30,
  NOW() + INTERVAL '3 days',
  'Replace existing For Sale sign with Sold sign',
  '{"lat": 25.7889, "lng": -80.1389}',
  '{"33139", "33140"}'
),
(
  (SELECT user_id FROM public.profiles WHERE role = 'agent' LIMIT 1),
  'Sarah Johnson',
  'Premium Real Estate', 
  '789 Washington Avenue, Miami Beach, FL 33139',
  'Open House',
  'installation',
  'high',
  55,
  25,
  NOW() + INTERVAL '1 day',
  'Temporary installation for weekend open house',
  '{"lat": 25.7753, "lng": -80.1394}',
  '{"33139"}'
),
(
  (SELECT user_id FROM public.profiles WHERE role = 'agent' LIMIT 1),
  'Sarah Johnson',
  'Premium Real Estate',
  '321 Lincoln Road, Miami Beach, FL 33139', 
  'For Sale',
  'removal',
  'normal',
  45,
  20,
  NOW() + INTERVAL '4 days',
  'Property sold, remove sign and clean area',
  '{"lat": 25.7906, "lng": -80.1420}',
  '{"33139"}'
),
(
  (SELECT user_id FROM public.profiles WHERE role = 'agent' LIMIT 1),
  'Sarah Johnson',
  'Premium Real Estate',
  '654 Alton Road, Miami Beach, FL 33139',
  'Coming Soon',
  'installation', 
  'low',
  70,
  35,
  NOW() + INTERVAL '5 days',
  'New listing preparation, install Coming Soon sign',
  '{"lat": 25.7703, "lng": -80.1431}',
  '{"33139"}'
);

-- Create some accepted jobs for installer (showing workflow in progress)
INSERT INTO public.accepted_jobs (
  user_id,
  available_job_id,
  job_id,
  property_address,
  sign_type,
  order_type,
  priority,
  payment_amount,
  estimated_time,
  distance,
  deadline,
  agent_name,
  agent_company,
  special_instructions,
  coordinates,
  status,
  scheduled_date
) VALUES
-- Job for installer@demo.com - scheduled for today
(
  (SELECT user_id FROM public.profiles WHERE role = 'installer' LIMIT 1),
  NULL,
  'JOB-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-001',
  '100 Biscayne Boulevard, Miami, FL 33132',
  'For Sale',
  'installation',
  'high',
  75,
  45,
  2.5,
  NOW() + INTERVAL '1 day',
  'Michael Rodriguez',
  'Coastal Realty Group',
  'Install at corner of property for maximum visibility',
  '{"lat": 25.7753, "lng": -80.1856}',
  'scheduled',
  CURRENT_DATE + TIME '09:00:00'
),
-- Job scheduled for tomorrow
(
  (SELECT user_id FROM public.profiles WHERE role = 'installer' LIMIT 1),
  NULL,
  'JOB-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-002',
  '200 South Beach Drive, Miami Beach, FL 33139',
  'Sold',
  'installation', 
  'normal',
  65,
  30,
  3.2,
  NOW() + INTERVAL '2 days',
  'Lisa Chen',
  'Metro Properties',
  'Replace existing sign, customer will be home after 2 PM',
  '{"lat": 25.7617, "lng": -80.1918}',
  'scheduled',
  CURRENT_DATE + INTERVAL '1 day' + TIME '14:00:00'
);

-- Create installation completion records for completed jobs
INSERT INTO public.installation_completions (
  job_id,
  installer_id,
  started_at,
  completed_at,
  photos,
  installer_notes,
  signpostdash_verified
) VALUES
(
  (SELECT id FROM public.accepted_jobs WHERE status = 'scheduled' LIMIT 1),
  (SELECT user_id FROM public.profiles WHERE role = 'installer' LIMIT 1),
  NOW() - INTERVAL '2 hours',
  NOW() - INTERVAL '1 hour',
  '[{"url": "https://example.com/photo1.jpg", "caption": "Sign installed successfully"}]',
  'Installation completed without issues. Sign positioned for optimal street visibility.',
  false
);

-- Update job status to completed for the job with completion record
UPDATE public.accepted_jobs 
SET status = 'completed', completed_at = NOW() - INTERVAL '1 hour'
WHERE id = (SELECT job_id FROM public.installation_completions LIMIT 1);