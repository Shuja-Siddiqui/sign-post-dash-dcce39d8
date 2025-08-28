import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface InstallerData {
  userId: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
}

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

const ADMIN_EMAIL = Deno.env.get('ADMIN_EMAIL') || 'shuja.ur.rehman0094@gmail.com';
const SIGNING_SECRET = Deno.env.get('APPROVAL_SIGNING_SECRET');

// Simple HMAC signing function
async function signPayload(payload: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(SIGNING_SECRET || 'default-secret'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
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

function generateEmailHTML(installer: InstallerData, approveUrl: string, rejectUrl: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>New Installer Account Request</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; }
        .header { background: linear-gradient(135deg, #3b82f6, #1d4ed8); padding: 32px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 32px; }
        .installer-info { background-color: #f1f5f9; padding: 24px; border-radius: 8px; margin: 24px 0; }
        .info-row { display: flex; justify-content: space-between; margin: 12px 0; }
        .info-label { font-weight: 600; color: #475569; }
        .info-value { color: #1e293b; }
        .buttons { text-align: center; margin: 32px 0; }
        .btn { display: inline-block; padding: 12px 24px; margin: 0 8px; text-decoration: none; border-radius: 6px; font-weight: 600; text-align: center; }
        .btn-approve { background-color: #10b981; color: white; }
        .btn-reject { background-color: #ef4444; color: white; }
        .btn:hover { opacity: 0.9; }
        .footer { background-color: #f8fafc; padding: 24px; text-align: center; color: #64748b; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>New Installer Account Request</h1>
        </div>
        <div class="content">
          <p>A new installer has requested to join SignPostDash. Please review their information below:</p>
          
          <div class="installer-info">
            <div class="info-row">
              <span class="info-label">Name:</span>
              <span class="info-value">${installer.name}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Email:</span>
              <span class="info-value">${installer.email}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Phone:</span>
              <span class="info-value">${installer.phone}</span>
            </div>
            ${installer.company ? `
            <div class="info-row">
              <span class="info-label">Company:</span>
              <span class="info-value">${installer.company}</span>
            </div>
            ` : ''}
          </div>
          
          <div class="buttons">
            <a href="${approveUrl}" class="btn btn-approve">Approve Account</a>
            <a href="${rejectUrl}" class="btn btn-reject">Reject Request</a>
          </div>
          
          <p style="color: #64748b; font-size: 14px; margin-top: 32px;">
            Click the buttons above to approve or reject this installer account request.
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

    const { userId, name, email, phone, company }: InstallerData = await req.json();

    if (!userId || !name || !email || !phone) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const installer: InstallerData = { userId, name, email, phone, company };

    // Create signed URLs for approve/reject actions
    const approvePayload = JSON.stringify({ action: 'approve', userId, timestamp: Date.now() });
    const rejectPayload = JSON.stringify({ action: 'reject', userId, timestamp: Date.now() });
    
    const approveSignature = await signPayload(approvePayload);
    const rejectSignature = await signPayload(rejectPayload);
    
    const baseUrl = `${supabaseUrl}/functions/v1/installer-approval-action`;
    const approveUrl = `${baseUrl}?data=${encodeURIComponent(approvePayload)}&signature=${approveSignature}`;
    const rejectUrl = `${baseUrl}?data=${encodeURIComponent(rejectPayload)}&signature=${rejectSignature}`;

    // Send email to admin
    const emailHTML = generateEmailHTML(installer, approveUrl, rejectUrl);
    const emailSent = await sendSMTPEmail(
      ADMIN_EMAIL,
      'New Installer Account Request',
      emailHTML
    );

    if (!emailSent) {
      console.error('Failed to send admin email');
    }

    // Create in-app notification for admin
    const { data: adminProfile } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('role', 'admin')
      .eq('is_active', true)
      .single();

    if (adminProfile) {
      await supabase.rpc('create_notification', {
        p_user_id: adminProfile.user_id,
        p_type: 'installer_join_request',
        p_title: 'New Installer Join Request',
        p_message: `${name} (${email}) has requested to join as an installer`,
        p_data: {
          installer_id: userId,
          installer_name: name,
          installer_email: email,
          installer_phone: phone,
          installer_company: company
        },
        p_reference_id: userId,
        p_reference_type: 'installer_request'
      });
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Admin notification sent successfully',
        emailSent 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Error in send-admin-new-installer:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});