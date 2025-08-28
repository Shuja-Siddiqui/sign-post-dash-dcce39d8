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
    const { adminUserId, paymentMethodId, installerUserId, jobIds, totalAmount } = await req.json();

    if (!adminUserId || !paymentMethodId || !installerUserId || !jobIds || !Array.isArray(jobIds) || !totalAmount) {
      throw new Error("Admin ID, payment method, installer ID, job IDs, and total amount are required");
    }

    console.log(`Processing admin payment of $${totalAmount} from admin ${adminUserId} to installer ${installerUserId} for ${jobIds.length} jobs`);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Verify all jobs belong to the installer and are unpaid
    const { data: jobs, error: jobsError } = await supabaseAdmin
      .from("accepted_jobs")
      .select("id, user_id, paid, installer_payment_rate")
      .in("id", jobIds)
      .eq("user_id", installerUserId)
      .eq("paid", false)
      .eq("status", "completed");

    if (jobsError) throw jobsError;

    if (jobs.length !== jobIds.length) {
      throw new Error("Some jobs are invalid, already paid, or not completed");
    }

    // Get installer's Connect account
    const { data: connectAccount, error: connectError } = await supabaseAdmin
      .from("connect_accounts")
      .select("stripe_account_id, payouts_enabled")
      .eq("user_id", installerUserId)
      .single();

    if (connectError || !connectAccount?.stripe_account_id) {
      throw new Error("Installer does not have a connected Stripe account");
    }

    if (!connectAccount.payouts_enabled) {
      throw new Error("Installer's account is not enabled for payouts yet");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2022-11-15",
    });

    // Convert to cents for Stripe
    const amountCents = Math.round(totalAmount * 100);

    console.log(`Creating payment intent for $${totalAmount} (${amountCents} cents)`);

    // Retrieve payment method to determine attached customer
    console.log(`Retrieving payment method ${paymentMethodId} to get customer context`);
    const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId);
    const customerId = typeof paymentMethod.customer === 'string' 
      ? paymentMethod.customer 
      : (paymentMethod.customer as Stripe.Customer | null)?.id;

    if (!customerId) {
      throw new Error("Selected payment method is not attached to a customer. Please attach the card to a Stripe customer first.");
    }

    console.log(`Using customer ${customerId} for payment intent with payment method ${paymentMethodId}`);

    // Create Payment Intent to charge the admin (separate charges and transfers)
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: "usd",
      customer: customerId,
      payment_method: paymentMethodId,
      confirm: true,
      description: `Payment to installer for ${jobs.length} completed installation jobs`,
      metadata: {
        admin_user_id: adminUserId,
        installer_user_id: installerUserId,
        job_count: jobs.length.toString(),
        job_ids: jobIds.join(",")
      },
      return_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/payment-return`
    });

    if (paymentIntent.status !== "succeeded") {
      throw new Error(`Payment failed with status: ${paymentIntent.status}`);
    }

    console.log(`Payment successful: ${paymentIntent.id}. Creating transfer to installer.`);

    // Create Stripe transfer to installer
    const transfer = await stripe.transfers.create({
      amount: amountCents,
      currency: "usd",
      destination: connectAccount.stripe_account_id,
      description: `Payout for ${jobs.length} completed installation jobs`,
      source_transaction: paymentIntent.latest_charge as string,
      metadata: {
        installer_user_id: installerUserId,
        job_count: jobs.length.toString(),
        job_ids: jobIds.join(","),
        payment_intent_id: paymentIntent.id
      }
    });

    console.log(`Stripe transfer created: ${transfer.id}`);

    // Create payout record in database
    const { data: payout, error: payoutError } = await supabaseAdmin
      .from("payouts")
      .insert({
        installer_id: installerUserId,
        amount: amountCents,
        currency: "usd",
        status: "paid",
        stripe_transfer_id: transfer.id,
        created_by: adminUserId
      })
      .select()
      .single();

    if (payoutError) throw payoutError;

    // Mark jobs as paid and link to payout
    const { error: updateError } = await supabaseAdmin
      .from("accepted_jobs")
      .update({ 
        paid: true,
        payment_id: payout.id,
        updated_at: new Date().toISOString()
      })
      .in("id", jobIds);

    if (updateError) throw updateError;

    console.log(`Successfully processed payment ${paymentIntent.id} and payout ${payout.id} for ${jobs.length} jobs`);

    return new Response(JSON.stringify({ 
      success: true,
      paymentIntentId: paymentIntent.id,
      payoutId: payout.id,
      stripeTransferId: transfer.id,
      amount: totalAmount,
      jobCount: jobs.length
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error processing admin payment:", error);
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});