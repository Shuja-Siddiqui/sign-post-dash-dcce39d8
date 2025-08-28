import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Nodemailer configuration
import nodemailer from "npm:nodemailer@latest";

const SMTP_CONFIG = {
  host: Deno.env.get('SMTP_HOST') || 'mail.signpostdash.com',
  port: parseInt(Deno.env.get('SMTP_PORT') || '465'),
  secure: parseInt(Deno.env.get('SMTP_PORT') || '465') === 465, // Use TLS/SSL for port 465
  auth: {
    user: Deno.env.get('SMTP_USER') || 'noreply@signpostdash.com',
    pass: Deno.env.get('SMTP_PASSWORD'),
  },
};

async function sendSMTPEmail(to: string, subject: string, html: string): Promise<boolean> {
  try {
    // Validate SMTP configuration
    if (!SMTP_CONFIG.auth.pass) {
      console.error('SMTP_PASSWORD not configured');
      return false;
    }

    // Create transporter using nodemailer
    const transporter = nodemailer.createTransport(SMTP_CONFIG);
    
    // Verify connection
    try {
      await transporter.verify();
      console.log('SMTP connection verified successfully');
    } catch (verifyError) {
      console.error('SMTP verification failed:', verifyError);
      return false;
    }
    
    // Send email
    const info = await transporter.sendMail({
      from: `SignPostDash <${SMTP_CONFIG.auth.user}>`,
      to: to,
      subject: subject,
      html: html,
    });

    console.log('Email sent successfully:', {
      messageId: info.messageId,
      to,
      subject
    });
    
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

function generateApprovalEmailHTML(installerName: string, loginUrl: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Your SignPostDash Account is Approved</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; }
        .header { background: linear-gradient(135deg, #10b981, #059669); padding: 32px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 32px; }
        .success-icon { text-align: center; font-size: 48px; margin: 24px 0; }
        .message { font-size: 16px; line-height: 1.6; color: #374151; margin: 24px 0; text-align: center; }
        .cta { text-align: center; margin: 32px 0; }
        .btn { display: inline-block; padding: 16px 32px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; }
        .btn:hover { background-color: #2563eb; }
        .footer { background-color: #f8fafc; padding: 24px; text-align: center; color: #64748b; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Account Approved!</h1>
        </div>
        <div class="content">
          <div class="success-icon">✅</div>
          
          <p class="message">
            Hello ${installerName},<br><br>
            Congratulations! Your SignPostDash Installer account has been approved. You can now log in and start receiving orders.
          </p>
          
          <div class="cta">
            <a href="${loginUrl}" class="btn">Login to Your Account</a>
          </div>
          
          <p style="color: #64748b; font-size: 14px; text-align: center; margin-top: 32px;">
            Welcome to the SignPostDash team! We're excited to have you on board.
          </p>
        </div>
        <div class="footer">
          <p>© 2024 SignPostDash. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

function generateRejectionEmailHTML(installerName: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Your SignPostDash Account Request</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; }
        .header { background: linear-gradient(135deg, #ef4444, #dc2626); padding: 32px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 32px; }
        .message { font-size: 16px; line-height: 1.6; color: #374151; margin: 24px 0; text-align: center; }
        .footer { background-color: #f8fafc; padding: 24px; text-align: center; color: #64748b; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Account Request Update</h1>
        </div>
        <div class="content">
          <p class="message">
            Hello ${installerName},<br><br>
            We're sorry, but your SignPostDash Installer account request has been declined.
          </p>
          
          <p style="color: #64748b; font-size: 14px; text-align: center; margin-top: 32px;">
            Thank you for your interest in SignPostDash.
          </p>
        </div>
        <div class="footer">
          <p>© 2024 SignPostDash. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { action, userId } = await req.json();

    if (!action || !userId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: action, userId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action !== 'approve' && action !== 'reject') {
      return new Response(
        JSON.stringify({ error: 'Invalid action. Must be "approve" or "reject"' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get installer profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .eq('role', 'installer')
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: 'Installer not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get installer email from auth.users (we need service role key for this)
    const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(userId);
    
    if (authError || !authUser.user) {
      return new Response(
        JSON.stringify({ error: 'User not found in auth' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const installerEmail = authUser.user.email;
    const loginUrl = `${supabaseUrl.replace('.supabase.co', '.lovable.app')}/`;

    if (action === 'approve') {
      // Activate the installer account
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ is_active: true })
        .eq('user_id', userId);

      if (updateError) {
        console.error('Error activating installer:', updateError);
        return new Response(
          JSON.stringify({ error: 'Failed to activate installer' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Send approval email to installer
      const approvalEmailHTML = generateApprovalEmailHTML(profile.name, loginUrl);
      await sendSMTPEmail(
        installerEmail!,
        'Your SignPostDash Account is Approved',
        approvalEmailHTML
      );

      // Create notification for installer
      await supabase.rpc('create_notification', {
        p_user_id: userId,
        p_type: 'account_approved',
        p_title: 'Your SignPostDash account is approved',
        p_message: 'Congratulations! Your SignPostDash Installer account has been approved. You can now log in and start receiving orders.',
        p_data: {},
        p_reference_id: userId,
        p_reference_type: 'account_approval'
      });

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `${profile.name} has been approved and activated`,
          action: 'approved'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (action === 'reject') {
      // Send rejection email first
      const rejectionEmailHTML = generateRejectionEmailHTML(profile.name);
      await sendSMTPEmail(
        installerEmail!,
        'Your SignPostDash Account Request',
        rejectionEmailHTML
      );

      // Delete the user profile
      const { error: deleteProfileError } = await supabase
        .from('profiles')
        .delete()
        .eq('user_id', userId);

      if (deleteProfileError) {
        console.error('Error deleting profile:', deleteProfileError);
        return new Response(
          JSON.stringify({ error: 'Failed to delete installer profile' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Delete the auth user
      const { error: deleteAuthError } = await supabase.auth.admin.deleteUser(userId);
      
      if (deleteAuthError) {
        console.error('Error deleting auth user:', deleteAuthError);
        // Don't return error here as profile is already deleted
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `${profile.name} has been rejected and removed`,
          action: 'rejected'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Error in process-installer-request:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});