-- Seed: Verification (email, phone, host identity) + require verified guests
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "verificationSeed": "19-flow-stays-verification.sql",
  "verification": {
    "email": true,
    "phone": true,
    "hostIdentity": true,
    "badges": true,
    "requireVerifiedGuest": true,
    "demoOnly": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-verification', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.listing.require-verified-guest.v1',
   $n$مهمان تأییدشده الزامی$n$,
   $d$اگر آگهی require_verified_guest باشد، مهمان باید email_verified و phone_verified داشته باشد$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"verified","expression":"!listing.require_verified_guest || (guest.email_verified && guest.phone_verified)","errorMessage":"GUEST_NOT_VERIFIED"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.profile.verification.form.v1',
  1, 'PUBLISHED',
  'تأیید حساب',
  'تأیید دموی ایمیل، موبایل و هویت میزبان',
  'stays',
  $s${
    "sections":[{"id":"verify","title":"تأیید","columns":1,"fields":[
      {"id":"emailVerified","type":"checkbox","label":"ایمیل تأیید شده","readOnly":true},
      {"id":"phoneVerified","type":"checkbox","label":"موبایل تأیید شده","readOnly":true},
      {"id":"identityVerified","type":"checkbox","label":"هویت میزبان تأیید شده","readOnly":true},
      {"id":"verifyEmail","type":"action","label":"تأیید ایمیل (دمو)","endpoint":"/api/v1/stays/auth/verify","method":"POST","body":{"channel":"email"}},
      {"id":"verifyPhone","type":"action","label":"تأیید موبایل (دمو)","endpoint":"/api/v1/stays/auth/verify","method":"POST","body":{"channel":"phone"}},
      {"id":"verifyIdentity","type":"action","label":"تأیید هویت میزبان (دمو)","endpoint":"/api/v1/stays/auth/verify","method":"POST","body":{"channel":"identity"}}
    ]}],
    "decisions":["VERIFY_EMAIL","VERIFY_PHONE","VERIFY_IDENTITY"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-verification', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.profile.verification.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.listing.verified-guest.form.v1',
  1, 'PUBLISHED',
  'مهمان تأییدشده',
  'میزبان می‌تواند فقط مهمان‌های تأییدشده را بپذیرد',
  'stays',
  $s${
    "sections":[{"id":"gate","title":"محدودیت رزرو","columns":1,"fields":[
      {"id":"require_verified_guest","type":"checkbox","label":"فقط مهمان تأییدشده (ایمیل + موبایل)"}
    ]}],
    "decisions":["SAVE"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-verification', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.listing.verified-guest.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
