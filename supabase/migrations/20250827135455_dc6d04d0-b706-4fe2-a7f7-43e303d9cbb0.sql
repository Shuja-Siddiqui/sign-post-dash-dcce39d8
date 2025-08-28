-- Add missing foreign key constraint between subscription_records and profiles
ALTER TABLE public.subscription_records 
ADD CONSTRAINT subscription_records_agent_id_fkey 
FOREIGN KEY (agent_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;