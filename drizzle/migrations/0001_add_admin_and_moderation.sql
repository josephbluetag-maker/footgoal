CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

INSERT INTO public.user_roles (user_id, role)
VALUES ('cad16f95-391b-41c6-a57d-458b09276c81', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

ALTER TABLE public.profiles
  ADD COLUMN suspended_at timestamptz,
  ADD COLUMN suspended_reason text;

ALTER TABLE public.reports
  ADD COLUMN status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','dismissed','actioned')),
  ADD COLUMN resolution text,
  ADD COLUMN resolved_at timestamptz,
  ADD COLUMN resolved_by uuid,
  ADD COLUMN reported_snapshot jsonb,
  ADD COLUMN chat_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX reports_status_idx ON public.reports (status, created_at DESC);

CREATE TABLE public.moderation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('photo','message')),
  outcome text NOT NULL CHECK (outcome IN ('blocked','unchecked')),
  category text NOT NULL,
  excerpt text NOT NULL DEFAULT '',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX moderation_events_created_idx ON public.moderation_events (created_at DESC);
CREATE INDEX moderation_events_user_idx ON public.moderation_events (user_id, created_at DESC);
GRANT ALL ON public.moderation_events TO service_role;
ALTER TABLE public.moderation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read blocked content" ON public.moderation_events
  FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
GRANT SELECT ON public.moderation_events TO authenticated;

CREATE OR REPLACE FUNCTION public.record_swipe(p_swiper uuid, p_target uuid, p_liked boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_target public.profiles%ROWTYPE;
  v_swiper public.profiles%ROWTYPE;
  v_mutual boolean := false;
  v_match uuid;
BEGIN
  IF p_swiper = p_target THEN
    RAISE EXCEPTION 'You cannot swipe on yourself';
  END IF;
  SELECT * INTO v_swiper FROM public.profiles WHERE user_id = p_swiper;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complete your profile first';
  END IF;
  IF v_swiper.suspended_at IS NOT NULL THEN
    RAISE EXCEPTION 'Your profile is suspended';
  END IF;
  SELECT * INTO v_target FROM public.profiles WHERE user_id = p_target;
  IF NOT FOUND OR v_target.suspended_at IS NOT NULL THEN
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
    AND me.suspended_at IS NULL
    AND p.suspended_at IS NULL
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