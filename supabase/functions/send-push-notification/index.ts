import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PushNotificationRequest {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  data?: any;
  tag?: string;
  requireInteraction?: boolean;
  actions?: Array<{
    action: string;
    title: string;
  }>;
  userIds?: string[]; // If specified, send only to these users
}

// Helper functions for VAPID JWT generation and RFC8291 Web Push encryption
async function generateVapidJWT(vapidPrivateKey: string, vapidPublicKey: string, audience: string): Promise<string> {
  console.log('Generating VAPID JWT for audience:', audience);
  
  const header = { typ: 'JWT', alg: 'ES256' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    aud: audience,
    exp: now + 24 * 60 * 60, // 24 hours
    sub: 'mailto:notifications@estatesignmanager.com'
  };

  const headerB64 = base64UrlEncode(JSON.stringify(header));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  
  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  
  try {
    // Convert VAPID private key from base64url to raw format for import
    const privateKeyRaw = base64UrlToArrayBuffer(vapidPrivateKey);
    console.log('Importing VAPID private key, length:', privateKeyRaw.byteLength);
    
    const cryptoKey = await crypto.subtle.importKey(
      'pkcs8',
      privateKeyRaw,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );
    
    // Sign the JWT
    const signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      data
    );
    
    const signatureB64 = arrayBufferToBase64Url(signature);
    console.log('VAPID JWT generated successfully');
    return `${headerB64}.${payloadB64}.${signatureB64}`;
  } catch (error) {
    console.error('Error generating VAPID JWT:', error);
    throw new Error(`Failed to generate VAPID JWT: ${error.message}`);
  }
}

// RFC8291 compliant Web Push encryption
async function encryptPayload(
  payload: string,
  p256dhKey: string,
  authKey: string
): Promise<{
  ciphertext: Uint8Array;
  salt: Uint8Array;
  publicKey: Uint8Array;
}> {
  console.log('Starting RFC8291 payload encryption');
  
  try {
    // Step 1: Generate ephemeral ECDH key pair
    const keyPair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );

    // Step 2: Import receiver's public key
    const receiverPublicKeyRaw = base64UrlToArrayBuffer(p256dhKey);
    const receiverPublicKey = await crypto.subtle.importKey(
      'raw',
      receiverPublicKeyRaw,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );

    // Step 3: Perform ECDH to get shared secret
    const sharedSecret = await crypto.subtle.deriveBits(
      { name: 'ECDH', public: receiverPublicKey },
      keyPair.privateKey,
      256
    );

    // Step 4: Generate salt
    const salt = crypto.getRandomValues(new Uint8Array(16));

    // Step 5: Derive keys using HKDF
    const authSecret = base64UrlToArrayBuffer(authKey);
    
    // Derive auth info
    const authInfo = concat(
      new TextEncoder().encode('Content-Encoding: auth\x00'),
      new Uint8Array(0)
    );
    
    // Extract and expand auth
    const authPRK = await hkdfExtract(authSecret, sharedSecret);
    const authIKM = await hkdfExpand(authPRK, authInfo, 32);
    
    // Derive content encryption key
    const keyInfo = createKeyInfo(receiverPublicKeyRaw, await crypto.subtle.exportKey('raw', keyPair.publicKey));
    const contentPRK = await hkdfExtract(salt, authIKM);
    const contentEncryptionKey = await hkdfExpand(contentPRK, keyInfo, 16);
    
    // Derive nonce
    const nonceInfo = createNonceInfo(receiverPublicKeyRaw, await crypto.subtle.exportKey('raw', keyPair.publicKey));
    const nonce = await hkdfExpand(contentPRK, nonceInfo, 12);

    // Step 6: Encrypt payload using AES-GCM
    const plaintextWithPadding = addPadding(new TextEncoder().encode(payload));
    
    const encryptionKey = await crypto.subtle.importKey(
      'raw',
      contentEncryptionKey,
      { name: 'AES-GCM' },
      false,
      ['encrypt']
    );

    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: new Uint8Array(nonce) },
      encryptionKey,
      plaintextWithPadding
    );

    const senderPublicKey = await crypto.subtle.exportKey('raw', keyPair.publicKey);
    
    console.log('Payload encryption completed successfully');
    return {
      ciphertext: new Uint8Array(ciphertext),
      salt: salt,
      publicKey: new Uint8Array(senderPublicKey)
    };
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error(`Encryption failed: ${error.message}`);
  }
}

// RFC5869 HKDF implementation
async function hkdfExtract(salt: ArrayBuffer, ikm: ArrayBuffer): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    salt,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return await crypto.subtle.sign('HMAC', key, ikm);
}

async function hkdfExpand(prk: ArrayBuffer, info: ArrayBuffer, length: number): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    prk,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const infoBuffer = new Uint8Array(info.byteLength + 1);
  infoBuffer.set(new Uint8Array(info));
  infoBuffer[info.byteLength] = 1; // Counter = 1
  
  const hmac = await crypto.subtle.sign('HMAC', key, infoBuffer);
  return hmac.slice(0, length);
}

// Helper functions for RFC8291
function createKeyInfo(receiverKey: ArrayBuffer, senderKey: ArrayBuffer): ArrayBuffer {
  const keyInfo = concat(
    new TextEncoder().encode('Content-Encoding: aes128gcm\x00'),
    new TextEncoder().encode('P-256\x00'),
    concatKeys(receiverKey, senderKey)
  );
  return keyInfo;
}

function createNonceInfo(receiverKey: ArrayBuffer, senderKey: ArrayBuffer): ArrayBuffer {
  const nonceInfo = concat(
    new TextEncoder().encode('Content-Encoding: nonce\x00'),
    new TextEncoder().encode('P-256\x00'),
    concatKeys(receiverKey, senderKey)
  );
  return nonceInfo;
}

function concatKeys(receiverKey: ArrayBuffer, senderKey: ArrayBuffer): Uint8Array {
  const result = new Uint8Array(2 + receiverKey.byteLength + 2 + senderKey.byteLength);
  const view = new DataView(result.buffer);
  
  // Length of receiver key (2 bytes, big endian)
  view.setUint16(0, receiverKey.byteLength, false);
  result.set(new Uint8Array(receiverKey), 2);
  
  // Length of sender key (2 bytes, big endian)
  view.setUint16(2 + receiverKey.byteLength, senderKey.byteLength, false);
  result.set(new Uint8Array(senderKey), 4 + receiverKey.byteLength);
  
  return result;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  
  return result;
}

function addPadding(payload: Uint8Array): Uint8Array {
  // Add minimal padding: payload + delimiter (0x02) + padding length (0x00)
  const paddedLength = payload.length + 2;
  const result = new Uint8Array(paddedLength);
  result.set(payload);
  result[payload.length] = 0x02; // Delimiter
  result[payload.length + 1] = 0x00; // Padding length
  return result;
}

function base64UrlEncode(str: string): string {
  return btoa(str).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToArrayBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - base64.length % 4) % 4);
  const binary = atob(base64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function sendPushNotification(
  endpoint: string,
  payload: string,
  p256dhKey: string,
  authKey: string,
  vapidPrivateKey: string,
  vapidPublicKey: string
): Promise<Response> {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  
  try {
    // Generate VAPID JWT
    const jwt = await generateVapidJWT(vapidPrivateKey, vapidPublicKey, audience);
    
    // Encrypt the payload
    const { ciphertext, salt, publicKey } = await encryptPayload(
      payload,
      p256dhKey,
      authKey
    );
    
    // Prepare headers with RFC8291 encryption information
    const headers: Record<string, string> = {
      'Authorization': `vapid t=${jwt}, k=${vapidPublicKey}`,
      'TTL': '86400', // 24 hours
      'Content-Encoding': 'aes128gcm',
      'Content-Length': ciphertext.length.toString(),
    };
    
    console.log(`Sending encrypted payload of ${ciphertext.length} bytes to ${endpoint}`);
    
    // Send the encrypted push notification
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: ciphertext
    });
    
    if (!response.ok) {
      const responseText = await response.text();
      console.error(`Push service error (${response.status}):`, responseText);
      throw new Error(`Push service responded with status: ${response.status} - ${responseText}`);
    }
    
    return response;
  } catch (error) {
    console.error('Error in sendPushNotification:', error);
    throw error;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')!;
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')!;
    
    if (!vapidPublicKey || !vapidPrivateKey) {
      throw new Error('VAPID keys not configured');
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const {
      title,
      body,
      icon = '/favicon.ico',
      badge = '/favicon.ico',
      data = {},
      tag,
      requireInteraction = false,
      actions = [],
      userIds
    }: PushNotificationRequest = await req.json();

    if (!title || !body) {
      return new Response(
        JSON.stringify({ error: 'Title and body are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Sending push notification:', { title, body, userIds });

    // Get push subscriptions
    let query = supabase.from('push_subscriptions').select('*');
    
    if (userIds && userIds.length > 0) {
      query = query.in('user_id', userIds);
    }

    const { data: subscriptions, error: fetchError } = await query;

    if (fetchError) {
      console.error('Error fetching subscriptions:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch subscriptions' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log('No subscriptions found');
      return new Response(
        JSON.stringify({ message: 'No subscriptions found', sent: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${subscriptions.length} subscriptions`);

    // Prepare notification payload
    const payload = JSON.stringify({
      title,
      body,
      icon,
      badge,
      data,
      tag,
      requireInteraction,
      actions
    });

    let successCount = 0;
    let failureCount = 0;
    const failedSubscriptions: string[] = [];

    // Send push notifications using native Deno implementation
    for (const subscription of subscriptions) {
      try {
        console.log(`Sending to subscription ${subscription.id}`);
        
        const response = await sendPushNotification(
          subscription.endpoint,
          payload,
          subscription.p256dh_key,
          subscription.auth_key,
          vapidPrivateKey,
          vapidPublicKey
        );

        if (response.ok) {
          successCount++;
          console.log(`Successfully sent to subscription ${subscription.id}`);
        } else {
          throw new Error(`Push service responded with status: ${response.status}`);
        }

      } catch (error: any) {
        console.error('Error sending to subscription:', subscription.id, error);
        failureCount++;
        failedSubscriptions.push(subscription.id);
        
        // If subscription is invalid (410 Gone), remove it from database
        if (error.status === 410 || error.status === 404) {
          console.log(`Removing invalid subscription ${subscription.id}`);
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('id', subscription.id);
        }
      }
    }

    return new Response(
      JSON.stringify({
        message: 'Push notifications processed',
        sent: successCount,
        failed: failureCount,
        total: subscriptions.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-push-notification function:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
