-- Clean up Stripe-related data for fresh testing

-- Remove all connect accounts (Stripe Connect data)
DELETE FROM public.connect_accounts;

-- Remove all payout records
DELETE FROM public.payouts;

-- Remove all Stripe customer records
DELETE FROM public.stripe_customers;

-- Reset any paid status on accepted jobs back to unpaid
UPDATE public.accepted_jobs 
SET paid = false, payment_id = NULL 
WHERE paid = true;