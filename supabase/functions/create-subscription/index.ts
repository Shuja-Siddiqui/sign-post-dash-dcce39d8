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
    const { userId, paymentMethodId } = await req.json();

    if (!userId || !paymentMethodId) {
      throw new Error("User ID and payment method ID are required");
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2022-11-15",
    });

    // Get the authenticated user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);
    
    if (userError || !user?.email || user.id !== userId) {
      throw new Error("User not authenticated");
    }

    // Get Stripe customer
    let { data: customer } = await supabaseAdmin
      .from("stripe_customers")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .single();

    if (!customer?.stripe_customer_id) {
      throw new Error("Stripe customer not found");
    }

    // Attach payment method to customer
    await stripe.paymentMethods.attach(paymentMethodId, {
      customer: customer.stripe_customer_id,
    });

    // Set as default payment method
    await stripe.customers.update(customer.stripe_customer_id, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    // Get the Pro plan price ID
    const proPriceId = Deno.env.get("STRIPE_PRO_PRICE_ID");
    if (!proPriceId) {
      throw new Error("Pro plan price ID not configured");
    }

    // Create subscription
    const subscription = await stripe.subscriptions.create({
      customer: customer.stripe_customer_id,
      items: [{ price: proPriceId }],
      default_payment_method: paymentMethodId,
      expand: ["latest_invoice.payment_intent"],
    });

    // Save subscription record
    await supabaseAdmin.from("subscription_records").upsert({
      agent_id: userId,
      stripe_customer_id: customer.stripe_customer_id,
      stripe_subscription_id: subscription.id,
      price_id: proPriceId,
      status: subscription.status,
      current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
    });

    // Update user tier to premium when subscription is active
    if (subscription.status === 'active') {
      await supabaseAdmin
        .from("profiles")
        .update({ tier: 'premium' })
        .eq("user_id", userId);
    }

    return new Response(JSON.stringify({ 
      success: true,
      subscription: {
        id: subscription.id,
        status: subscription.status,
      }
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error creating subscription:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});