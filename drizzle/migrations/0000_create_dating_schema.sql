CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 40),
  birthdate date NOT NULL,
  gender text NOT NULL CHECK (gender IN ('woman','man','nonbinary')),
  interested_in text[] NOT NULL CHECK (cardinality(interested_in) >= 1 AND interested_in <@ ARRAY['woman','man','nonbinary']::text[]),
  looking_for text NOT NULL DEFAULT 'unsure' CHECK (looking_for IN ('long_term','short_term','friends','unsure')),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 60),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 500),
  interests text[] NOT NULL DEFAULT '{}' CHECK (cardinality(interests) <= 8),
  photo_url text,
  age_min integer NOT NULL DEFAULT 18 CHECK (age_min >= 18),
  age_max integer NOT NULL DEFAULT 99 CHECK (age_max >= age_min AND age_max <= 99),
  paused boolean NOT NULL DEFAULT false,
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX profiles_discover_idx ON public.profiles (gender, paused, created_at DESC);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own profile" ON public.profiles
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.profiles_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.birthdate > (current_date - interval '18 years')::date THEN
    RAISE EXCEPTION 'You must be 18 or older to use this app';
  END IF;
  IF NEW.birthdate < (current_date - interval '100 years')::date THEN
    RAISE EXCEPTION 'Please enter a valid date of birth';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER profiles_validate_trg BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_validate();

CREATE TABLE public.swipes (
  swiper_id uuid NOT NULL,
  target_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  liked boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (swiper_id, target_id),
  CHECK (swiper_id <> target_id)
);
CREATE INDEX swipes_target_idx ON public.swipes (target_id, swiper_id) WHERE liked;
GRANT SELECT ON public.swipes TO authenticated;
GRANT ALL ON public.swipes TO service_role;
ALTER TABLE public.swipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own swipes" ON public.swipes
  FOR SELECT TO authenticated USING (swiper_id = (select auth.uid()));

CREATE TABLE public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  user_b uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz,
  a_read_at timestamptz NOT NULL DEFAULT now(),
  b_read_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_a < user_b),
  UNIQUE (user_a, user_b)
);
CREATE INDEX matches_user_b_idx ON public.matches (user_b);
GRANT SELECT ON public.matches TO authenticated;
GRANT ALL ON public.matches TO service_role;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own matches" ON public.matches
  FOR SELECT TO authenticated USING (user_a = (select auth.uid()) OR user_b = (select auth.uid()));

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_match_idx ON public.messages (match_id, created_at);
GRANT SELECT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read messages in their matches" ON public.messages
  FOR SELECT TO authenticated USING (
    match_id IN (SELECT id FROM public.matches WHERE user_a = (select auth.uid()) OR user_b = (select auth.uid()))
  );

CREATE TABLE public.blocks (
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX blocks_blocked_idx ON public.blocks (blocked_id);
GRANT SELECT ON public.blocks TO authenticated;
GRANT ALL ON public.blocks TO service_role;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own blocks" ON public.blocks
  FOR SELECT TO authenticated USING (blocker_id = (select auth.uid()));

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  reported_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('inappropriate_content','harassment','fake_profile','underage','spam','other')),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_reporter_idx ON public.reports (reporter_id);
CREATE INDEX reports_reported_idx ON public.reports (reported_id, created_at DESC);
GRANT SELECT ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own reports" ON public.reports
  FOR SELECT TO authenticated USING (reporter_id = (select auth.uid()));

-- Records a like or pass and creates the match when the like is mutual.
CREATE OR REPLACE FUNCTION public.record_swipe(p_swiper uuid, p_target uuid, p_liked boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_target public.profiles%ROWTYPE;
  v_mutual boolean := false;
  v_match uuid;
BEGIN
  IF p_swiper = p_target THEN
    RAISE EXCEPTION 'You cannot swipe on yourself';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = p_swiper) THEN
    RAISE EXCEPTION 'Complete your profile first';
  END IF;
  SELECT * INTO v_target FROM public.profiles WHERE user_id = p_target;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This profile is no longer available';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.blocks
    WHERE (blocker_id = p_swiper AND blocked_id = p_target) OR (blocker_id = p_target AND blocked_id = p_swiper)
  ) THEN
    RAISE EXCEPTION 'This profile is no longer available';
  END IF;

  INSERT INTO public.swipes (swiper_id, target_id, liked) VALUES (p_swiper, p_target, p_liked)
  ON CONFLICT (swiper_id, target_id) DO UPDATE SET liked = EXCLUDED.liked, created_at = now();

  IF NOT p_liked THEN
    RETURN NULL;
  END IF;

  v_mutual := EXISTS (
    SELECT 1 FROM public.swipes WHERE swiper_id = p_target AND target_id = p_swiper AND liked
  ) OR (v_target.is_sample AND abs(hashtext(p_swiper::text || p_target::text)) % 3 <> 0);

  IF NOT v_mutual THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.matches (user_a, user_b)
  VALUES (least(p_swiper, p_target), greatest(p_swiper, p_target))
  ON CONFLICT (user_a, user_b) DO NOTHING
  RETURNING id INTO v_match;
  IF v_match IS NULL THEN
    SELECT id INTO v_match FROM public.matches
    WHERE user_a = least(p_swiper, p_target) AND user_b = greatest(p_swiper, p_target);
  END IF;
  RETURN v_match;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_swipe(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_swipe(uuid, uuid, boolean) TO service_role;

-- Profiles a person can be shown: mutual gender and age preferences, not yet swiped, not blocked.
CREATE OR REPLACE FUNCTION public.discover_profiles(p_user uuid, p_limit integer)
RETURNS TABLE (
  user_id uuid, display_name text, age integer, gender text, looking_for text, city text,
  bio text, interests text[], photo_url text, is_sample boolean
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.user_id, p.display_name,
         extract(year FROM age(current_date, p.birthdate))::integer,
         p.gender, p.looking_for, p.city, p.bio, p.interests, p.photo_url, p.is_sample
  FROM public.profiles p
  JOIN public.profiles me ON me.user_id = p_user
  WHERE p.user_id <> p_user
    AND NOT p.paused
    AND p.photo_url IS NOT NULL
    AND p.gender = ANY (me.interested_in)
    AND me.gender = ANY (p.interested_in)
    AND extract(year FROM age(current_date, p.birthdate)) BETWEEN me.age_min AND me.age_max
    AND extract(year FROM age(current_date, me.birthdate)) BETWEEN p.age_min AND p.age_max
    AND NOT EXISTS (SELECT 1 FROM public.swipes s WHERE s.swiper_id = p_user AND s.target_id = p.user_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.blocks b
      WHERE (b.blocker_id = p_user AND b.blocked_id = p.user_id) OR (b.blocker_id = p.user_id AND b.blocked_id = p_user)
    )
  ORDER BY
    EXISTS (SELECT 1 FROM public.swipes s WHERE s.swiper_id = p.user_id AND s.target_id = p_user AND s.liked) DESC,
    p.is_sample ASC,
    p.created_at DESC
  LIMIT greatest(1, least(p_limit, 50));
$$;
REVOKE EXECUTE ON FUNCTION public.discover_profiles(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discover_profiles(uuid, integer) TO service_role;