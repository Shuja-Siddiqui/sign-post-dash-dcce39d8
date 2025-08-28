-- Create agent_subscriptions table to track subscription history
CREATE TABLE public.agent_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  amount INTEGER NOT NULL DEFAULT 500, -- $5.00 in cents
  currency TEXT NOT NULL DEFAULT 'usd',
  status TEXT NOT NULL DEFAULT 'active', -- active, expired, cancelled
  subscription_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  subscription_end TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '1 month'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.agent_subscriptions ENABLE ROW LEVEL SECURITY;

-- Create policy for agents to view their own subscriptions
CREATE POLICY "agents_view_own_subscriptions" ON public.agent_subscriptions
FOR SELECT
USING (agent_id = auth.uid());

-- Create policy for system to insert/update subscriptions
CREATE POLICY "system_manage_subscriptions" ON public.agent_subscriptions
FOR ALL
USING (true);

-- Create index for efficient queries
CREATE INDEX idx_agent_subscriptions_agent_id ON public.agent_subscriptions(agent_id);
CREATE INDEX idx_agent_subscriptions_status ON public.agent_subscriptions(status);
CREATE INDEX idx_agent_subscriptions_end_date ON public.agent_subscriptions(subscription_end);

-- Add trigger for updated_at
CREATE TRIGGER update_agent_subscriptions_updated_at
BEFORE UPDATE ON public.agent_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();