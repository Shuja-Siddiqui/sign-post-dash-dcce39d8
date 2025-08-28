import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@13.11.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId } = await req.json();

    if (!userId) {
      throw new Error("User ID is required");
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get connect account from database
    const { data: connectAccount } = await supabaseAdmin
      .from("connect_accounts")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (!connectAccount?.stripe_account_id) {
      return new Response(JSON.stringify({ 
        account: null,
        message: "No connect account found" 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2022-11-15",
    });

    // Get latest account status from Stripe
    const account = await stripe.accounts.retrieve(connectAccount.stripe_account_id);

    // Update database with latest status
    const { data: updatedAccount } = await supabaseAdmin
      .from("connect_accounts")
      .update({
        payouts_enabled: account.payouts_enabled || false,
        details_submitted: account.details_submitted || false,
        onboarding_status: account.details_submitted ? 'complete' : 'pending',
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .select()
      .single();

    const formattedAccount = {
      id: updatedAccount.id,
      stripe_account_id: updatedAccount.stripe_account_id,
      payouts_enabled: updatedAccount.payouts_enabled,
      details_submitted: updatedAccount.details_submitted,
      onboarding_status: updatedAccount.onboarding_status,
      requirements: {
        currently_due: account.requirements?.currently_due || [],
        eventually_due: account.requirements?.eventually_due || [],
        pending_verification: account.requirements?.pending_verification || []
      }
    };

    return new Response(JSON.stringify({ account: formattedAccount }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error refreshing connect account:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});