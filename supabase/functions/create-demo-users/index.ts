import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Create admin client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    const demoUsers = [
      {
        email: "agent@demo.com",
        password: "demo123",
        profile: {
          name: "Sarah Johnson",
          role: "agent",
          company: "Premier Realty",
          phone: "(555) 123-4567",
          city: "Beverly Hills",
          zipCode: "90210"
        }
      },
      {
        email: "installer@demo.com", 
        password: "demo123",
        profile: {
          name: "Mike Davis",
          role: "installer", 
          company: "SignPro Installations",
          phone: "(555) 234-5678",
          city: "Los Angeles",
          zipCode: "90001"
        }
      },
      {
        email: "maker@demo.com",
        password: "demo123", 
        profile: {
          name: "Lisa Chen",
          role: "maker",
          company: "Elite Sign Manufacturing", 
          phone: "(555) 345-6789",
          city: "Santa Monica",
          zipCode: "90401"
        }
      },
      {
        email: "admin@demo.com",
        password: "demo123",
        profile: {
          name: "Alex Rodriguez",
          role: "admin",
          company: "SignPostDash Inc",
          phone: "(555) 456-7890",
          city: "Downtown LA",
          zipCode: "90014"
        }
      }
    ];

    const results = [];

    for (const demoUser of demoUsers) {
      try {
        // Check if user already exists
        const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
        const userExists = existingUsers.users.some(u => u.email === demoUser.email);
        
        if (userExists) {
          console.log(`User ${demoUser.email} already exists, skipping...`);
          results.push({ email: demoUser.email, status: 'already_exists' });
          continue;
        }

        // Create user
        const { data: userData, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: demoUser.email,
          password: demoUser.password,
          email_confirm: true,
          user_metadata: demoUser.profile
        });

        if (createError) {
          console.error(`Error creating user ${demoUser.email}:`, createError);
          results.push({ email: demoUser.email, status: 'error', error: createError.message });
          continue;
        }

        // Create profile with city and zip_code
        const { error: profileError } = await supabaseAdmin
          .from('profiles')
          .insert({
            user_id: userData.user.id,
            name: demoUser.profile.name,
            role: demoUser.profile.role,
            company: demoUser.profile.company,
            phone: demoUser.profile.phone,
            city: demoUser.profile.city,
            zip_code: demoUser.profile.zipCode
          });

        if (profileError) {
          console.error(`Error creating profile for ${demoUser.email}:`, profileError);
          results.push({ email: demoUser.email, status: 'error', error: profileError.message });
          continue;
        }

        console.log(`Successfully created user: ${demoUser.email}`);
        results.push({ email: demoUser.email, status: 'created', user_id: userData.user.id });

      } catch (error) {
        console.error(`Error processing user ${demoUser.email}:`, error);
        results.push({ email: demoUser.email, status: 'error', error: error.message });
      }
    }

    return new Response(
      JSON.stringify({ 
        message: 'Demo users creation completed',
        results: results
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in create-demo-users function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});