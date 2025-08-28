-- Function to get active premium agents count
CREATE OR REPLACE FUNCTION public.get_active_premium_agents_count()
RETURNS bigint
LANGUAGE sql
STABLE
AS $$
  SELECT COUNT(*)
  FROM public.profiles
  WHERE role = 'agent' 
    AND tier = 'premium' 
    AND is_active = true;
$$;

-- Function to get jobs net revenue (payment - installer rates)
CREATE OR REPLACE FUNCTION public.get_jobs_net_revenue(for_current_month boolean DEFAULT false)
RETURNS numeric
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(SUM(payment_amount - COALESCE(installer_payment_rate, 0)), 0)
  FROM public.accepted_jobs
  WHERE paid = true
    AND status = 'completed'
    AND (
      CASE 
        WHEN for_current_month THEN 
          completed_at >= date_trunc('month', CURRENT_DATE)
          AND completed_at < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
        ELSE true
      END
    );
$$;

-- Function to calculate subscription revenue based on duration
CREATE OR REPLACE FUNCTION public.get_subscription_revenue(for_current_month boolean DEFAULT false, monthly_price numeric DEFAULT 5.00)
RETURNS numeric
LANGUAGE sql
STABLE
AS $$
  WITH subscription_periods AS (
    SELECT 
      agent_id,
      created_at,
      COALESCE(current_period_end, NOW()) as end_date,
      status
    FROM public.subscription_records
    WHERE status IN ('active', 'trialing', 'past_due')
  ),
  monthly_calculations AS (
    SELECT 
      agent_id,
      CASE 
        WHEN for_current_month THEN
          -- Calculate overlap with current month
          GREATEST(0, 
            EXTRACT(days FROM 
              LEAST(end_date, date_trunc('month', CURRENT_DATE) + INTERVAL '1 month') - 
              GREATEST(created_at, date_trunc('month', CURRENT_DATE))
            )
          ) / 30.0 * monthly_price
        ELSE
          -- Calculate total duration in months
          EXTRACT(days FROM (end_date - created_at)) / 30.0 * monthly_price
      END as revenue
    FROM subscription_periods
  )
  SELECT COALESCE(SUM(revenue), 0)
  FROM monthly_calculations;
$$;

-- Function to get complete admin overview stats
CREATE OR REPLACE FUNCTION public.get_admin_overview_stats(monthly_price numeric DEFAULT 5.00)
RETURNS TABLE(
  active_premium_agents bigint,
  monthly_jobs_revenue numeric,
  total_jobs_revenue numeric,
  monthly_subscription_revenue numeric,
  total_subscription_revenue numeric,
  monthly_balance numeric,
  total_balance numeric
)
LANGUAGE sql
STABLE
AS $$
  SELECT 
    public.get_active_premium_agents_count() as active_premium_agents,
    public.get_jobs_net_revenue(true) as monthly_jobs_revenue,
    public.get_jobs_net_revenue(false) as total_jobs_revenue,
    public.get_subscription_revenue(true, monthly_price) as monthly_subscription_revenue,
    public.get_subscription_revenue(false, monthly_price) as total_subscription_revenue,
    public.get_jobs_net_revenue(true) + public.get_subscription_revenue(true, monthly_price) as monthly_balance,
    public.get_jobs_net_revenue(false) + public.get_subscription_revenue(false, monthly_price) as total_balance;
$$;