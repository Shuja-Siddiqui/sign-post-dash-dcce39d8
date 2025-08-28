-- Add city and zipCode columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN city TEXT,
ADD COLUMN zip_code TEXT;