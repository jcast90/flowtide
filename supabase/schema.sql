-- Supabase PostgreSQL schema for Flowtide

-- Waitlist
CREATE TABLE IF NOT EXISTS flowtide_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  source text,
  created_at timestamptz DEFAULT now()
);

-- User profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS flowtide_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  full_name text,
  email text,
  avatar_url text,
  plan text DEFAULT 'free',
  stripe_customer_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- API keys
CREATE TABLE IF NOT EXISTS flowtide_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL,
  key_hash text NOT NULL,
  prefix text NOT NULL,
  last_used_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Analytics
CREATE TABLE IF NOT EXISTS flowtide_page_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page text,
  referrer text,
  user_agent text,
  country text,
  created_at timestamptz DEFAULT now()
);

-- Follow-Up Flows
CREATE TABLE IF NOT EXISTS flowtide_follow_up_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  steps_count integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Quotes
CREATE TABLE IF NOT EXISTS flowtide_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users ON DELETE CASCADE,
  customer_name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'followed-up', 'closed', 'lost')),
  amount numeric(10,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS and policies for waitlist
ALTER TABLE flowtide_waitlist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone" ON "flowtide_waitlist";
CREATE POLICY "Anyone can join waitlist" ON flowtide_waitlist FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Anyone" ON "flowtide_waitlist";
CREATE POLICY "Anyone can read waitlist" ON flowtide_waitlist FOR SELECT USING (true);

-- Enable RLS and policies for profiles
ALTER TABLE flowtide_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users" ON "flowtide_profiles";
CREATE POLICY "Users can view own profile" ON flowtide_profiles
  FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users" ON "flowtide_profiles";
CREATE POLICY "Users can update own profile" ON flowtide_profiles
  FOR UPDATE USING (auth.uid() = id);
DROP POLICY IF EXISTS "Service" ON "flowtide_profiles";
CREATE POLICY "Service role full access to profiles" ON flowtide_profiles
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Enable RLS and policies for api_keys
ALTER TABLE flowtide_api_keys ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users" ON "flowtide_api_keys";
CREATE POLICY "Users can view own api_keys" ON flowtide_api_keys
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_api_keys";
CREATE POLICY "Users can insert own api_keys" ON flowtide_api_keys
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_api_keys";
CREATE POLICY "Users can update own api_keys" ON flowtide_api_keys
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_api_keys";
CREATE POLICY "Users can delete own api_keys" ON flowtide_api_keys
  FOR DELETE USING (auth.uid() = user_id);

-- Enable RLS and policies for follow_up_flows
ALTER TABLE flowtide_follow_up_flows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users" ON "flowtide_follow_up_flows";
CREATE POLICY "Users can view own follow_up_flows" ON flowtide_follow_up_flows
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_follow_up_flows";
CREATE POLICY "Users can insert own follow_up_flows" ON flowtide_follow_up_flows
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_follow_up_flows";
CREATE POLICY "Users can update own follow_up_flows" ON flowtide_follow_up_flows
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_follow_up_flows";
CREATE POLICY "Users can delete own follow_up_flows" ON flowtide_follow_up_flows
  FOR DELETE USING (auth.uid() = user_id);

-- Enable RLS and policies for quotes
ALTER TABLE flowtide_quotes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users" ON "flowtide_quotes";
CREATE POLICY "Users can view own quotes" ON flowtide_quotes
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_quotes";
CREATE POLICY "Users can insert own quotes" ON flowtide_quotes
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_quotes";
CREATE POLICY "Users can update own quotes" ON flowtide_quotes
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users" ON "flowtide_quotes";
CREATE POLICY "Users can delete own quotes" ON flowtide_quotes
  FOR DELETE USING (auth.uid() = user_id);

-- Auth trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.flowtide_profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_flowtide ON auth.users;
CREATE TRIGGER on_auth_user_created_flowtide
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at on follow_up_flows
CREATE TRIGGER update_flowtide_follow_up_flows_updated_at
  BEFORE UPDATE ON flowtide_follow_up_flows
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for updated_at on quotes
CREATE TRIGGER update_flowtide_quotes_updated_at
  BEFORE UPDATE ON flowtide_quotes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Indexes for follow_up_flows
CREATE INDEX IF NOT EXISTS idx_flowtide_follow_up_flows_user_id ON flowtide_follow_up_flows(user_id);
CREATE INDEX IF NOT EXISTS idx_flowtide_follow_up_flows_created_at ON flowtide_follow_up_flows(created_at DESC);

-- Indexes for quotes
CREATE INDEX IF NOT EXISTS idx_flowtide_quotes_user_id ON flowtide_quotes(user_id);
CREATE INDEX IF NOT EXISTS idx_flowtide_quotes_created_at ON flowtide_quotes(created_at DESC);


CREATE TABLE IF NOT EXISTS "flowtide_waitlist" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "flowtide_api_keys" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  prefix TEXT NOT NULL,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS "flowtide_waitlist"
  ADD COLUMN IF NOT EXISTS anon_id TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'landing_page',
  ADD COLUMN IF NOT EXISTS experiment_key TEXT,
  ADD COLUMN IF NOT EXISTS variant_key TEXT,
  ADD COLUMN IF NOT EXISTS utm_source TEXT,
  ADD COLUMN IF NOT EXISTS utm_medium TEXT,
  ADD COLUMN IF NOT EXISTS utm_campaign TEXT,
  ADD COLUMN IF NOT EXISTS referrer TEXT;

CREATE TABLE IF NOT EXISTS "flowtide_page_views" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page TEXT NOT NULL,
  referrer TEXT,
  user_agent TEXT,
  country TEXT,
  anon_id TEXT,
  experiment_key TEXT,
  variant_key TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "flowtide_experiment_assignments" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anon_id TEXT NOT NULL,
  experiment_key TEXT NOT NULL,
  variant_key TEXT NOT NULL,
  first_page TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (experiment_key, anon_id)
);

CREATE TABLE IF NOT EXISTS "flowtide_experiment_events" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  anon_id TEXT,
  email TEXT,
  experiment_key TEXT,
  variant_key TEXT,
  page TEXT,
  country TEXT,
  props JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Backfill columns if tables already existed (LLM-generated) before runtime extensions ran.
ALTER TABLE IF EXISTS "flowtide_page_views"
  ADD COLUMN IF NOT EXISTS anon_id TEXT,
  ADD COLUMN IF NOT EXISTS experiment_key TEXT,
  ADD COLUMN IF NOT EXISTS variant_key TEXT,
  ADD COLUMN IF NOT EXISTS utm_source TEXT,
  ADD COLUMN IF NOT EXISTS utm_medium TEXT,
  ADD COLUMN IF NOT EXISTS utm_campaign TEXT;

ALTER TABLE IF EXISTS "flowtide_experiment_assignments"
  ADD COLUMN IF NOT EXISTS anon_id TEXT,
  ADD COLUMN IF NOT EXISTS experiment_key TEXT,
  ADD COLUMN IF NOT EXISTS variant_key TEXT,
  ADD COLUMN IF NOT EXISTS first_page TEXT;

ALTER TABLE IF EXISTS "flowtide_experiment_events"
  ADD COLUMN IF NOT EXISTS anon_id TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS experiment_key TEXT,
  ADD COLUMN IF NOT EXISTS variant_key TEXT,
  ADD COLUMN IF NOT EXISTS page TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS props JSONB DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS "flowtide_page_views_created_at_idx"
  ON "flowtide_page_views" (created_at DESC);
CREATE INDEX IF NOT EXISTS "flowtide_page_views_experiment_idx"
  ON "flowtide_page_views" (experiment_key, variant_key, created_at DESC);
CREATE INDEX IF NOT EXISTS "flowtide_waitlist_experiment_idx"
  ON "flowtide_waitlist" (experiment_key, variant_key, created_at DESC);
CREATE INDEX IF NOT EXISTS "flowtide_experiment_assignments_lookup_idx"
  ON "flowtide_experiment_assignments" (experiment_key, anon_id);
CREATE INDEX IF NOT EXISTS "flowtide_experiment_events_created_at_idx"
  ON "flowtide_experiment_events" (event_name, created_at DESC);
CREATE INDEX IF NOT EXISTS "flowtide_experiment_events_experiment_idx"
  ON "flowtide_experiment_events" (experiment_key, variant_key, created_at DESC);

ALTER TABLE "flowtide_api_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "flowtide_page_views" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "flowtide_experiment_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "flowtide_experiment_events" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flowtide_api_keys_user_crud" ON "flowtide_api_keys";
CREATE POLICY "flowtide_api_keys_user_crud" ON "flowtide_api_keys" FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "flowtide_page_views_public_insert" ON "flowtide_page_views";
CREATE POLICY "flowtide_page_views_public_insert" ON "flowtide_page_views" FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "flowtide_experiment_assignments_public_access" ON "flowtide_experiment_assignments";
CREATE POLICY "flowtide_experiment_assignments_public_access" ON "flowtide_experiment_assignments" FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "flowtide_experiment_events_public_access" ON "flowtide_experiment_events";
CREATE POLICY "flowtide_experiment_events_public_access" ON "flowtide_experiment_events" FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "flowtide_experiment_assignments_updated_at" ON "flowtide_experiment_assignments";
CREATE TRIGGER "flowtide_experiment_assignments_updated_at"
  BEFORE UPDATE ON "flowtide_experiment_assignments"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS "flowtide_blog_posts" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT 'Editorial Team',
  meta_title TEXT,
  meta_description TEXT,
  target_keyword TEXT,
  secondary_keywords TEXT[],
  faq JSONB DEFAULT '[]'::jsonb,
  key_takeaways TEXT[],
  category TEXT,
  tags TEXT[],
  status TEXT NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  related_slugs TEXT[],
  cta_type TEXT DEFAULT 'waitlist',
  seo_week_number INTEGER,
  generation_cost_usd REAL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "flowtide_blog_posts_slug_idx"
  ON "flowtide_blog_posts" (slug);
CREATE INDEX IF NOT EXISTS "flowtide_blog_posts_status_published_idx"
  ON "flowtide_blog_posts" (status, published_at DESC);

ALTER TABLE "flowtide_blog_posts" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flowtide_blog_posts_public_read" ON "flowtide_blog_posts";
CREATE POLICY "flowtide_blog_posts_public_read" ON "flowtide_blog_posts" FOR SELECT TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "flowtide_blog_posts_service_all" ON "flowtide_blog_posts";
CREATE POLICY "flowtide_blog_posts_service_all" ON "flowtide_blog_posts" FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "flowtide_blog_posts_anon_insert" ON "flowtide_blog_posts";
CREATE POLICY "flowtide_blog_posts_anon_insert" ON "flowtide_blog_posts" FOR INSERT TO anon WITH CHECK (true);

DROP POLICY IF EXISTS "flowtide_blog_posts_anon_update" ON "flowtide_blog_posts";
CREATE POLICY "flowtide_blog_posts_anon_update" ON "flowtide_blog_posts" FOR UPDATE TO anon USING (true) WITH CHECK (true);

-- Ensure prefixed profiles table exists (template has unprefixed 'profiles',
-- but incubator pattern requires prefixed tables)
CREATE TABLE IF NOT EXISTS "flowtide_profiles" (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
  stripe_customer_id TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure profiles table has email column (for Stripe webhook user lookup)
ALTER TABLE IF EXISTS "flowtide_profiles"
  ADD COLUMN IF NOT EXISTS email TEXT;

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user_flowtide()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public."flowtide_profiles" (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS "on_auth_user_created_flowtide" ON auth.users;
CREATE TRIGGER "on_auth_user_created_flowtide"
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user_flowtide();

ALTER TABLE IF EXISTS "flowtide_profiles" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flowtide_profiles_select_own" ON "flowtide_profiles";
CREATE POLICY "flowtide_profiles_select_own" ON "flowtide_profiles" FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "flowtide_profiles_update_own" ON "flowtide_profiles";
CREATE POLICY "flowtide_profiles_update_own" ON "flowtide_profiles" FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "flowtide_profiles_service_role" ON "flowtide_profiles";
CREATE POLICY "flowtide_profiles_service_role" ON "flowtide_profiles" FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ── Growth Activation schedules (seeded by Step 7.5) ──────────────
CREATE TABLE IF NOT EXISTS "flowtide_blog_schedule" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cadence_per_week INTEGER NOT NULL DEFAULT 1,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  tone TEXT NOT NULL DEFAULT 'practical',
  next_post_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + interval '1 day'),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "flowtide_social_schedule" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platforms JSONB NOT NULL DEFAULT '["twitter","linkedin"]'::jsonb,
  cadence_per_week INTEGER NOT NULL DEFAULT 5,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_post_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + interval '1 day'),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "flowtide_email_campaign_schedule" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sequences JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE "flowtide_blog_schedule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "flowtide_social_schedule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "flowtide_email_campaign_schedule" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flowtide_blog_schedule_service" ON "flowtide_blog_schedule";
CREATE POLICY "flowtide_blog_schedule_service" ON "flowtide_blog_schedule" FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "flowtide_social_schedule_service" ON "flowtide_social_schedule";
CREATE POLICY "flowtide_social_schedule_service" ON "flowtide_social_schedule" FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "flowtide_email_campaign_schedule_service" ON "flowtide_email_campaign_schedule";
CREATE POLICY "flowtide_email_campaign_schedule_service" ON "flowtide_email_campaign_schedule" FOR ALL TO service_role USING (true) WITH CHECK (true);
