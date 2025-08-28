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

    // Get or create Stripe customer
    let { data: customer } = await supabaseAdmin
      .from("stripe_customers")
      .select("stripe_customer_id, email")
      .eq("user_id", userId)
      .single();

    let stripeCustomerId;

    if (!customer?.stripe_customer_id) {
      // Get user email from auth
      const { data: user } = await supabaseAdmin.auth.admin.getUserById(userId);
      
      if (!user.user?.email) {
        throw new Error("User email not found");
      }

      // Create Stripe customer
      const stripeCustomer = await stripe.customers.create({
        email: user.user.email,
        metadata: { user_id: userId },
      });

      stripeCustomerId = stripeCustomer.id;

      // Save to database
      await supabaseAdmin.from("stripe_customers").upsert({
        user_id: userId,
        stripe_customer_id: stripeCustomerId,
        email: user.user.email,
      });
    } else {
      stripeCustomerId = customer.stripe_customer_id;
    }

    // Create subscription checkout session in popup
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: "subscription",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Pro Agent Plan",
              description: "Premium features for real estate agents",
            },
            unit_amount: 2999, // $29.99
            recurring: {
              interval: "month",
            },
          },
          quantity: 1,
        },
      ],
      success_url: `${req.headers.get("origin")}/subscription-success.html`,
      cancel_url: `${req.headers.get("origin")}/subscription-cancel.html`,
      metadata: {
        user_id: userId,
      },
    });

    return new Response(JSON.stringify({ sessionUrl: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error creating subscription session:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});