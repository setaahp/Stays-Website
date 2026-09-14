/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MAPBOX_TOKEN?: string;
  readonly VITE_STAYS_API_BASE?: string;
  readonly VITE_REQUIRE_EMAIL_VERIFIED_FOR_BOOKING?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
