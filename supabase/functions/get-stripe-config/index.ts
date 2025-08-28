import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Getting Stripe configuration...');
    const publishableKey = Deno.env.get("STRIPE_PUBLISHABLE_KEY");
    
    console.log('Publishable key exists:', !!publishableKey);
    
    if (!publishableKey) {
      console.error('STRIPE_PUBLISHABLE_KEY environment variable not set');
      throw new Error("Stripe publishable key not configured");
    }

    console.log('Returning Stripe config successfully');
    return new Response(JSON.stringify({ publishableKey }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error getting Stripe config:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});