-- Store the configurable SIAT HUB redirect destination in the existing singleton settings row.
ALTER TABLE public.system_settings
  ADD COLUMN IF NOT EXISTS siat_hub_url text;

COMMENT ON COLUMN public.system_settings.siat_hub_url IS
  'HTTPS destination opened by the SIAT HUB sidebar link; configurable by HUB_ADMIN in Veronica System.';
