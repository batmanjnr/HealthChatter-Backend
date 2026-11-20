import { randomBytes, randomUUID } from 'node:crypto';
import { prisma } from './prisma.js';

/*
 * Creates a Supabase Auth login (email + password, already confirmed) for an
 * account an admin sets up — staff can't sign themselves up.
 *
 * There is no Supabase service-role key in this project, so instead of the
 * Admin API this writes to Supabase's own auth tables over the database
 * connection (which runs as the `postgres` owner). The person then signs in
 * with the password given, or uses "Forgot password" on the website to set
 * their own.
 *
 * If SUPABASE_SERVICE_ROLE_KEY is ever added, swap this for
 * supabase.auth.admin.createUser().
 */
export async function createAuthUser(opts: {
  email: string;
  password?: string;
  name: string;
  role: string;
}): Promise<{ id: string; password: string }> {
  const id = randomUUID();
  const password = opts.password ?? randomBytes(9).toString('base64url');
  const email = opts.email.trim().toLowerCase();
  const meta = JSON.stringify({ name: opts.name, role: opts.role });

  await prisma.$transaction([
    prisma.$executeRaw`
      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) VALUES (
        '00000000-0000-0000-0000-000000000000', ${id}::uuid, 'authenticated', 'authenticated',
        ${email}, extensions.crypt(${password}, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb, ${meta}::jsonb, now(), now(),
        '', '', '', ''
      )`,
    prisma.$executeRaw`
      INSERT INTO auth.identities (
        id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
      ) VALUES (
        gen_random_uuid(), ${id}::uuid, ${id},
        jsonb_build_object('sub', ${id}::text, 'email', ${email}::text, 'email_verified', true),
        'email', now(), now(), now()
      )`,
  ]);

  return { id, password };
}

export async function findAuthUserId(email: string): Promise<string | null> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id::text FROM auth.users WHERE lower(email) = ${email.trim().toLowerCase()} LIMIT 1`;
  return rows[0]?.id ?? null;
}
