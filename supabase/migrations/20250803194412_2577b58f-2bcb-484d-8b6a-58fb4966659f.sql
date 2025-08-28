-- Fix numeric field overflow for distance column
-- Change distance column to allow larger values (up to 99999.99 miles)
ALTER TABLE public.accepted_jobs 
ALTER COLUMN distance TYPE NUMERIC(7,2);