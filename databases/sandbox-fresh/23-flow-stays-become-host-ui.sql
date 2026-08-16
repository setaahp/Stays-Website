-- Seed: Become-a-host UI sync (mf-stays /host/become/*)
-- هم‌تراز کردن دامنه، فرم‌ها، قوانین و meta فلوها با ویزاردهای جدید
-- اقامتگاه / تجربه / سرویس — بدون تغییر frontends/general
-- اجرا: npm run sandbox:seed

BEGIN;

-- ── 1) Domain config: entry + diagram steps ───────────────────
UPDATE domains
SET config = jsonb_set(
  jsonb_set(
    jsonb_set(
      config,
      '{hostBecomeFlow}',
      $hb${
        "master": "stays.host.become.v1",
        "branches": {
          "home": "stays.listing.publish.v1",
          "experience": "stays.listing.experience.publish.v1",
          "service": "stays.listing.service.publish.v1"
        },
        "mfEntry": "/stays/host/become",
        "mfBranches": {
          "home": "/stays/host/become/stay",
          "experience": "/stays/host/become/experience",
          "service": "/stays/host/become/service"
        },
        "legacyDraftPath": "/stays/host/new-listing"
      }$hb$::jsonb,
      true
    ),
    '{flowCatalogDiagram,hostBecome}',
    $diag${
      "masterFlowKey": "stays.host.become.v1",
      "masterLabel": "Become a Host — فلو واحد میزبان",
      "entryPath": "/stays/host/become",
      "routerLabel": "شاخه‌بندی (Home / Experience / Service)",
      "branches": [
        {
          "key": "home",
          "label": "اقامتگاه",
          "childFlowKey": "stays.listing.publish.v1",
          "mfPage": "/stays/host/become/stay",
          "steps": [
            "intro1", "property-type", "space-type", "pin", "precise-location", "basics",
            "intro2", "amenities", "photos", "title", "highlights", "description",
            "intro3", "booking-settings", "pricing", "discounts", "safety"
          ]
        },
        {
          "key": "experience",
          "label": "تجربه",
          "childFlowKey": "stays.listing.experience.publish.v1",
          "mfPage": "/stays/host/become/experience",
          "steps": [
            "category", "subcategory",
            "about", "location-search", "location-pin", "photos", "itinerary",
            "guest-count", "price-per-guest", "private-group-min", "review-pricing",
            "whats-included", "discounts", "legal"
          ]
        },
        {
          "key": "service",
          "label": "سرویس",
          "childFlowKey": "stays.listing.service.publish.v1",
          "mfPage": "/stays/host/become/service",
          "steps": [
            "category", "city",
            "about-years", "about-qualifications", "about-address", "location-choice",
            "photos", "offerings-intro", "offerings-list", "business-hours",
            "discounts", "legal", "service-title"
          ]
        }
      ]
    }$diag$::jsonb,
    true
  ),
  '{becomeHostUiSeed}',
  '"23-flow-stays-become-host-ui.sql"'::jsonb,
  true
),
updated_at = NOW()
WHERE id = 'stays';

-- ── 2) Flow meta: mfPages → /host/become/* ───────────────────
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(spec, '{meta,mfPages}', '["/stays/host/become","/stays/host/become/stay","/stays/host/become/experience","/stays/host/become/service","/stays/host/listings"]'::jsonb, true),
  '{meta,mfEntry}',
  '"/stays/host/become"'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.host.become.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(spec, '{meta,mfPages}', '["/stays/host/become/stay","/stays/host/listings","/stays/host/new-listing"]'::jsonb, true),
updated_at = NOW()
WHERE key = 'stays.listing.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(spec, '{meta,mfPages}', '["/stays/host/become/experience","/stays/host/listings","/stays/host/new-listing"]'::jsonb, true),
updated_at = NOW()
WHERE key = 'stays.listing.experience.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(spec, '{meta,mfPages}', '["/stays/host/become/service","/stays/host/listings","/stays/host/new-listing"]'::jsonb, true),
updated_at = NOW()
WHERE key = 'stays.listing.service.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── 3) Refresh core become-host forms (fields align with UI) ─
UPDATE form_specs
SET name = $n$انتخاب نوع میزبانی$n$,
    description = $d$صفحه /host/become — اقامتگاه / تجربه / سرویس$d$,
    spec = $s${
      "sections":[{"id":"offering","title":"چه چیزی ارائه می‌دهید؟","columns":1,"fields":[
        {"id":"offeringType","type":"select","label":"نوع","required":true,"options":[
          {"value":"home","label":"اقامتگاه","mfPage":"/stays/host/become/stay"},
          {"value":"experience","label":"تجربه","mfPage":"/stays/host/become/experience"},
          {"value":"service","label":"سرویس","mfPage":"/stays/host/become/service"}
        ]}
      ]}],
      "decisions":["CONTINUE"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.offering.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET name = $n$جزئیات اقامتگاه (Become Stay)$n$,
    description = $d$نوع ملک، فضای مهمان، ظرفیت، عنوان و توضیحات — ویزارد /host/become/stay$d$,
    spec = $s${
      "sections":[
        {"id":"place","title":"ملک و فضا","columns":2,"fields":[
          {"id":"propertyType","type":"select","label":"نوع ملک","required":true,"options":[
            {"value":"house","label":"خانه"},{"value":"apartment","label":"آپارتمان"},
            {"value":"barn","label":"انبار/بارن"},{"value":"guesthouse","label":"مهمان‌خانه"},
            {"value":"boat","label":"قایق"},{"value":"cabin","label":"کابین"},
            {"value":"camper","label":"کمپر"},{"value":"castle","label":"قلعه"},
            {"value":"cave","label":"غار"},{"value":"container","label":"کانتینر"},
            {"value":"cycladic","label":"خانه سنتی"},{"value":"dammusi","label":"داموسی"},
            {"value":"dome","label":"گنبدی"},{"value":"earthhouse","label":"خانه خاکی"},
            {"value":"farm","label":"مزرعه"},{"value":"hotel","label":"هتل"},
            {"value":"houseboat","label":"خانه قایق"},{"value":"kezhan","label":"کژان"},
            {"value":"minsu","label":"مینسو"},{"value":"riad","label":"ریاد"},
            {"value":"ryokan","label":"ریوکان"},{"value":"shepherd","label":"کلبه چوپان"},
            {"value":"tent","label":"چادر"},{"value":"tiny","label":"خانه کوچک"},
            {"value":"tower","label":"برج"},{"value":"treehouse","label":"خانه درختی"},
            {"value":"trullo","label":"ترولو"},{"value":"windmill","label":"آسیاب بادی"},
            {"value":"yurt","label":"یورت"}
          ]},
          {"id":"spaceType","type":"select","label":"فضای مهمان","required":true,"options":[
            {"value":"entire","label":"کل مکان"},{"value":"room","label":"یک اتاق"},{"value":"shared","label":"اتاق مشترک"}
          ]}
        ]},
        {"id":"capacity","title":"ظرفیت","columns":2,"fields":[
          {"id":"guests","type":"number","label":"مهمان","required":true,"min":1},
          {"id":"bedrooms","type":"number","label":"اتاق خواب","min":0},
          {"id":"beds","type":"number","label":"تخت","min":1},
          {"id":"bathrooms","type":"number","label":"سرویس بهداشتی","min":1}
        ]},
        {"id":"content","title":"عنوان و توضیح","columns":1,"fields":[
          {"id":"title","type":"text","label":"عنوان","required":true,"minLength":3},
          {"id":"description","type":"textarea","label":"توضیحات","required":true,"minLength":10,"rows":4},
          {"id":"highlights","type":"textarea","label":"هایلایت‌ها (JSON)","dir":"ltr","rows":2}
        ]}
      ],
      "decisions":["CONTINUE","SAVE_DRAFT","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/stay"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.details.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$آدرس و مختصات — گام pin / precise-location در /host/become/stay$d$,
    spec = $s${
      "sections":[{"id":"location","title":"مکان","columns":2,"fields":[
        {"id":"country","type":"text","label":"کشور","required":true},
        {"id":"city","type":"text","label":"شهر","required":true},
        {"id":"street","type":"text","label":"خیابان / پلاک","required":true,"width":"full"},
        {"id":"addressLine2","type":"text","label":"جزئیات بیشتر","width":"full"},
        {"id":"postalCode","type":"text","label":"کد پستی","dir":"ltr"},
        {"id":"showExactLocation","type":"checkbox","label":"نمایش موقعیت دقیق روی نقشه"}
      ]}],
      "decisions":["CONTINUE","SAVE_DRAFT","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/stay"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.location.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$امکانات اقامتگاه — گام amenities در /host/become/stay$d$,
    spec = $s${
      "sections":[{"id":"amenities","title":"امکانات","columns":1,"fields":[
        {"id":"amenities","type":"textarea","label":"لیست امکانات (JSON آرایه کلید)","required":false,"dir":"ltr","rows":3,
          "help":"wifi, tv, kitchen, washer, parking, ac, workspace, pool, bathtub, grill, firepit, gym, beach, smoke_alarm, first_aid, fire_extinguisher, carbon_monoxide"}
      ]}],
      "decisions":["CONTINUE","SAVE_DRAFT","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/stay"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.amenities.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$عکس‌ها — اقامتگاه حداقل ۵؛ تجربه/سرویس حداقل ۱. آپلود signed media$d$,
    spec = $s${
      "sections":[{"id":"photos","title":"تصاویر","columns":1,"fields":[
        {"id":"photosCount","type":"number","label":"تعداد عکس آپلودشده","required":true,"min":1},
        {"id":"photos","type":"textarea","label":"URL عکس‌ها (JSON)","dir":"ltr","rows":3},
        {"id":"coverPhotoIndex","type":"number","label":"شماره عکس کاور","min":0}
      ]}],
      "decisions":["CONTINUE","SAVE_DRAFT","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.photos.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$قیمت پایه، رزرو آنی، تخفیف‌ها — گام‌های pricing/discounts/booking-settings$d$,
    spec = $s${
      "sections":[
        {"id":"booking","title":"تنظیمات رزرو","columns":1,"fields":[
          {"id":"bookingMode","type":"select","label":"نحوه رزرو","required":true,"options":[
            {"value":"instant","label":"رزرو آنی"},{"value":"request","label":"درخواست تأیید"}
          ]}
        ]},
        {"id":"pricing","title":"قیمت‌گذاری","columns":2,"fields":[
          {"id":"pricePerNight","type":"number","label":"قیمت پایه (تومان)","required":true,"min":1},
          {"id":"maxGuests","type":"number","label":"حداکثر مهمان","min":1},
          {"id":"discountNewListing","type":"checkbox","label":"تخفیف آگهی جدید"},
          {"id":"discountLastMinute","type":"checkbox","label":"تخفیف لحظه آخر"},
          {"id":"discountWeekly","type":"checkbox","label":"تخفیف هفتگی"}
        ]}
      ],
      "decisions":["PUBLISH","SAVE_DRAFT","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/stay"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.pricing.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$دسته تجربه — UI: /host/become/experience (category)$d$,
    spec = $s${
      "sections":[{"id":"category","title":"دسته تجربه","columns":1,"fields":[
        {"id":"category","type":"select","label":"نوع تجربه","required":true,"options":[
          {"value":"art","label":"هنر و طراحی"},{"value":"food","label":"غذا و نوشیدنی"},
          {"value":"history","label":"تاریخ و فرهنگ"},{"value":"nature","label":"طبیعت و فضای باز"},
          {"value":"entertainment","label":"سرگرمی"},{"value":"sports","label":"ورزش"},
          {"value":"wellness","label":"سلامت و تندرستی"},{"value":"sightseeing","label":"گشت‌وگذار"}
        ]}
      ]}],
      "decisions":["CONTINUE","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/experience"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.experience.category.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET name = $n$زیر‌دسته / فعالیت تجربه$n$,
    description = $d$subcategory پس از category — /host/become/experience$d$,
    spec = $s${
      "sections":[{"id":"activity","title":"فعالیت دقیق","columns":1,"fields":[
        {"id":"subcategory","type":"text","label":"زیر‌دسته / فعالیت","required":true,"minLength":2},
        {"id":"activityPreset","type":"text","label":"کلید فعالیت (legacy)","required":false},
        {"id":"activityCustom","type":"textarea","label":"توضیح سفارشی","rows":2}
      ]}],
      "decisions":["CONTINUE","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/experience"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.experience.activity.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$درباره میزبان، برنامه زمانی، موارد شامل، قوانین — تجربه$d$,
    spec = $s${
      "sections":[
        {"id":"about","title":"درباره شما","columns":1,"fields":[
          {"id":"aboutHost","type":"textarea","label":"معرفی میزبان","rows":3}
        ]},
        {"id":"itinerary","title":"برنامه","columns":1,"fields":[
          {"id":"itinerary","type":"textarea","label":"مراحل برنامه (JSON)","dir":"ltr","rows":4}
        ]},
        {"id":"included","title":"شامل چیست","columns":1,"fields":[
          {"id":"whatsIncluded","type":"textarea","label":"موارد شامل (JSON)","dir":"ltr","rows":2}
        ]},
        {"id":"notes","title":"جزئیات بیشتر","columns":1,"fields":[
          {"id":"extraNotes","type":"textarea","label":"توضیحات اضافه","rows":3},
          {"id":"legalAgreed","type":"checkbox","label":"پذیرش شرایط قانونی","required":true}
        ]}
      ],
      "decisions":["CONTINUE","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/experience"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.experience.notes.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$دسته سرویس — UI: /host/become/service$d$,
    spec = $s${
      "sections":[{"id":"category","title":"دسته سرویس","columns":1,"fields":[
        {"id":"category","type":"select","label":"نوع سرویس","required":true,"options":[
          {"value":"catering","label":"پذیرایی"},{"value":"chef","label":"سرآشپز"},
          {"value":"hair","label":"آرایش مو"},{"value":"makeup","label":"آرایش صورت"},
          {"value":"massage","label":"ماساژ"},{"value":"training","label":"مربی شخصی"},
          {"value":"photography","label":"عکاسی"},{"value":"meals","label":"غذای آماده"},
          {"value":"spa","label":"خدمات اسپا"}
        ]}
      ]}],
      "decisions":["CONTINUE","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/service"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.service.category.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET name = $n$جزئیات و پکیج‌های سرویس$n$,
    description = $d$سابقه کار، مدارک، پکیج‌ها (offerings) — /host/become/service$d$,
    spec = $s${
      "sections":[
        {"id":"about","title":"درباره ارائه‌دهنده","columns":2,"fields":[
          {"id":"years","type":"number","label":"سال تجربه","min":0},
          {"id":"experience","type":"textarea","label":"سابقه","rows":2,"width":"full"},
          {"id":"degree","type":"text","label":"مدرک / صلاحیت","width":"full"}
        ]},
        {"id":"activity","title":"پکیج‌ها","columns":1,"fields":[
          {"id":"offerings","type":"textarea","label":"لیست پکیج‌ها (JSON)","dir":"ltr","rows":4,"required":true},
          {"id":"activityPreset","type":"text","label":"کلید نوع (legacy)"},
          {"id":"activityCustom","type":"textarea","label":"سرویس سفارشی","rows":2}
        ]}
      ],
      "decisions":["CONTINUE","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/service"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.service.activity.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET description = $d$ساعات کاری، محدوده سرویس، عنوان نهایی، پذیرش قوانین$d$,
    spec = $s${
      "sections":[
        {"id":"location_mode","title":"محل ارائه","columns":1,"fields":[
          {"id":"locationMode","type":"textarea","label":"travel و/یا meet (JSON)","dir":"ltr","rows":1},
          {"id":"hours","type":"textarea","label":"ساعات کاری (JSON)","dir":"ltr","rows":2}
        ]},
        {"id":"notes","title":"نهایی‌سازی","columns":1,"fields":[
          {"id":"serviceTitle","type":"text","label":"عنوان سرویس","required":true,"minLength":3},
          {"id":"extraNotes","type":"textarea","label":"توضیحات اضافه","rows":3},
          {"id":"legalAgreed","type":"checkbox","label":"پذیرش شرایط","required":true},
          {"id":"transporting","type":"select","label":"حمل‌ونقل تجهیزات","options":[
            {"value":"yes","label":"بله"},{"value":"no","label":"خیر"}
          ]}
        ]}
      ],
      "decisions":["CONTINUE","BACK"],
      "settings":{"dir":"rtl","mfPage":"/stays/host/become/service"}
    }$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.listing.service.notes.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── 4) New granular forms (Studio visibility for UI screens) ─
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-become-host-ui', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.host.become.chooser.form.v1',
   $n$انتخابگر Become a Host$n$,
   $d$سه کارت اقامتگاه / تجربه / سرویس$d$,
   $s${"sections":[{"id":"chooser","title":"شروع میزبانی","columns":1,"fields":[
     {"id":"branch","type":"select","label":"شاخه","required":true,"options":[
       {"value":"stay","label":"اقامتگاه"},{"value":"experience","label":"تجربه"},{"value":"service","label":"سرویس"}
     ]}
   ]}],"decisions":["CONTINUE"],"settings":{"dir":"rtl","mfPage":"/stays/host/become"}}$s$),
  ('stays.listing.stay.safety.form.v1',
   $n$ایمنی اقامتگاه$n$,
   $d$گام safety قبل از انتشار$d$,
   $s${"sections":[{"id":"safety","title":"ایمنی","columns":1,"fields":[
     {"id":"safetyDevices","type":"textarea","label":"تجهیزات ایمنی (JSON)","dir":"ltr","rows":2},
     {"id":"safetyNotes","type":"textarea","label":"توضیح ایمنی","rows":2}
   ]}],"decisions":["PUBLISH","BACK"],"settings":{"dir":"rtl","mfPage":"/stays/host/become/stay"}}$s$),
  ('stays.listing.experience.pricing.form.v1',
   $n$قیمت‌گذاری تجربه$n$,
   $d$نفرات، قیمت به ازای مهمان، گروه خصوصی، تخفیف$d$,
   $s${"sections":[{"id":"pricing","title":"قیمت تجربه","columns":2,"fields":[
     {"id":"maxGuests","type":"number","label":"حداکثر مهمان","required":true,"min":1},
     {"id":"pricePerGuest","type":"number","label":"قیمت هر نفر (تومان)","required":true,"min":1},
     {"id":"privateGroupMin","type":"number","label":"حداقل گروه خصوصی","min":1},
     {"id":"discounts","type":"textarea","label":"تخفیف‌ها (JSON)","dir":"ltr","rows":2}
   ]}],"decisions":["PUBLISH","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl","mfPage":"/stays/host/become/experience"}}$s$),
  ('stays.listing.service.pricing.form.v1',
   $n$قیمت پکیج‌های سرویس$n$,
   $d$قیمت از offerings مشتق می‌شود؛ تخفیف و ساعات$d$,
   $s${"sections":[{"id":"pricing","title":"قیمت سرویس","columns":1,"fields":[
     {"id":"offerings","type":"textarea","label":"پکیج‌ها با قیمت (JSON)","required":true,"dir":"ltr","rows":4},
     {"id":"discounts","type":"textarea","label":"تخفیف‌ها (JSON)","dir":"ltr","rows":2}
   ]}],"decisions":["PUBLISH","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl","mfPage":"/stays/host/become/service"}}$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = t.k
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ── 5) Rules aligned with UI validation ──────────────────────
INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-become-host-ui', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.listing.stay.min-photos-5.v1',
   $n$اقامتگاه — حداقل ۵ عکس$n$,
   $d$ویزارد Become Stay قبل از ادامه از گام photos$d$,
   $s${"type":"validation","conditions":[{"id":"photos5","expression":"photosCount >= 5","errorMessage":"حداقل ۵ عکس برای اقامتگاه لازم است"}]}
$s$),
  ('stays.rule.listing.stay.title.v1',
   $n$عنوان اقامتگاه$n$,
   $d$title حداقل ۳ کاراکتر$d$,
   $s${"type":"validation","conditions":[{"id":"title","expression":"length(title) >= 3","errorMessage":"عنوان باید حداقل ۳ کاراکتر باشد"}]}
$s$),
  ('stays.rule.listing.stay.description.v1',
   $n$توضیحات اقامتگاه$n$,
   $d$description حداقل ۱۰ کاراکتر$d$,
   $s${"type":"validation","conditions":[{"id":"desc","expression":"length(description) >= 10","errorMessage":"توضیحات باید حداقل ۱۰ کاراکتر باشد"}]}
$s$),
  ('stays.rule.listing.experience.subcategory.v1',
   $n$زیر‌دسته تجربه الزامی$n$,
   $d$پس از category باید subcategory انتخاب شود$d$,
   $s${"type":"validation","conditions":[{"id":"sub","expression":"subcategory != '' || activityPreset != '' || length(activityCustom) >= 3","errorMessage":"فعالیت تجربه را انتخاب کنید"}]}
$s$),
  ('stays.rule.listing.experience.legal.v1',
   $n$پذیرش قوانین تجربه$n$,
   $d$قبل از انتشار legalAgreed$d$,
   $s${"type":"validation","conditions":[{"id":"legal","expression":"legalAgreed == true","errorMessage":"پذیرش شرایط الزامی است"}]}
$s$),
  ('stays.rule.listing.service.offerings.v1',
   $n$حداقل یک پکیج سرویس$n$,
   $d$offerings.length >= 1$d$,
   $s${"type":"validation","conditions":[{"id":"pkgs","expression":"offeringsCount >= 1","errorMessage":"حداقل یک پکیج سرویس لازم است"}]}
$s$),
  ('stays.rule.listing.service.legal.v1',
   $n$پذیرش قوانین سرویس$n$,
   $d$قبل از انتشار legalAgreed$d$,
   $s${"type":"validation","conditions":[{"id":"legal","expression":"legalAgreed == true","errorMessage":"پذیرش شرایط الزامی است"}]}
$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Attach new stay photo rule to become + publish home flows
UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,ruleSpecKeys}',
  COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
  '["stays.rule.listing.stay.min-photos-5.v1","stays.rule.listing.stay.title.v1","stays.rule.listing.stay.description.v1","stays.rule.listing.experience.subcategory.v1","stays.rule.listing.experience.legal.v1","stays.rule.listing.service.offerings.v1","stays.rule.listing.service.legal.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.host.become.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,ruleSpecKeys}',
  COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
  '["stays.rule.listing.stay.min-photos-5.v1","stays.rule.listing.stay.title.v1","stays.rule.listing.stay.description.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,ruleSpecKeys}',
  COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
  '["stays.rule.listing.experience.subcategory.v1","stays.rule.listing.experience.legal.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.experience.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,ruleSpecKeys}',
  COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
  '["stays.rule.listing.service.offerings.v1","stays.rule.listing.service.legal.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.service.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
