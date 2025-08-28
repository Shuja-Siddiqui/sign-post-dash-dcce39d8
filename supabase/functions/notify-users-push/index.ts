import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotifyUsersRequest {
  notificationId: string;
  userIds?: string[];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { notificationId, userIds }: NotifyUsersRequest = await req.json();

    if (!notificationId) {
      return new Response(
        JSON.stringify({ error: 'Notification ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing push notification for notification ID:', notificationId);

    // Get the notification details
    const { data: notification, error: notificationError } = await supabase
      .from('notifications')
      .select('*')
      .eq('id', notificationId)
      .single();

    if (notificationError || !notification) {
      console.error('Error fetching notification:', notificationError);
      return new Response(
        JSON.stringify({ error: 'Notification not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send push notification
    const { data, error } = await supabase.functions.invoke('send-push-notification', {
      body: {
        title: notification.title,
        body: notification.message,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        data: {
          notificationId: notification.id,
          type: notification.type,
          referenceId: notification.reference_id,
          referenceType: notification.reference_type,
          ...notification.data
        },
        userIds: userIds || [notification.user_id]
      }
    });

    if (error) {
      console.error('Error sending push notification:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to send push notification' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Push notification sent successfully:', data);

    return new Response(
      JSON.stringify({ 
        message: 'Push notification sent successfully',
        ...data 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in notify-users-push function:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});