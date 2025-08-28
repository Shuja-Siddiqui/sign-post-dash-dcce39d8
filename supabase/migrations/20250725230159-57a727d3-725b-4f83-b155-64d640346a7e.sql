-- Create admin user manually in the auth.users table
-- First, let's insert the admin user directly
DO $$
DECLARE
    admin_user_id uuid := gen_random_uuid();
BEGIN
    -- Insert admin user into auth.users
    INSERT INTO auth.users (
        id,
        instance_id,
        email,
        encrypted_password,
        email_confirmed_at,
        created_at,
        updated_at,
        raw_app_meta_data,
        raw_user_meta_data,
        is_super_admin,
        role,
        aud
    ) VALUES (
        admin_user_id,
        '00000000-0000-0000-0000-000000000000',
        'admin@demo.com',
        crypt('demo123', gen_salt('bf')), -- Hash the password
        now(),
        now(),
        now(),
        '{"provider":"email","providers":["email"]}',
        '{"name":"Alex Rodriguez","role":"admin","company":"SignPostDash Inc","phone":"(555) 456-7890"}',
        false,
        'authenticated',
        'authenticated'
    );

    -- Insert corresponding profile
    INSERT INTO public.profiles (
        user_id,
        name,
        role,
        company,
        phone,
        is_active,
        created_at,
        updated_at
    ) VALUES (
        admin_user_id,
        'Alex Rodriguez',
        'admin',
        'SignPostDash Inc',
        '(555) 456-7890',
        true,
        now(),
        now()
    );
    
    RAISE NOTICE 'Admin user created successfully with ID: %', admin_user_id;
END $$;