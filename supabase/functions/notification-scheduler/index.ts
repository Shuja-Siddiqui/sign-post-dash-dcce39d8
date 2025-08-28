import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Create notifications for job opportunities (delayed for basic users)
    await createJobOpportunityNotifications(supabase);
    
    // Create overdue job notifications
    await createOverdueJobNotifications(supabase);
    
    // Create agent subscription notifications
    await createAgentSubscriptionNotifications(supabase);

    return new Response(
      JSON.stringify({ message: 'Notification scheduler completed successfully' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Error in notification scheduler:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function createJobOpportunityNotifications(supabase: any) {
  console.log('Creating job opportunity notifications...');
  
  // Get all available jobs (excluding test data)
  const { data: availableJobs, error: jobsError } = await supabase
    .from('available_jobs')
    .select('*')
    .eq('status', 'available')
    .not('property_address', 'ilike', '%test%')
    .not('agent_name', 'ilike', '%test%');

  if (jobsError) {
    console.error('Error fetching available jobs:', jobsError);
    return;
  }

  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

  for (const job of availableJobs || []) {
    const jobCreatedAt = new Date(job.created_at);
    
    // Get all installers (both basic and premium)
    const { data: installers, error: installersError } = await supabase
      .from('profiles')
      .select('user_id, name, tier')
      .eq('role', 'installer')
      .eq('is_active', true);

    if (installersError) {
      console.error('Error fetching installers:', installersError);
      continue;
    }

    // Check if territory has premium installers
    const { data: territoryHasPremium } = await supabase
      .rpc('territory_has_premium_installers', {
        p_territory_zip_codes: job.territory_zip_codes
      });

    for (const installer of installers || []) {
      // Check if installer has territory access
      const { data: hasAccess } = await supabase
        .rpc('can_installer_claim_job', {
          installer_user_id: installer.user_id,
          job_id: job.id
        });

      if (!hasAccess) continue;

      // Determine if this installer should get notification based on tier and timing
      let shouldNotify = false;
      if (installer.tier === 'premium') {
        // Premium installers already got immediate notifications via trigger
        shouldNotify = false;
      } else if (installer.tier === 'basic') {
        // Basic installers get jobs after 15 minutes, but only if premium exists in territory
        // If no premium exists, basic installers get immediate notifications via trigger
        shouldNotify = jobCreatedAt <= fifteenMinutesAgo && territoryHasPremium;
      }

      if (!shouldNotify) continue;

      // Check if notification already exists (prevents duplicates from immediate trigger)
      const { data: existingNotification } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', installer.user_id)
        .eq('type', 'job_opportunity')
        .eq('reference_id', job.id)
        .maybeSingle();

      if (existingNotification) continue;

      // Only create scheduled notifications for basic users (premium get immediate via trigger)
      if (installer.tier === 'basic') {
        await supabase.rpc('create_notification', {
          p_user_id: installer.user_id,
          p_type: 'job_opportunity',
          p_title: 'New Job Opportunity',
          p_message: `${job.sign_type} ${job.order_type} job available at ${job.property_address} - $${job.payment_amount}`,
          p_data: {
            job_id: job.id,
            property_address: job.property_address,
            sign_type: job.sign_type,
            order_type: job.order_type,
            payment_amount: job.payment_amount,
            priority: job.priority,
            deadline: job.deadline,
            is_premium: false,
            installer_tier: installer.tier,
            notification_type: 'scheduled'
          },
          p_reference_id: job.id,
          p_reference_type: 'job'
        });

        console.log(`Created SCHEDULED notification for basic installer ${installer.name} for job ${job.id}`);
      }
    }
  }
}

async function createOverdueJobNotifications(supabase: any) {
  console.log('Creating overdue job notifications...');
  
  // Get jobs that are overdue (6+ hours past deadline and not completed)
  const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  
  const { data: overdueJobs, error: overdueError } = await supabase
    .from('accepted_jobs')
    .select('*')
    .neq('status', 'completed')
    .lte('deadline', sixHoursAgo);

  if (overdueError) {
    console.error('Error fetching overdue jobs:', overdueError);
    return;
  }

  for (const job of overdueJobs || []) {
    // Check if overdue notification already exists
    const { data: existingNotification } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', job.user_id)
      .eq('type', 'job_overdue')
      .eq('reference_id', job.id)
      .single();

    if (existingNotification) continue;

    // Create overdue notification for installer
    await supabase.rpc('create_notification', {
      p_user_id: job.user_id,
      p_type: 'job_overdue',
      p_title: 'Job Overdue',
      p_message: `Your ${job.sign_type} ${job.order_type} job at ${job.property_address} is now overdue`,
      p_data: {
        job_id: job.id,
        property_address: job.property_address,
        sign_type: job.sign_type,
        order_type: job.order_type,
        deadline: job.deadline,
        hours_overdue: Math.floor((Date.now() - new Date(job.deadline).getTime()) / (1000 * 60 * 60))
      },
      p_reference_id: job.id,
      p_reference_type: 'job'
    });

    // Also notify admins about overdue jobs
    const { data: admins, error: adminsError } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('role', 'admin')
      .eq('is_active', true);

    if (!adminsError && admins) {
      for (const admin of admins) {
        await supabase.rpc('create_notification', {
          p_user_id: admin.user_id,
          p_type: 'job_overdue',
          p_title: 'Installer Job Overdue',
          p_message: `Installer job at ${job.property_address} is overdue by ${Math.floor((Date.now() - new Date(job.deadline).getTime()) / (1000 * 60 * 60))} hours`,
          p_data: {
            job_id: job.id,
            installer_id: job.user_id,
            property_address: job.property_address,
            sign_type: job.sign_type,
            order_type: job.order_type,
            deadline: job.deadline,
            hours_overdue: Math.floor((Date.now() - new Date(job.deadline).getTime()) / (1000 * 60 * 60))
          },
          p_reference_id: job.id,
          p_reference_type: 'job'
        });
      }
    }
  }
}

async function createAgentSubscriptionNotifications(supabase: any) {
  console.log('Creating agent subscription notifications...');
  
  const now = new Date();
  const twoDaysFromNow = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  
  // Get active subscriptions that expire within 2 days
  const { data: expiringSubscriptions, error: expiringError } = await supabase
    .from('agent_subscriptions')
    .select('*')
    .eq('status', 'active')
    .lte('subscription_end', twoDaysFromNow.toISOString())
    .gte('subscription_end', now.toISOString());

  if (expiringError) {
    console.error('Error fetching expiring subscriptions:', expiringError);
  } else {
    for (const subscription of expiringSubscriptions || []) {
      // Check if warning notification already sent
      const { data: existingWarning } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', subscription.agent_id)
        .eq('type', 'subscription_warning')
        .eq('reference_id', subscription.id)
        .maybeSingle();

      if (!existingWarning) {
        const daysLeft = Math.ceil((new Date(subscription.subscription_end).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        await supabase.rpc('create_notification', {
          p_user_id: subscription.agent_id,
          p_type: 'subscription_warning',
          p_title: 'Subscription Expiring Soon',
          p_message: `Your premium subscription expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}. Renew to keep your premium benefits.`,
          p_data: {
            subscription_id: subscription.id,
            expires_at: subscription.subscription_end,
            days_left: daysLeft
          },
          p_reference_id: subscription.id,
          p_reference_type: 'subscription'
        });

        console.log(`Created expiry warning for agent ${subscription.agent_id}`);
      }
    }
  }

  // Get expired subscriptions that haven't been processed
  const { data: expiredSubscriptions, error: expiredError } = await supabase
    .from('agent_subscriptions')
    .select('*')
    .eq('status', 'active')
    .lt('subscription_end', now.toISOString());

  if (expiredError) {
    console.error('Error fetching expired subscriptions:', expiredError);
  } else {
    for (const subscription of expiredSubscriptions || []) {
      // Update subscription status to expired
      await supabase
        .from('agent_subscriptions')
        .update({ status: 'expired' })
        .eq('id', subscription.id);

      // Update agent tier to basic
      await supabase
        .from('profiles')
        .update({ tier: 'basic' })
        .eq('user_id', subscription.agent_id);

      // Create expiry notification
      await supabase.rpc('create_notification', {
        p_user_id: subscription.agent_id,
        p_type: 'subscription_expired',
        p_title: 'Premium Subscription Expired',
        p_message: 'Your premium subscription has expired. Subscribe again to restore premium features.',
        p_data: {
          subscription_id: subscription.id,
          expired_at: subscription.subscription_end
        },
        p_reference_id: subscription.id,
        p_reference_type: 'subscription'
      });

      console.log(`Processed expired subscription for agent ${subscription.agent_id}`);
    }
  }
}