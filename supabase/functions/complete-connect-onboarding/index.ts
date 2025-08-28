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

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2022-11-15",
    });

    // Get the connect account
    const { data: connectAccount } = await supabaseAdmin
      .from("connect_accounts")
      .select("stripe_account_id")
      .eq("user_id", userId)
      .single();

    if (!connectAccount?.stripe_account_id) {
      throw new Error("No connect account found for user");
    }

    const accountId = connectAccount.stripe_account_id;

    // Get the origin from the request
    const origin = req.headers.get("origin") || "https://preview--sign-post-dash.lovable.app";
    
    // Create an Account Link for Express account onboarding
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${origin}/connect-onboarding-refresh.html`,
      return_url: `${origin}/connect-onboarding-return.html`,
      type: "account_onboarding",
    });

    console.log("Account link created successfully:", accountId);

    return new Response(JSON.stringify({ 
      success: true, 
      accountId: accountId,
      onboardingUrl: accountLink.url,
      message: "Please complete onboarding through Stripe"
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error completing connect onboarding:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});