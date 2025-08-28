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
    const { userId, accountData } = await req.json();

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

    // Get user details
    const { data: user } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (!user.user?.email) {
      throw new Error("User email not found");
    }

    // Prepare account data
    const accountParams: any = {
      type: "express",
      country: "US",
      email: user.user.email,
      business_type: accountData?.businessType || "individual",
      capabilities: {
        transfers: { requested: true },
      },
      business_profile: {
        mcc: "7392", // Real estate services
        product_description: "Real estate sign installation services",
      },
      metadata: {
        user_id: userId,
      },
    };

    // If account data is provided, include it in the account creation
    if (accountData) {
      if (accountData.businessType === 'individual') {
        // Add individual details for individual accounts only
        if (accountData.firstName && accountData.lastName) {
          accountParams.individual = {
            first_name: accountData.firstName,
            last_name: accountData.lastName,
            email: accountData.email || user.user.email,
            phone: accountData.phone,
            address: {
              line1: accountData.address.line1,
              city: accountData.address.city,
              state: accountData.address.state,
              postal_code: accountData.address.postalCode,
              country: "US",
            },
          };

          // Add date of birth if provided
          if (accountData.dob.day && accountData.dob.month && accountData.dob.year) {
            accountParams.individual.dob = {
              day: parseInt(accountData.dob.day),
              month: parseInt(accountData.dob.month),
              year: parseInt(accountData.dob.year),
            };
          }
        }
      } else if (accountData.businessType === 'company') {
        // Add business details for company accounts only
        if (accountData.businessName) {
          accountParams.company = {
            name: accountData.businessName,
            tax_id: accountData.taxId,
            address: {
              line1: accountData.address.line1,
              city: accountData.address.city,
              state: accountData.address.state,
              postal_code: accountData.address.postalCode,
              country: "US",
            },
          };
        }
      }
    }

    // Create Stripe Connect Express account
    const account = await stripe.accounts.create(accountParams);

    // Save connect account to database
    await supabaseAdmin.from("connect_accounts").upsert({
      user_id: userId,
      stripe_account_id: account.id,
      account_type: "express",
      onboarding_status: accountData ? "complete" : "pending",
      payouts_enabled: account.payouts_enabled || false,
      details_submitted: account.details_submitted || false,
    });

    console.log("Connect account created successfully:", account.id);

    return new Response(JSON.stringify({ 
      success: true, 
      accountId: account.id,
      message: "Bank account created successfully" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error creating connect account:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});