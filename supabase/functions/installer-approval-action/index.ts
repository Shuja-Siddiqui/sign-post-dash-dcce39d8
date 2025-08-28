import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SIGNING_SECRET = Deno.env.get('APPROVAL_SIGNING_SECRET');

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

async function verifySignature(payload: string, signature: string): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(SIGNING_SECRET || 'default-secret'),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    
    const expectedSignature = new Uint8Array(
      signature.match(/.{2}/g)?.map(byte => parseInt(byte, 16)) || []
    );
    
    return await crypto.subtle.verify('HMAC', key, expectedSignature, encoder.encode(payload));
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
}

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

function generateResponsePage(success: boolean, action: string, installerName: string): string {
  const title = success 
    ? `Installer ${action === 'approve' ? 'Approved' : 'Rejected'}` 
    : 'Error';
  
  const message = success
    ? `${installerName} has been successfully ${action === 'approve' ? 'approved' : 'rejected'}.`
    : 'There was an error processing the request.';

  const bgColor = success 
    ? (action === 'approve' ? '#10b981' : '#ef4444')
    : '#6b7280';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; margin: 0; padding: 0; background-color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .container { max-width: 500px; background-color: white; border-radius: 12px; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04); overflow: hidden; }
        .header { background-color: ${bgColor}; padding: 32px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 32px; text-align: center; }
        .message { font-size: 16px; line-height: 1.6; color: #374151; }
        .icon { font-size: 48px; margin: 16px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${title}</h1>
        </div>
        <div class="content">
          <div class="icon">${success ? (action === 'approve' ? '✅' : '❌') : '⚠️'}</div>
          <p class="message">${message}</p>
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
    const url = new URL(req.url);
    const data = url.searchParams.get('data');
    const signature = url.searchParams.get('signature');

    if (!data || !signature) {
      return new Response(
        generateResponsePage(false, '', ''),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
        }
      );
    }

    // Verify signature
    const isValid = await verifySignature(data, signature);
    if (!isValid) {
      return new Response(
        generateResponsePage(false, '', ''),
        { 
          status: 401, 
          headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
        }
      );
    }

    const payload = JSON.parse(data);
    const { action, userId, timestamp } = payload;

    // Check if the request is not too old (24 hours)
    if (Date.now() - timestamp > 24 * 60 * 60 * 1000) {
      return new Response(
        generateResponsePage(false, '', ''),
        { 
          status: 410, 
          headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
        }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get installer profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .eq('role', 'installer')
      .single();

    if (profileError || !profile) {
      console.error('Profile not found:', { userId, profileError });
      return new Response(
        generateResponsePage(false, '', ''),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
        }
      );
    }

    // Get installer's email from auth.users
    const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(userId);
    
    if (authError || !authUser.user?.email) {
      console.error('Failed to get installer email:', { userId, authError });
      return new Response(
        generateResponsePage(false, '', ''),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
        }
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
          generateResponsePage(false, '', ''),
          { 
            status: 500, 
            headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
          }
        );
      }

      // Send approval email to installer
      const approvalEmailHTML = generateApprovalEmailHTML(profile.name, loginUrl);
      const emailSent = await sendSMTPEmail(
        installerEmail,
        'Your SignPostDash Account is Approved',
        approvalEmailHTML
      );

      if (!emailSent) {
        console.error('Failed to send approval email to:', installerEmail);
      }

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
        generateResponsePage(true, 'approve', profile.name),
        { headers: { ...corsHeaders, 'Content-Type': 'text/html' } }
      );

    } else if (action === 'reject') {
      // Send rejection email first
      const rejectionEmailHTML = generateRejectionEmailHTML(profile.name);
      const emailSent = await sendSMTPEmail(
        installerEmail,
        'Your SignPostDash Account Request',
        rejectionEmailHTML
      );

      if (!emailSent) {
        console.error('Failed to send rejection email to:', installerEmail);
      }

      // Delete the user profile and auth record
      await supabase
        .from('profiles')
        .delete()
        .eq('user_id', userId);

      // Note: We can't delete from auth.users directly, but the profile deletion is sufficient
      // The admin can manually delete the auth user if needed

      return new Response(
        generateResponsePage(true, 'reject', profile.name),
        { headers: { ...corsHeaders, 'Content-Type': 'text/html' } }
      );
    }

    return new Response(
      generateResponsePage(false, '', ''),
      { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
      }
    );
    
  } catch (error) {
    console.error('Error in installer-approval-action:', error);
    return new Response(
      generateResponsePage(false, '', ''),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'text/html' } 
      }
    );
  }
});