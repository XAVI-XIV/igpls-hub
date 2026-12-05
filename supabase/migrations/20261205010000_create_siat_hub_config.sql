-- Shared SIAT HUB redirect configuration.
-- The URL is intentionally isolated from system_settings so regular members can
-- read only this one value without receiving access to other system settings.

CREATE TABLE IF NOT EXISTS public.siat_hub_config (
  id integer PRIMARY KEY CHECK (id = 1),
  url text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE public.siat_hub_config ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.siat_hub_config TO authenticated;
GRANT INSERT, UPDATE ON public.siat_hub_config TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can read SIAT HUB URL" ON public.siat_hub_config;
CREATE POLICY "Authenticated users can read SIAT HUB URL"
  ON public.siat_hub_config
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "HUB admins can insert SIAT HUB URL" ON public.siat_hub_config;
CREATE POLICY "HUB admins can insert SIAT HUB URL"
  ON public.siat_hub_config
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.user_accounts ua
      WHERE ua.auth_user_id = auth.uid()
        AND ua.role = 'HUB_ADMIN'
        AND ua.enabled = true
    )
  );

DROP POLICY IF EXISTS "HUB admins can update SIAT HUB URL" ON public.siat_hub_config;
CREATE POLICY "HUB admins can update SIAT HUB URL"
  ON public.siat_hub_config
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_accounts ua
      WHERE ua.auth_user_id = auth.uid()
        AND ua.role = 'HUB_ADMIN'
        AND ua.enabled = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.user_accounts ua
      WHERE ua.auth_user_id = auth.uid()
        AND ua.role = 'HUB_ADMIN'
        AND ua.enabled = true
    )
  );

COMMENT ON TABLE public.siat_hub_config IS
  'Single shared SIAT HUB destination. Authenticated users may read; HUB_ADMIN may configure.';
