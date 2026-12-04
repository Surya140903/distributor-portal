-- After creating your admin Auth user in Supabase Dashboard
-- (Authentication → Users → Add user), run this with that user's UUID:

-- update public.profiles
-- set role = 'admin', full_name = 'Head Admin', is_active = true
-- where id = 'PASTE-AUTH-USER-UUID-HERE';

-- Or create admin via SQL (replace email/password):
-- NOTE: Prefer Dashboard "Add user" then promote with the UPDATE above.
-- The trigger handle_new_user will create a distributor profile by default;
-- promoting with UPDATE is the supported bootstrap path.
