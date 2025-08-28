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
    console.log('Processing job payment...');
    
    const { paymentMethodId, amount, currency = 'usd', jobData } = await req.json();

    if (!paymentMethodId || !amount || !jobData) {
      throw new Error("Payment method ID, amount, and job data are required");
    }

    console.log('Payment request:', { paymentMethodId, amount, currency, jobData });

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
    
    if (userError || !user?.email) {
      throw new Error("User not authenticated");
    }

    console.log('Authenticated user:', user.email);

    // Get payment method details to verify it belongs to a customer
    const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId);
    
    if (!paymentMethod.customer) {
      throw new Error("Payment method must be attached to a customer");
    }

    console.log('Payment method customer:', paymentMethod.customer);

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency,
      customer: paymentMethod.customer as string,
      payment_method: paymentMethodId,
      confirm: true,
      return_url: `${req.headers.get("origin")}/`,
      description: `Installation job payment - ${jobData.propertyAddress}`,
      metadata: {
        user_id: user.id,
        job_type: jobData.orderType,
        property_address: jobData.propertyAddress,
        sign_type: jobData.signType,
      },
    });

    console.log('Payment intent created:', paymentIntent.id, paymentIntent.status);

    if (paymentIntent.status === 'succeeded') {
      // Payment successful, proceed with job creation
      console.log('Payment successful, creating job...');

      // Determine territory zip codes from provided data or extract from address
      const deriveZipFromAddress = (address: string): string | null => {
        if (!address) return null;
        // Prefer pattern: "ST 12345" (state code followed by ZIP)
        const stateZip = address.match(/[A-Z]{2}\s+(\d{5})(?:-\d{4})?/);
        if (stateZip) return stateZip[1];
        // Next: ZIP right before country name
        const beforeUsa = address.match(/(\d{5})(?:-\d{4})?\s*,?\s*(?:USA|United States)/i);
        if (beforeUsa) return beforeUsa[1];
        // Fallback: last 5-digit pattern in the string
        const allZips = address.match(/\b\d{5}(?:-\d{4})?\b/g);
        if (allZips && allZips.length) return allZips[allZips.length - 1].slice(0, 5);
        return null;
      };

      const extractedZip = Array.isArray(jobData?.territoryZipCodes) && jobData.territoryZipCodes.length > 0
        ? jobData.territoryZipCodes[0]
        : deriveZipFromAddress(jobData.propertyAddress);

      const territoryZipCodes = Array.isArray(jobData?.territoryZipCodes) && jobData.territoryZipCodes.length > 0
        ? jobData.territoryZipCodes
        : (extractedZip ? [extractedZip] : []);

      // Create the job record in available_jobs
      const jobRecord = {
        agent_id: user.id,
        property_address: jobData.propertyAddress,
        coordinates: jobData.coordinates,
        order_type: jobData.orderType,
        sign_type: jobData.signType.replace('_', ' '),
        agent_name: jobData.agentName || user.email,
        agent_company: jobData.agentCompany || '',
        number_of_posts: jobData.numberOfPosts || 1,
        estimated_time: jobData.estimatedTime || 30,
        payment_amount: amount,
        priority: jobData.urgency === 'urgent' ? 'high' : 'normal',
        deadline: new Date(new Date(jobData.scheduledDate).getTime() + 24 * 60 * 60 * 1000).toISOString(),
        special_instructions: jobData.specialInstructions || '',
        sign_placements: jobData.signPlacements || [],
        riders: jobData.riders || [],
        territory_zip_codes: territoryZipCodes,
      };

      const { data: createdJob, error: jobError } = await supabaseAdmin
        .from('available_jobs')
        .insert(jobRecord)
        .select()
        .single();

      if (jobError) {
        console.error('Job creation error:', jobError);
        throw new Error(`Failed to create job: ${jobError.message}`);
      }

      console.log('Job created successfully:', createdJob.id, 'ZIPs:', territoryZipCodes);

      return new Response(JSON.stringify({ 
        success: true,
        paymentIntentId: paymentIntent.id,
        jobId: createdJob.id,
        message: 'Payment processed and job created successfully'
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } else {
      console.error('Payment failed:', paymentIntent.status);
      throw new Error(`Payment failed with status: ${paymentIntent.status}`);
    }

  } catch (error) {
    console.error("Error processing job payment:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});