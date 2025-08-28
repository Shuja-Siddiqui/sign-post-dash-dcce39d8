-- Enable real-time updates for admin overview tables
-- Set replica identity to full for complete row data during updates
ALTER TABLE public.subscription_records REPLICA IDENTITY FULL;
ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.stripe_customers REPLICA IDENTITY FULL;

-- Add tables to the supabase_realtime publication (skip profiles as it's already there)
ALTER PUBLICATION supabase_realtime ADD TABLE public.subscription_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stripe_customers;