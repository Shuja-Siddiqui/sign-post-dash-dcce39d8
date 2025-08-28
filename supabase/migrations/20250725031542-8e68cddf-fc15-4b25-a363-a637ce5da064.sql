-- Completely clear all jobs and recreate Miami-Dade jobs for the current user
DELETE FROM accepted_jobs;

-- Insert real Miami-Dade property addresses for the current user
-- We'll use a placeholder for user_id that will be replaced with the actual logged-in user
INSERT INTO accepted_jobs (
  job_id,
  property_address,
  coordinates,
  sign_type,
  order_type,
  estimated_time,
  distance,
  priority,
  deadline,
  agent_name,
  agent_company,
  payment_amount,
  user_id,
  status
) 
SELECT 
  'miami_job_001',
  '1234 Biscayne Blvd, Miami, FL 33132',
  jsonb_build_object('lat', 25.7887, 'lng', -80.1876),
  'For Sale',
  'installation',
  45,
  2.5,
  'normal',
  now() + interval '2 days',
  'Sarah Johnson',
  'Premier Realty',
  75,
  id,
  'pending'
FROM auth.users
UNION ALL
SELECT 
  'miami_job_002',
  '567 Ocean Drive, Miami Beach, FL 33139',
  jsonb_build_object('lat', 25.7814, 'lng', -80.1300),
  'Sold',
  'removal',
  30,
  8.2,
  'high',
  now() + interval '1 day',
  'Mike Rodriguez',
  'Coastal Properties',
  50,
  id,
  'pending'
FROM auth.users
UNION ALL
SELECT 
  'miami_job_003',
  '890 SW 8th St, Miami, FL 33130',
  jsonb_build_object('lat', 25.7664, 'lng', -80.2072),
  'Open House',
  'installation',
  60,
  5.1,
  'normal',
  now() + interval '3 days',
  'Lisa Garcia',
  'Downtown Realty',
  85,
  id,
  'pending'
FROM auth.users
UNION ALL
SELECT 
  'miami_job_004',
  '2345 Coral Way, Coral Gables, FL 33145',
  jsonb_build_object('lat', 25.7481, 'lng', -80.2547),
  'Coming Soon',
  'installation',
  40,
  12.3,
  'low',
  now() + interval '4 days',
  'Carlos Martinez',
  'Gables Real Estate',
  70,
  id,
  'pending'
FROM auth.users
UNION ALL
SELECT 
  'miami_job_005',
  '456 NE 1st Ave, Miami, FL 33132',
  jsonb_build_object('lat', 25.7753, 'lng', -80.1901),
  'Under Contract',
  'installation',
  35,
  3.7,
  'normal',
  now() + interval '5 days',
  'Ana Lopez',
  'Metro Properties',
  65,
  id,
  'pending'
FROM auth.users;