-- Seed: Stays assessment workflows (flow_orchestrator) — Airbnb-like multi-role catalog
-- دامنه + فرم‌ها + فلوهای تک‌نقشی و چندنقشی
-- نمایش: http://localhost:3020/workflow/workflow/specs/flows (domain: stays)
-- اجرا: npm run sandbox:seed  یا  psql -d flow_orchestrator -f databases/sandbox-fresh/03-flow-stays-workflow.sql

BEGIN;

-- ── 1) Domain ───────────────────────────────────────────────
INSERT INTO domains (id, name, description, basename, config, is_active, workspace_id, created_at, updated_at)
SELECT
  'stays',
  'Stays — اجاره اقامتگاه',
  'فلوهای assessment مشابه Airbnb — تک‌نقشی (جستجو، ثبت ملک، پروفایل) و چندنقشی (رزرو، کنسلی، پیام، نظر)',
  'stays',
$stays_domain_cfg${
  "assessmentNote": "تعریف فلو در orchestrator — اجرای runtime در stays-service assessment",
  "primaryFlows": {
    "singleRole": [
      "stays.host.become.v1",
      "stays.listing.publish.v1",
      "stays.listing.experience.publish.v1",
      "stays.listing.service.publish.v1",
      "stays.guest.discovery.v1",
      "stays.profile.security.v1"
    ],
    "multiRole": [
      "stays.booking.lifecycle.v1",
      "stays.booking.experience.lifecycle.v1",
      "stays.booking.service.lifecycle.v1",
      "stays.booking.cancellation.v1",
      "stays.messaging.inquiry.v1",
      "stays.review.lifecycle.v1"
    ],
    "hostTools": []
  },
  "hostBecomeFlow": {
    "master": "stays.host.become.v1",
    "branches": {
      "home": "stays.listing.publish.v1",
      "experience": "stays.listing.experience.publish.v1",
      "service": "stays.listing.service.publish.v1"
    },
    "mfEntry": "/stays/host/new-listing"
  },
  "flowCatalogDiagram": {
    "title": "نمودار فلوهای اصلی Stays",
    "hostBecome": {
      "masterFlowKey": "stays.host.become.v1",
      "masterLabel": "Become a Host — فلو واحد میزبان",
      "entryPath": "/stays/host/new-listing",
      "routerLabel": "شاخه‌بندی (Home / Experience / Service)",
      "branches": [
        {
          "key": "home",
          "label": "اقامتگاه",
          "childFlowKey": "stays.listing.publish.v1",
          "steps": ["details", "location", "amenities", "photos", "pricing"]
        },
        {
          "key": "experience",
          "label": "تجربه",
          "childFlowKey": "stays.listing.experience.publish.v1",
          "steps": ["category", "activity", "location", "notes", "photos", "pricing"]
        },
        {
          "key": "service",
          "label": "سرویس",
          "childFlowKey": "stays.listing.service.publish.v1",
          "steps": ["category", "activity", "location", "notes", "photos", "pricing"]
        }
      ]
    },
    "bookingByOffering": [
      { "offering": "home", "label": "رزرو اقامتگاه", "flowKey": "stays.booking.lifecycle.v1" },
      { "offering": "experience", "label": "رزرو تجربه", "flowKey": "stays.booking.experience.lifecycle.v1" },
      { "offering": "service", "label": "درخواست سرویس", "flowKey": "stays.booking.service.lifecycle.v1" }
    ],
    "supportFlows": [
      { "flowKey": "stays.guest.discovery.v1", "label": "جستجو و مشاهده (مهمان)" },
      { "flowKey": "stays.booking.cancellation.v1", "label": "کنسلی" },
      { "flowKey": "stays.messaging.inquiry.v1", "label": "پیام پیش از رزرو" },
      { "flowKey": "stays.review.lifecycle.v1", "label": "نظر و پاسخ میزبان" }
    ]
  },
  "offeringFlows": {
    "home": "stays.booking.lifecycle.v1",
    "experience": "stays.booking.experience.lifecycle.v1",
    "service": "stays.booking.service.lifecycle.v1"
  },
  "hostDashboards": {
    "home": "/stays/host/reservations",
    "experience": "/stays/host/reservations",
    "service": "/stays/host/reservations?tab=service"
  },
  "bookingStateMachine": {
    "states": ["pending", "confirmed", "paid", "in_stay", "completed", "cancelled", "rejected", "refunded"],
    "note": "رزرو فقط دو حالت دارد/ندارد نیست — هر گذار در فلو booking.lifecycle ثبت می‌شود"
  },
  "checkpoints": {
    "raceCondition": "قبل از تأیید/قطعی، موجودی confirmed(+pending اگر قفل فعال) چک شود",
    "dateLock": "در pending فقط soft-lock کوتاه؛ قفل موجودی کامل فقط با lock_pending_bookings یا پس از confirmed",
    "dateUnlock": "در reject/cancel/refund آزاد می‌شوند تا همان مهمان یا دیگری بتواند بگیرد",
    "nightRule": "شب‌های اشغالی [checkIn, checkOut) — روز خروج آزاد و قابل check-in بعدی است",
    "dashboards": {
      "guest": "Trips — سفرهای پیش‌رو (جدول bookings)",
      "host": "Host reservations — رزروهای دریافتی (همان جدول)"
    }
  },
  "roles": [
    { "key": "GUEST", "nameFa": "مهمان" },
    { "key": "HOST", "nameFa": "میزبان" },
    { "key": "SYSTEM", "nameFa": "سیستم" }
  ]
}$stays_domain_cfg$::jsonb,
  true,
  w.id,
  NOW(),
  NOW()
FROM workspaces w
WHERE w.key = 'ministry-of-education'
LIMIT 1
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  basename = EXCLUDED.basename,
  config = EXCLUDED.config,
  is_active = true,
  workspace_id = EXCLUDED.workspace_id,
  updated_at = NOW();

-- ── 2) Form specs (حذف نسخه‌های قدیمی دامنه stays و درج یکپارچه) ──
DELETE FROM form_specs WHERE domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.listing.basics.form.v1', $n$اطلاعات پایه اقامتگاه$n$, $d$گام ۱ ثبت ملک — نوع، عنوان، شهر، توضیحات. قابلیت ذخیره پیش‌نویس$d$,
   $s${"sections":[{"id":"basics","title":"مشخصات","columns":2,"fields":[{"id":"propertyType","type":"select","label":"نوع اقامتگاه","required":true,"options":[{"value":"apartment","label":"آپارتمان"},{"value":"house","label":"خانه"},{"value":"room","label":"اتاق"}]},{"id":"title","type":"text","label":"عنوان","required":true},{"id":"city","type":"text","label":"شهر","required":true},{"id":"description","type":"textarea","label":"توضیحات","required":true,"rows":4,"width":"full"}]}],"decisions":["CONTINUE","SAVE_DRAFT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.photos.form.v1', $n$آپلود عکس‌ها$n$, $d$گام ۲ — پردازش سمت کلاینت (resize) قبل از آپلود$d$,
   $s${"sections":[{"id":"photos","title":"تصاویر","columns":1,"fields":[{"id":"photosUploaded","type":"checkbox","label":"حداقل ۳ عکس آپلود شد","required":true},{"id":"coverPhotoIndex","type":"number","label":"شماره عکس کاور","required":true,"min":0}]}],"decisions":["CONTINUE","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.pricing.form.v1', $n$ظرفیت و قیمت$n$, $d$گام ۳ — maxGuests و pricePerNight$d$,
   $s${"sections":[{"id":"pricing","title":"قیمت‌گذاری","columns":2,"fields":[{"id":"maxGuests","type":"number","label":"حداکثر مهمان","required":true,"min":1},{"id":"pricePerNight","type":"number","label":"قیمت هر شب","required":true,"min":1},{"id":"instantBook","type":"checkbox","label":"رزرو فوری (بدون تأیید میزبان)","required":false}]}],"decisions":["CONTINUE","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.calendar.form.v1', $n$تقویم دسترس‌پذیری$n$, $d$گام ۴ — روزهای در دسترس و سیاست کنسلی$d$,
   $s${"sections":[{"id":"calendar","title":"تقویم","columns":2,"fields":[{"id":"availableFrom","type":"date","label":"از تاریخ","required":true},{"id":"blockedDates","type":"textarea","label":"روزهای مسدود (JSON)","required":false,"dir":"ltr"},{"id":"cancellationPolicy","type":"select","label":"سیاست کنسلی","required":true,"options":[{"value":"flexible","label":"منعطف"},{"value":"moderate","label":"متوسط"},{"value":"strict","label":"سخت‌گیرانه"}]}]}],"decisions":["PUBLISH","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.search.criteria.form.v1', $n$جستجوی اقامتگاه$n$, $d$مهمان — مقصد، تاریخ، تعداد نفرات$d$,
   $s${"sections":[{"id":"search","title":"معیارها","columns":2,"fields":[{"id":"city","type":"text","label":"مقصد / شهر","required":false},{"id":"checkIn","type":"date","label":"ورود","required":false},{"id":"checkOut","type":"date","label":"خروج","required":false},{"id":"guests","type":"number","label":"تعداد مهمان","required":false,"min":1}]}],"decisions":["SEARCH"],"settings":{"dir":"rtl"}}$s$),
  ('stays.profile.security.form.v1', $n$پروفایل و امنیت$n$, $d$هر دو نقش — تأیید ایمیل/موبایل و ویرایش مشخصات$d$,
   $s${"sections":[{"id":"profile","title":"حساب کاربری","columns":1,"fields":[{"id":"emailVerified","type":"checkbox","label":"ایمیل تأیید شده","readOnly":true},{"id":"phoneVerified","type":"checkbox","label":"موبایل تأیید شده","readOnly":true},{"id":"fullName","type":"text","label":"نام نمایشی","required":true},{"id":"activityLog","type":"textarea","label":"خلاصه فعالیت‌های اخیر","readOnly":true,"rows":3}]}],"decisions":["SAVE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.booking.request.form.v1', $n$درخواست رزرو$n$, $d$مهمان ورود/خروج را انتخاب می‌کند؛ شب‌ها [ورود، خروج) و روز خروج آزاد می‌ماند$d$,
   $s${"sections":[{"id":"booking","title":"رزرو","columns":2,"fields":[{"id":"listingId","type":"text","label":"اقامتگاه","readOnly":true,"dir":"ltr"},{"id":"checkIn","type":"date","label":"ورود","required":true,"help":"اولین شب اقامت"},{"id":"checkOut","type":"date","label":"خروج","required":true,"help":"روز خروج اشغال نیست"},{"id":"guests","type":"number","label":"مهمان","required":true,"min":1},{"id":"messageToHost","type":"textarea","label":"پیام برای میزبان","rows":2}]}],"decisions":["REQUEST"],"settings":{"dir":"rtl"},"calendarRules":{"occupiedNights":"[checkIn, checkOut)","sameDayCheckoutForbidden":true}}$s$),
  ('stays.host.confirm.form.v1', $n$تصمیم میزبان روی رزرو$n$, $d$میزبان پروفایل مهمان را می‌بیند — تأیید یا رد$d$,
   $s${"sections":[{"id":"decision","title":"بررسی","columns":1,"fields":[{"id":"guestProfileSummary","type":"textarea","label":"خلاصه پروفایل مهمان","readOnly":true,"rows":2},{"id":"hostNote","type":"textarea","label":"یادداشت میزبان","rows":2}]}],"decisions":["APPROVE","REJECT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.cancellation.request.form.v1', $n$درخواست کنسلی$n$, $d$مهمان یا میزبان درخواست لغو می‌دهد$d$,
   $s${"sections":[{"id":"cancel","title":"کنسلی","columns":1,"fields":[{"id":"initiatorRole","type":"select","label":"درخواست‌دهنده","required":true,"options":[{"value":"guest","label":"مهمان"},{"value":"host","label":"میزبان"}]},{"id":"reason","type":"textarea","label":"دلیل","required":true,"rows":3}]}],"decisions":["SUBMIT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.cancellation.ack.form.v1', $n$تأیید طرف مقابل (کنسلی)$n$, $d$اگر میزبان کنسلی را شروع کرده — مهمان اخطار و تأیید می‌دهد$d$,
   $s${"sections":[{"id":"ack","title":"تأیید","columns":1,"fields":[{"id":"refundPreview","type":"text","label":"مبلغ بازگشتی (محاسبه سیستم)","readOnly":true},{"id":"acknowledge","type":"checkbox","label":"شرایط کنسلی را می‌پذیرم","required":true}]}],"decisions":["CONFIRM","DISPUTE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.messaging.inquiry.form.v1', $n$پیام پیش از رزرو$n$, $d$مهمان سوال می‌پرسد — سیستم شماره/آدرس را فیلتر می‌کند$d$,
   $s${"sections":[{"id":"msg","title":"پیام","columns":1,"fields":[{"id":"body","type":"textarea","label":"متن پیام","required":true,"rows":4,"help":"تا قبل از رزرو، تماس مستقیم ممنوع است"}]}],"decisions":["SEND"],"settings":{"dir":"rtl"}}$s$),
  ('stays.messaging.reply.form.v1', $n$پاسخ میزبان$n$, $d$پاسخ به سوال مهمان$d$,
   $s${"sections":[{"id":"reply","title":"پاسخ","columns":1,"fields":[{"id":"body","type":"textarea","label":"متن پاسخ","required":true,"rows":4}]}],"decisions":["REPLY"],"settings":{"dir":"rtl"}}$s$),
  ('stays.guest.review.form.v1', $n$امتیاز مهمان$n$, $d$فقط پس از completed — امتیاز اقامتگاه و میزبان$d$,
   $s${"sections":[{"id":"review","title":"نظر","columns":1,"fields":[{"id":"ratingListing","type":"select","label":"امتیاز اقامتگاه","required":true,"options":[{"value":"5","label":"۵"},{"value":"4","label":"۴"},{"value":"3","label":"۳"},{"value":"2","label":"۲"},{"value":"1","label":"۱"}]},{"id":"ratingHost","type":"select","label":"امتیاز میزبان","required":true,"options":[{"value":"5","label":"۵"},{"value":"4","label":"۴"},{"value":"3","label":"۳"},{"value":"2","label":"۲"},{"value":"1","label":"۱"}]},{"id":"comment","type":"textarea","label":"متن نظر","required":true,"minLength":10,"rows":4}]}],"decisions":["SUBMIT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.review.reply.form.v1', $n$پاسخ عمومی میزبان به نظر$n$, $d$پاسخ برای نمایش عموم$d$,
   $s${"sections":[{"id":"reply","title":"پاسخ میزبان","columns":1,"fields":[{"id":"publicReply","type":"textarea","label":"پاسخ عمومی","required":true,"rows":3}]}],"decisions":["PUBLISH_REPLY"],"settings":{"dir":"rtl"}}$s$),
  ('stays.booking.experience.form.v1', $n$رزرو تجربه (سانس + نفرات)$n$, $d$مهمان سانس و تعداد نفرات را انتخاب می‌کند — تأیید خودکار$d$,
   $s${"sections":[{"id":"experience","title":"رزرو تجربه","columns":2,"fields":[{"id":"sessionId","type":"select","label":"سانس","required":true,"dir":"ltr"},{"id":"guests","type":"number","label":"تعداد نفرات","required":true,"min":1},{"id":"spotsLeft","type":"number","label":"ظرفیت باقی‌مانده","readOnly":true}]}],"decisions":["RESERVE","CANCEL"],"settings":{"dir":"rtl"}}$s$),
  ('stays.booking.service.form.v1', $n$درخواست سرویس (آدرس + نوع + زمان)$n$, $d$مهمان نوع سرویس، آدرس محل و زمان پیشنهادی را وارد می‌کند$d$,
   $s${"sections":[{"id":"service","title":"درخواست سرویس","columns":1,"fields":[{"id":"serviceType","type":"select","label":"نوع سرویس","required":true},{"id":"serviceAddress","type":"text","label":"آدرس محل سرویس","required":true,"width":"full"},{"id":"sessionId","type":"select","label":"زمان پیشنهادی","required":true,"dir":"ltr"}]}],"decisions":["REQUEST","CANCEL"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.sessions.form.v1', $n$مدیریت سانس تجربه (Session Manager)$n$, $d$میزبان سانس‌های آینده را می‌بیند و سانس جدید اضافه می‌کند$d$,
   $s${"sections":[{"id":"sessions","title":"سانس‌ها","columns":2,"fields":[{"id":"listingId","type":"select","label":"تجربه","required":true},{"id":"label","type":"text","label":"عنوان سانس","required":true},{"id":"startsAt","type":"datetime","label":"شروع","required":true,"dir":"ltr"},{"id":"capacity","type":"number","label":"حداکثر ظرفیت","required":true,"min":1}]}],"decisions":["ADD","REFRESH"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.service.queue.form.v1', $n$صف درخواست سرویس (Requests Queue)$n$, $d$میزبان درخواست‌های pending را با آدرس و زمان بررسی و تأیید/رد می‌کند$d$,
   $s${"sections":[{"id":"queue","title":"درخواست سرویس","columns":1,"fields":[{"id":"guestName","type":"text","label":"مهمان","readOnly":true},{"id":"serviceAddress","type":"text","label":"آدرس سرویس","readOnly":true},{"id":"serviceType","type":"text","label":"نوع سرویس","readOnly":true},{"id":"sessionLabel","type":"text","label":"زمان","readOnly":true},{"id":"hostNote","type":"textarea","label":"یادداشت میزبان","rows":2}]}],"decisions":["APPROVE","REJECT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.offering.form.v1', $n$نوع پیشنهاد (Home / Experience / Service)$n$, $d$گام ۱ wizard میزبان$d$,
   $s${"sections":[{"id":"offering","title":"چه چیزی ارائه می‌دهید؟","columns":1,"fields":[{"id":"offeringType","type":"select","label":"نوع","required":true,"options":[{"value":"home","label":"اقامتگاه"},{"value":"experience","label":"تجربه"},{"value":"service","label":"سرویس"}]}]}],"decisions":["CONTINUE","SAVE_DRAFT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.experience.category.form.v1', $n$نوع تجربه$n$, $d$آشپزی، سفالگری، سخنرانی، … — با آیکون Material$d$,
   $s${"sections":[{"id":"category","title":"دسته تجربه","columns":1,"fields":[{"id":"category","type":"select","label":"نوع تجربه","required":true}]}],"decisions":["CONTINUE","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.experience.activity.form.v1', $n$فعالیت دقیق تجربه$n$, $d$انتخاب از لیست یا «چیز دیگر» + متن آزاد$d$,
   $s${"sections":[{"id":"activity","title":"چه کاری انجام می‌شود؟","columns":1,"fields":[{"id":"activityPreset","type":"select","label":"فعالیت","required":false},{"id":"activityCustom","type":"textarea","label":"توضیح فعالیت (اگر در لیست نیست)","rows":3}]}],"decisions":["CONTINUE","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.experience.notes.form.v1', $n$توضیحات اضافه تجربه$n$, $d$اختیاری — تجهیزات، زبان، نکات$d$,
   $s${"sections":[{"id":"notes","title":"جزئیات بیشتر","columns":1,"fields":[{"id":"extraNotes","type":"textarea","label":"توضیحات اضافه","required":false,"rows":4}]}],"decisions":["CONTINUE","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.service.category.form.v1', $n$نوع سرویس$n$, $d$آرایش، عکاسی، نظافت، … — با آیکون Material$d$,
   $s${"sections":[{"id":"category","title":"دسته سرویس","columns":1,"fields":[{"id":"category","type":"select","label":"نوع سرویس","required":true}]}],"decisions":["CONTINUE","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.service.activity.form.v1', $n$نوع دقیق سرویس$n$, $d$انتخاب پکیج یا توضیح سفارشی$d$,
   $s${"sections":[{"id":"activity","title":"چه سرویسی ارائه می‌دهید؟","columns":1,"fields":[{"id":"activityPreset","type":"select","label":"نوع","required":false},{"id":"activityCustom","type":"textarea","label":"سرویس سفارشی","rows":3}]}],"decisions":["CONTINUE","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.service.notes.form.v1', $n$توضیحات اضافه سرویس$n$, $d$اختیاری — ابزار، زمان، شرایط$d$,
   $s${"sections":[{"id":"notes","title":"جزئیات بیشتر","columns":1,"fields":[{"id":"extraNotes","type":"textarea","label":"توضیحات اضافه","required":false,"rows":4}]}],"decisions":["CONTINUE","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.details.form.v1', $n$جزئیات اقامتگاه$n$, $d$نوع ملک، حریم خصوصی، عنوان و توضیحات$d$,
   $s${"sections":[{"id":"details","title":"مشخصات","columns":2,"fields":[{"id":"propertyType","type":"select","label":"نوع ملک","required":true},{"id":"roomType","type":"select","label":"فضای مهمان","required":true},{"id":"title","type":"text","label":"عنوان","required":true,"width":"full"},{"id":"description","type":"textarea","label":"توضیحات","required":true,"rows":4,"width":"full"}]}],"decisions":["CONTINUE","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.location.form.v1', $n$موقعیت و آدرس$n$, $d$شهر، کشور، آدرس و مختصات نقشه$d$,
   $s${"sections":[{"id":"location","title":"مکان","columns":2,"fields":[{"id":"city","type":"text","label":"شهر","required":true},{"id":"country","type":"text","label":"کشور","required":true},{"id":"address","type":"text","label":"آدرس","required":true,"width":"full"},{"id":"latitude","type":"number","label":"عرض جغرافیایی","dir":"ltr"},{"id":"longitude","type":"number","label":"طول جغرافیایی","dir":"ltr"}]}],"decisions":["CONTINUE","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.amenities.form.v1', $n$امکانات اقامتگاه$n$, $d$انتخاب amenity — وای‌فای، آشپزخانه، …$d$,
   $s${"sections":[{"id":"amenities","title":"امکانات","columns":1,"fields":[{"id":"amenities","type":"textarea","label":"لیست امکانات (JSON)","required":false,"dir":"ltr","rows":3}]}],"decisions":["CONTINUE","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$s$)
) AS t(k, n, d, s);

-- ── 3) Flow specs — حذف نسخه‌های قبلی stays ───────────────────
DELETE FROM flow_specs WHERE domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- 3a) تک‌نقشی: ثبت ملک (میزبان) — جایگزین stays.listing.publish.v1 v1
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.listing.publish.v1', 2, 'PUBLISHED',
  $fn_l$فلو ثبت ملک (میزبان — تک‌نقشی)$fn_l$,
  $fd_l$پنل میزبان → نوع ملک → عکس → ظرفیت/قیمت → تقویم → انتشار یا پیش‌نویس$fd_l$,
  'stays',
  $fs_l${"key":"stays.listing.publish.v1","name":"فلو ثبت ملک","description":"تک‌نقشی میزبان — انتقال دارایی به دیتابیس با ذخیره پیش‌نویس","domain":"stays","version":2,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_published","end_draft"],"meta":{"role":"HOST","mfPages":["/stays/host/new-listing","/stays/host/listings"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"listing_basics"},"listing_basics":{"id":"listing_basics","type":"task.form","name":"نوع و مشخصات پایه","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.listing.basics.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT"]},"branches":[{"decision":"CONTINUE","target":"listing_photos"},{"decision":"SAVE_DRAFT","target":"save_draft"}]},"listing_photos":{"id":"listing_photos","type":"task.form","name":"آپلود عکس","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]},"branches":[{"decision":"CONTINUE","target":"listing_pricing"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"listing_basics"}]},"listing_pricing":{"id":"listing_pricing","type":"task.form","name":"ظرفیت و قیمت","sort_order":3,"wizard_item":true,"config":{"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]},"branches":[{"decision":"CONTINUE","target":"listing_calendar"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"listing_photos"}]},"listing_calendar":{"id":"listing_calendar","type":"task.form","name":"تقویم و سیاست کنسلی","sort_order":4,"wizard_item":true,"config":{"formKey":"stays.listing.calendar.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]},"branches":[{"decision":"PUBLISH","target":"publish_listing"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"listing_pricing"}]},"save_draft":{"id":"save_draft","type":"task.send","name":"ذخیره پیش‌نویس","config":{"endpoint":"/api/v1/stays/listings/draft","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_draft"},"publish_listing":{"id":"publish_listing","type":"task.send","name":"انتشار در کاتالوگ","config":{"endpoint":"/api/v1/stays/listings","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_published"},"end_draft":{"id":"end_draft","type":"task.end","name":"پایان — پیش‌نویس ذخیره شد"},"end_published":{"id":"end_published","type":"task.end","name":"پایان — ملک منتشر شد"}}}$fs_l$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3b) تک‌نقشی: جستجو و مشاهده (مهمان)
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.guest.discovery.v1', 1, 'PUBLISHED',
  $fn_d$فلو جستجو و مشاهده (مهمان — تک‌نقشی)$fn_d$,
  $fd_d$مقصد/تاریخ/نفرات → فیلتر → لیست → جزئیات اقامتگاه$fd_d$,
  'stays',
  $fs_d${"key":"stays.guest.discovery.v1","name":"فلو جستجو","description":"تک‌نقشی مهمان — کشف و انتخاب اقامتگاه","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_detail_viewed"],"meta":{"role":"GUEST","mfPages":["/stays/","/stays/search","/stays/listing/:id"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"search_criteria"},"search_criteria":{"id":"search_criteria","type":"task.form","name":"ورود معیارهای جستجو","sort_order":1,"config":{"formKey":"stays.search.criteria.form.v1","assignedRole":"GUEST","decisions":["SEARCH"]},"branches":[{"decision":"SEARCH","target":"fetch_results"}]},"fetch_results":{"id":"fetch_results","type":"task.send","name":"فیلتر و بارگذاری نتایج","config":{"endpoint":"/api/v1/stays/listings","method":"GET","continueOnError":true},"next":"browse_results"},"browse_results":{"id":"browse_results","type":"task.form","name":"مشاهده لیست نتایج","description":"کاربر از لیست یک مورد را انتخاب می‌کند","sort_order":2,"config":{"formKey":"stays.search.criteria.form.v1","assignedRole":"GUEST","decisions":["SEARCH"]},"branches":[{"decision":"SEARCH","target":"listing_detail"}]},"listing_detail":{"id":"listing_detail","type":"task.send","name":"صفحه جزئیات (PDP)","description":"ورود به /stays/listing/:id","config":{"endpoint":"/api/v1/stays/listings/:id","method":"GET","continueOnError":true},"next":"end_detail_viewed"},"end_detail_viewed":{"id":"end_detail_viewed","type":"task.end","name":"پایان — آماده درخواست رزرو (فلو booking)"}}}$fs_d$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3c) تک‌نقشی: پروفایل و امنیت (هر دو نقش)
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.profile.security.v1', 1, 'PUBLISHED',
  $fn_p$فلو پروفایل و امنیت (هر دو نقش)$fn_p$,
  $fd_p$تأیید ایمیل/موبایل → ویرایش مشخصات → تاریخچه فعالیت$fd_p$,
  'stays',
  $fs_p${"key":"stays.profile.security.v1","name":"فلو پروفایل","description":"تک‌نقشی — مدیریت حساب مهمان و میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved"],"meta":{"roles":["GUEST","HOST"],"mfPages":["/stays/login","/stays/signup"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"verify_identity"},"verify_identity":{"id":"verify_identity","type":"task.send","name":"احراز هویت (تأیید ایمیل/موبایل)","config":{"endpoint":"/api/v1/stays/auth/verify","method":"POST","continueOnError":true},"next":"edit_profile"},"edit_profile":{"id":"edit_profile","type":"task.form","name":"ویرایش مشخصات","config":{"formKey":"stays.profile.security.form.v1","assignedRole":"GUEST","decisions":["SAVE"]},"branches":[{"decision":"SAVE","target":"load_activity"}]},"load_activity":{"id":"load_activity","type":"task.send","name":"بارگذاری تاریخچه فعالیت","config":{"endpoint":"/api/v1/stays/users/me/activity","method":"GET","continueOnError":true},"next":"end_saved"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان — پروفایل به‌روز شد"}}}$fs_p$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3d) چندنقشی: رزرو و تأییدیه — جایگزین booking.lifecycle v1 (بدون نظر/کنسلی — به فلوهای جدا ارجاع)
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.booking.lifecycle.v1', 2, 'PUBLISHED',
  $fn_b$فلو رزرو و تأییدیه (چندنقشی)$fn_b$,
  $fd_b$مهمان درخواست → pending (قفل موجودی اختیاری) → اعلان میزبان → تأیید/رد → race check → پرداخت → in_stay → completed. رد تاریخ را آزاد می‌کند.$fd_b$,
  'stays',
  $fs_b${"key":"stays.booking.lifecycle.v1","name":"فلو رزرو تعاملی","description":"چندنقشی — مهمان، میزبان، سیستم. شب‌ها [checkIn,checkOut). pending فقط با lock_pending_bookings قفل می‌کند.","domain":"stays","version":3,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_completed","end_rejected","end_conflict"],"meta":{"linkedFlows":{"cancellation":"stays.booking.cancellation.v1","review":"stays.review.lifecycle.v1"},"stateMachine":["pending","confirmed","paid","in_stay","completed","rejected"],"guestDashboard":"mf-stays /trips","hostDashboard":"mf-stays /host/reservations","ruleSpecKeys":["stays.rule.booking.night-occupancy.v1","stays.rule.booking.checkout-free.v1","stays.rule.booking.lock-pending.v1","stays.rule.platform.instant-book-global.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"guest_request"},"guest_request":{"id":"guest_request","type":"task.form","name":"درخواست رزرو (مهمان)","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.booking.request.form.v1","assignedRole":"GUEST","decisions":["REQUEST"]},"branches":[{"decision":"REQUEST","target":"set_pending_lock"}]},"set_pending_lock":{"id":"set_pending_lock","type":"task.send","name":"ثبت درخواست — Pending + soft-lock کوتاه","description":"وضعیت pending ذخیره می‌شود. soft-lock کوتاه برای انتخاب تاریخ؛ قفل موجودی کامل فقط اگر تنظیم lock_pending_bookings روشن باشد. روز خروج اشغال نیست.","config":{"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"notify_host"},"notify_host":{"id":"notify_host","type":"task.send","name":"اعلان به میزبان","config":{"endpoint":"/api/v1/stays/notifications/host-new-booking/:id","method":"POST","continueOnError":true},"next":"route_instant"},"route_instant":{"id":"route_instant","type":"task.router","name":"رزرو فوری؟","config":{"conditions":[{"condition":"instantBook == true","next":"race_check"}],"default":"host_decision"}},"host_decision":{"id":"host_decision","type":"task.form","name":"تصمیم میزبان","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.host.confirm.form.v1","assignedRole":"HOST","decisions":["APPROVE","REJECT"]},"branches":[{"decision":"APPROVE","target":"race_check"},{"decision":"REJECT","target":"unlock_reject"}]},"race_check":{"id":"race_check","type":"task.send","name":"Checkpoint — بررسی هم‌زمانی","description":"قبل از قطعی، تداخل با رزروهای confirmed/paid/in_stay (و pending اگر قفل فعال) بررسی می‌شود.","config":{"endpoint":"/api/v1/stays/bookings/:id/race-check","method":"POST","continueOnError":true},"next":"route_race"},"route_race":{"id":"route_race","type":"task.router","name":"تاریخ هنوز آزاد است؟","config":{"conditions":[{"condition":"stillAvailable == false","next":"unlock_conflict"}],"default":"collect_payment"}},"collect_payment":{"id":"collect_payment","type":"task.send","name":"درگاه پرداخت / قطعی Confirmed+Paid","config":{"endpoint":"/api/v1/stays/bookings/:id/pay","method":"POST","continueOnError":true},"next":"mark_in_stay"},"mark_in_stay":{"id":"mark_in_stay","type":"task.send","name":"روز ورود — In stay","config":{"endpoint":"/api/v1/stays/bookings/:id/check-in","method":"POST","continueOnError":true},"next":"mark_completed"},"mark_completed":{"id":"mark_completed","type":"task.send","name":"پایان اقامت — Completed","description":"آماده فلو review.lifecycle","config":{"endpoint":"/api/v1/stays/bookings/:id/complete","method":"POST","continueOnError":true},"next":"end_completed"},"unlock_reject":{"id":"unlock_reject","type":"task.send","name":"رد — آزادسازی تاریخ‌ها","description":"رد میزبان → rejected + آزادسازی soft-lock؛ همان مهمان یا دیگری می‌تواند دوباره همان شب‌ها را بگیرد.","config":{"endpoint":"/api/v1/stays/bookings/:id/reject","method":"POST","continueOnError":true},"next":"notify_guest_rejected"},"notify_guest_rejected":{"id":"notify_guest_rejected","type":"task.send","name":"اعلان رد به مهمان","config":{"endpoint":"/api/v1/stays/notifications/booking-rejected/:id","method":"POST","continueOnError":true},"next":"end_rejected"},"unlock_conflict":{"id":"unlock_conflict","type":"task.send","name":"تداخل رزرو — آزادسازی","config":{"endpoint":"/api/v1/stays/bookings/:id/unlock","method":"POST","continueOnError":true},"next":"end_conflict"},"end_completed":{"id":"end_completed","type":"task.end","name":"پایان — Completed (→ فلو نظر)"},"end_rejected":{"id":"end_rejected","type":"task.end","name":"پایان — Rejected"},"end_conflict":{"id":"end_conflict","type":"task.end","name":"پایان — تداخل هم‌زمانی"}}}$fs_b$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3e) چندنقشی: کنسلی و بازگشت وجه
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.booking.cancellation.v1', 1, 'PUBLISHED',
  $fn_c$فلو کنسلی و بازگشت وجه (چندنقشی)$fn_c$,
  $fd_c$درخواست طرفین → محاسبه سیاست کنسلی → تأیید طرف مقابل → refund به کیف پول$fd_c$,
  'stays',
  $fs_c${"key":"stays.booking.cancellation.v1","name":"فلو کنسلی","description":"چندنقشی حساس — سیستم داوری می‌کند","domain":"stays","version":1,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_refunded","end_disputed"],"meta":{"states":["cancelled","refunded"],"policySource":"listing.cancellationPolicy"},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"cancel_request"},"cancel_request":{"id":"cancel_request","type":"task.form","name":"درخواست کنسلی","config":{"formKey":"stays.cancellation.request.form.v1","assignedRole":"GUEST","decisions":["SUBMIT"]},"branches":[{"decision":"SUBMIT","target":"calc_refund"}]},"calc_refund":{"id":"calc_refund","type":"task.send","name":"محاسبه مبلغ بازگشتی (سیستم)","description":"مقایسه سیاست میزبان با فاصله تا سفر","config":{"endpoint":"/api/v1/stays/bookings/:id/cancel/preview","method":"POST","continueOnError":true},"next":"route_initiator"},"route_initiator":{"id":"route_initiator","type":"task.router","name":"چه کسی کنسلی را شروع کرد؟","config":{"conditions":[{"condition":"initiatorRole == 'host'","next":"guest_must_ack"}],"default":"auto_or_host_ack"}},"guest_must_ack":{"id":"guest_must_ack","type":"task.form","name":"تأیید مهمان (میزبان کنسلی زده)","config":{"formKey":"stays.cancellation.ack.form.v1","assignedRole":"GUEST","decisions":["CONFIRM","DISPUTE"]},"branches":[{"decision":"CONFIRM","target":"settle_refund"},{"decision":"DISPUTE","target":"end_disputed"}]},"auto_or_host_ack":{"id":"auto_or_host_ack","type":"task.send","name":"کنسلی مهمان — اعمال خودکار اگر سیاست اجازه دهد","config":{"endpoint":"/api/v1/stays/bookings/:id/cancel","method":"POST","continueOnError":true},"next":"settle_refund"},"settle_refund":{"id":"settle_refund","type":"task.send","name":"تسویه — شارژ کیف پول مهمان","config":{"endpoint":"/api/v1/stays/bookings/:id/refund","method":"POST","continueOnError":true},"next":"unlock_dates"},"unlock_dates":{"id":"unlock_dates","type":"task.send","name":"آزادسازی تاریخ‌ها در تقویم","config":{"endpoint":"/api/v1/stays/bookings/:id/unlock","method":"POST","continueOnError":true},"next":"end_refunded"},"end_refunded":{"id":"end_refunded","type":"task.end","name":"پایان — Cancelled + Refunded"},"end_disputed":{"id":"end_disputed","type":"task.end","name":"پایان — اختلاف (نیاز به پشتیبانی)"}}}$fs_c$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3f) چندنقشی: گفتگو
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.messaging.inquiry.v1', 1, 'PUBLISHED',
  $fn_m$فلو گفتگو و تبادل اطلاعات (چندنقشی)$fn_m$,
  $fd_m$پیام مهمان → فیلتر تماس/آدرس → پاسخ میزبان → نظارت تا قبل از رزرو$fd_m$,
  'stays',
  $fs_m${"key":"stays.messaging.inquiry.v1","name":"فلو پیام‌رسانی","description":"چندنقشی — حفظ امنیت پلتفرم","domain":"stays","version":1,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_thread"],"meta":{"moderation":["phone","email","exactAddress"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"guest_message"},"guest_message":{"id":"guest_message","type":"task.form","name":"ارسال پیام (مهمان)","config":{"formKey":"stays.messaging.inquiry.form.v1","assignedRole":"GUEST","decisions":["SEND"]},"branches":[{"decision":"SEND","target":"moderation_scan"}]},"moderation_scan":{"id":"moderation_scan","type":"task.send","name":"نظارت سیستم — مسدودسازی تماس/آدرس","config":{"endpoint":"/api/v1/stays/messages/moderate","method":"POST","continueOnError":true},"next":"host_reply"},"host_reply":{"id":"host_reply","type":"task.form","name":"پاسخ میزبان","config":{"formKey":"stays.messaging.reply.form.v1","assignedRole":"HOST","decisions":["REPLY"]},"branches":[{"decision":"REPLY","target":"route_booked"}]},"route_booked":{"id":"route_booked","type":"task.router","name":"رزرو قطعی شده؟","description":"قبل از رزرو اطلاعات حساس ممنوع","config":{"conditions":[{"condition":"bookingConfirmed == true","next":"allow_sensitive"}],"default":"guest_message"}},"allow_sensitive":{"id":"allow_sensitive","type":"task.send","name":"اجازه تبادل اطلاعات عملیاتی","config":{"endpoint":"/api/v1/stays/messages/:id/unlock-sensitive","method":"POST","continueOnError":true},"next":"end_thread"},"end_thread":{"id":"end_thread","type":"task.end","name":"پایان — گفتگو"}}}$fs_m$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3g) چندنقشی: نظرات
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.review.lifecycle.v1', 1, 'PUBLISHED',
  $fn_r$فلو نظرات و امتیازدهی (چندنقشی)$fn_r$,
  $fd_r$فقط completed → امتیاز مهمان → پاسخ عمومی میزبان$fd_r$,
  'stays',
  $fs_r${"key":"stays.review.lifecycle.v1","name":"فلو نظر","description":"چندنقشی — پس از تراکنش موفق","domain":"stays","version":1,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_reviewed"],"meta":{"precondition":"booking.status == completed","mfPages":["/stays/trips"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"check_eligible"},"check_eligible":{"id":"check_eligible","type":"task.send","name":"شرط — فقط Completed","config":{"endpoint":"/api/v1/stays/bookings/:id/eligible-for-review","method":"GET","continueOnError":true},"next":"guest_review"},"guest_review":{"id":"guest_review","type":"task.form","name":"امتیازدهی مهمان","config":{"formKey":"stays.guest.review.form.v1","assignedRole":"GUEST","decisions":["SUBMIT"]},"branches":[{"decision":"SUBMIT","target":"publish_review"}]},"publish_review":{"id":"publish_review","type":"task.send","name":"انتشار نظر","config":{"endpoint":"/api/v1/stays/reviews","method":"POST","continueOnError":true},"next":"host_reply_optional"},"host_reply_optional":{"id":"host_reply_optional","type":"task.form","name":"پاسخ عمومی میزبان (اختیاری)","config":{"formKey":"stays.host.review.reply.form.v1","assignedRole":"HOST","decisions":["PUBLISH_REPLY"]},"branches":[{"decision":"PUBLISH_REPLY","target":"save_host_reply"}]},"save_host_reply":{"id":"save_host_reply","type":"task.send","name":"ذخیره پاسخ میزبان","config":{"endpoint":"/api/v1/stays/reviews/:id/host-reply","method":"POST","continueOnError":true},"next":"end_reviewed"},"end_reviewed":{"id":"end_reviewed","type":"task.end","name":"پایان — نظر و پاسخ ثبت شد"}}}$fs_r$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3h) چندنقشی: رزرو تجربه — سانس + ظرفیت + تأیید خودکار + QR
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.booking.experience.lifecycle.v1', 1, 'PUBLISHED',
  $fn_e$فلو رزرو تجربه (Experience — چندنقشی)$fn_e$,
  $fd_e$انتخاب سانس → تعداد نفرات → چک ظرفیت → confirmed خودکار → بلیط QR در Trips. داشبورد میزبان: Session Manager.$fd_e$,
  'stays',
  $fs_e${"key":"stays.booking.experience.lifecycle.v1","name":"فلو رزرو تجربه","description":"چندنقشی — ظرفیت گروهی، بدون تأیید دستی میزبان","domain":"stays","version":1,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_confirmed","end_capacity_denied"],"meta":{"offeringType":"experience","linkedFlows":{"cancellation":"stays.booking.cancellation.v1"},"stateMachine":["confirmed","cancelled","refunded"],"guestDashboard":"mf-stays /trips","hostDashboard":"mf-stays /host/sessions","ruleSpecKeys":["stays.rule.experience.session-required.v1","stays.rule.experience.capacity.v1","stays.rule.booking.no-self-book.v1"],"mfPages":["/stays/listing/:id"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_sessions"},"load_sessions":{"id":"load_sessions","type":"task.send","name":"بارگذاری سانس‌های آزاد","description":"GET /listings/:id/sessions — سانس‌های پر غیرفعال","config":{"endpoint":"/api/v1/stays/listings/:id/sessions","method":"GET","continueOnError":true},"next":"guest_reserve"},"guest_reserve":{"id":"guest_reserve","type":"task.form","name":"انتخاب سانس و نفرات","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.booking.experience.form.v1","assignedRole":"GUEST","decisions":["RESERVE","CANCEL"]},"branches":[{"decision":"RESERVE","target":"validate_experience_rules"},{"decision":"CANCEL","target":"end_capacity_denied"}]},"validate_experience_rules":{"id":"validate_experience_rules","type":"task.rules","name":"اعتبارسنجی ظرفیت","description":"guests <= spotsLeft و sessionId الزامی","config":{"ruleKeys":["stays.rule.experience.session-required.v1","stays.rule.experience.capacity.v1","stays.rule.booking.no-self-book.v1"]},"next":"create_confirmed"},"create_confirmed":{"id":"create_confirmed","type":"task.send","name":"ثبت رزرو — Confirmed + QR","description":"POST /bookings booking_kind=experience — کسر ظرفیت سانس","config":{"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_confirmed"},"end_confirmed":{"id":"end_confirmed","type":"task.end","name":"پایان — بلیط QR در Trips"},"end_capacity_denied":{"id":"end_capacity_denied","type":"task.end","name":"پایان — ظرفیت کافی نیست"}}}$fs_e$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3i) چندنقشی: درخواست سرویس — آدرس + محدوده + تأیید میزبان
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.booking.service.lifecycle.v1', 1, 'PUBLISHED',
  $fn_s$فلو درخواست سرویس (Service — چندنقشی)$fn_s$,
  $fd_s$نوع سرویس + آدرس → چک ServiceArea → pending → صف میزبان → تأیید/رد. داشبورد میزبان: Requests Queue.$fd_s$,
  'stays',
  $fs_s${"key":"stays.booking.service.lifecycle.v1","name":"فلو درخواست سرویس","description":"چندنقشی — اعتبارسنجی مکانی و تأیید سرویس‌دهنده","domain":"stays","version":1,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_confirmed","end_rejected","end_area_denied"],"meta":{"offeringType":"service","linkedFlows":{"cancellation":"stays.booking.cancellation.v1"},"stateMachine":["pending","confirmed","rejected","cancelled"],"guestDashboard":"mf-stays /trips","hostDashboard":"mf-stays /host/reservations?tab=service","ruleSpecKeys":["stays.rule.service.fields-required.v1","stays.rule.service.area.v1","stays.rule.booking.no-self-book.v1"],"mfPages":["/stays/listing/:id"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_slots"},"load_slots":{"id":"load_slots","type":"task.send","name":"بارگذاری بازه‌های زمانی خالی","config":{"endpoint":"/api/v1/stays/listings/:id/sessions","method":"GET","continueOnError":true},"next":"guest_request"},"guest_request":{"id":"guest_request","type":"task.form","name":"درخواست سرویس (مهمان)","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.booking.service.form.v1","assignedRole":"GUEST","decisions":["REQUEST","CANCEL"]},"branches":[{"decision":"REQUEST","target":"validate_service_rules"},{"decision":"CANCEL","target":"end_area_denied"}]},"validate_service_rules":{"id":"validate_service_rules","type":"task.rules","name":"اعتبارسنجی آدرس و فیلدها","description":"ServiceArea + فیلدهای الزامی","config":{"ruleKeys":["stays.rule.service.fields-required.v1","stays.rule.service.area.v1","stays.rule.booking.no-self-book.v1"]},"next":"create_pending"},"create_pending":{"id":"create_pending","type":"task.send","name":"ثبت درخواست — Pending","config":{"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"notify_host"},"notify_host":{"id":"notify_host","type":"task.send","name":"اعلان به سرویس‌دهنده","config":{"endpoint":"/api/v1/stays/notifications/host-new-booking/:id","method":"POST","continueOnError":true},"next":"host_decision"},"host_decision":{"id":"host_decision","type":"task.form","name":"صف درخواست سرویس (میزبان)","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.host.service.queue.form.v1","assignedRole":"HOST","decisions":["APPROVE","REJECT"]},"branches":[{"decision":"APPROVE","target":"approve_service"},{"decision":"REJECT","target":"reject_service"}]},"approve_service":{"id":"approve_service","type":"task.send","name":"تأیید — Confirmed","config":{"endpoint":"/api/v1/stays/bookings/:id/approve","method":"POST","continueOnError":true},"next":"end_confirmed"},"reject_service":{"id":"reject_service","type":"task.send","name":"رد — آزادسازی اسلات","config":{"endpoint":"/api/v1/stays/bookings/:id/reject","method":"POST","continueOnError":true},"next":"end_rejected"},"end_confirmed":{"id":"end_confirmed","type":"task.end","name":"پایان — سرویس تأیید شد"},"end_rejected":{"id":"end_rejected","type":"task.end","name":"پایان — درخواست رد شد"},"end_area_denied":{"id":"end_area_denied","type":"task.end","name":"پایان — خارج از محدوده سرویس"}}}$fs_s$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3j) تک‌نقشی: مدیریت سانس تجربه (میزبان)
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.host.experience.sessions.v1', 1, 'PUBLISHED',
  $fn_hs$فلو مدیریت سانس تجربه (میزبان — تک‌نقشی)$fn_hs$,
  $fd_hs$Session Manager — مشاهده ظرفیت سانس‌ها و افزودن سانس جدید برای Experience$fd_hs$,
  'stays',
  $fs_hs${"key":"stays.host.experience.sessions.v1","name":"فلو Session Manager","description":"تک‌نقشی میزبان — جایگزین تقویم اقامتگاه برای Experience","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved"],"meta":{"role":"HOST","offeringType":"experience","mfPages":["/stays/host/sessions"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_host_sessions"},"load_host_sessions":{"id":"load_host_sessions","type":"task.send","name":"بارگذاری سانس‌های میزبان","config":{"endpoint":"/api/v1/stays/listings/mine/sessions?offering_type=experience","method":"GET","continueOnError":true},"next":"session_manager"},"session_manager":{"id":"session_manager","type":"task.form","name":"مدیریت سانس","sort_order":1,"config":{"formKey":"stays.host.sessions.form.v1","assignedRole":"HOST","decisions":["ADD","REFRESH"]},"branches":[{"decision":"ADD","target":"create_session"},{"decision":"REFRESH","target":"load_host_sessions"}]},"create_session":{"id":"create_session","type":"task.send","name":"افزودن سانس","config":{"endpoint":"/api/v1/stays/listings/:id/sessions","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_saved"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان — سانس ذخیره شد"}}}$fs_hs$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3k) تک‌نقشی: ثبت تجربه (میزبان) — دسته → فعالیت → مکان → توضیح → عکس → قیمت/سانس
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.listing.experience.publish.v1', 1, 'PUBLISHED',
  $fn_ep$فلو ثبت تجربه (میزبان — تک‌نقشی)$fn_ep$,
  $fd_ep$نوع تجربه → فعالیت دقیق (یا متن آزاد) → مکان → توضیح اضافه → عکس → قیمت و سانس → انتشار$fd_ep$,
  'stays',
  $fs_ep${"key":"stays.listing.experience.publish.v1","name":"فلو ثبت تجربه","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_published","end_draft"],"meta":{"role":"HOST","offeringType":"experience","mfPages":["/stays/host/new-listing"],"ruleSpecKeys":["stays.rule.listing.experience.category.v1","stays.rule.listing.experience.activity.v1","stays.rule.listing.min-photos.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"pick_offering"},"pick_offering":{"id":"pick_offering","type":"task.form","name":"نوع پیشنهاد","config":{"formKey":"stays.listing.offering.form.v1","assignedRole":"HOST","decisions":["CONTINUE"]},"branches":[{"decision":"CONTINUE","target":"experience_category"}]},"experience_category":{"id":"experience_category","type":"task.form","name":"نوع تجربه","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.listing.experience.category.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"validate_category"},{"decision":"BACK","target":"pick_offering"}]},"validate_category":{"id":"validate_category","type":"task.rules","name":"اعتبار دسته","config":{"ruleKeys":["stays.rule.listing.experience.category.v1"]},"next":"experience_activity"},"experience_activity":{"id":"experience_activity","type":"task.form","name":"فعالیت دقیق","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.listing.experience.activity.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"validate_activity"},{"decision":"BACK","target":"experience_category"}]},"validate_activity":{"id":"validate_activity","type":"task.rules","name":"اعتبار فعالیت","config":{"ruleKeys":["stays.rule.listing.experience.activity.v1"]},"next":"experience_location"},"experience_location":{"id":"experience_location","type":"task.form","name":"مکان برگزاری","sort_order":3,"wizard_item":true,"config":{"formKey":"stays.listing.location.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_notes"},{"decision":"BACK","target":"experience_activity"}]},"experience_notes":{"id":"experience_notes","type":"task.form","name":"توضیحات اضافه","sort_order":4,"wizard_item":true,"config":{"formKey":"stays.listing.experience.notes.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_photos"},{"decision":"BACK","target":"experience_location"}]},"experience_photos":{"id":"experience_photos","type":"task.form","name":"عکس‌ها","sort_order":5,"wizard_item":true,"config":{"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"validate_photos"},{"decision":"BACK","target":"experience_notes"}]},"validate_photos":{"id":"validate_photos","type":"task.rules","name":"حداقل یک عکس","config":{"ruleKeys":["stays.rule.listing.min-photos.v1"]},"next":"experience_pricing"},"experience_pricing":{"id":"experience_pricing","type":"task.form","name":"قیمت و سانس","sort_order":6,"wizard_item":true,"config":{"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]},"branches":[{"decision":"PUBLISH","target":"publish_experience"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"experience_photos"}]},"save_draft":{"id":"save_draft","type":"task.send","name":"ذخیره پیش‌نویس","config":{"endpoint":"/api/v1/stays/listings/draft","method":"POST","continueOnError":true},"next":"end_draft"},"publish_experience":{"id":"publish_experience","type":"task.send","name":"انتشار تجربه","config":{"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true},"next":"end_published"},"end_draft":{"id":"end_draft","type":"task.end","name":"پایان — پیش‌نویس"},"end_published":{"id":"end_published","type":"task.end","name":"پایان — تجربه منتشر شد"}}}$fs_ep$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3l) تک‌نقشی: ثبت سرویس (میزبان)
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.listing.service.publish.v1', 1, 'PUBLISHED',
  $fn_sp$فلو ثبت سرویس (میزبان — تک‌نقشی)$fn_sp$,
  $fd_sp$نوع سرویس → جزئیات → محدوده/مکان → توضیح → عکس → قیمت → انتشار$fd_sp$,
  'stays',
  $fs_sp${"key":"stays.listing.service.publish.v1","name":"فلو ثبت سرویس","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_published","end_draft"],"meta":{"role":"HOST","offeringType":"service","mfPages":["/stays/host/new-listing"],"ruleSpecKeys":["stays.rule.listing.service.category.v1","stays.rule.listing.service.activity.v1","stays.rule.listing.min-photos.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"pick_offering"},"pick_offering":{"id":"pick_offering","type":"task.form","name":"نوع پیشنهاد","config":{"formKey":"stays.listing.offering.form.v1","assignedRole":"HOST","decisions":["CONTINUE"]},"branches":[{"decision":"CONTINUE","target":"service_category"}]},"service_category":{"id":"service_category","type":"task.form","name":"نوع سرویس","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.listing.service.category.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"validate_category"},{"decision":"BACK","target":"pick_offering"}]},"validate_category":{"id":"validate_category","type":"task.rules","name":"اعتبار دسته","config":{"ruleKeys":["stays.rule.listing.service.category.v1"]},"next":"service_activity"},"service_activity":{"id":"service_activity","type":"task.form","name":"جزئیات سرویس","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.listing.service.activity.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"validate_activity"},{"decision":"BACK","target":"service_category"}]},"validate_activity":{"id":"validate_activity","type":"task.rules","name":"اعتبار نوع سرویس","config":{"ruleKeys":["stays.rule.listing.service.activity.v1"]},"next":"service_location"},"service_location":{"id":"service_location","type":"task.form","name":"محدوده سرویس","sort_order":3,"wizard_item":true,"config":{"formKey":"stays.listing.location.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_notes"},{"decision":"BACK","target":"service_activity"}]},"service_notes":{"id":"service_notes","type":"task.form","name":"توضیحات اضافه","sort_order":4,"wizard_item":true,"config":{"formKey":"stays.listing.service.notes.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_photos"},{"decision":"BACK","target":"service_location"}]},"service_photos":{"id":"service_photos","type":"task.form","name":"عکس‌ها","sort_order":5,"wizard_item":true,"config":{"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"validate_photos"},{"decision":"BACK","target":"service_notes"}]},"validate_photos":{"id":"validate_photos","type":"task.rules","name":"حداقل یک عکس","config":{"ruleKeys":["stays.rule.listing.min-photos.v1"]},"next":"service_pricing"},"service_pricing":{"id":"service_pricing","type":"task.form","name":"قیمت","sort_order":6,"wizard_item":true,"config":{"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]},"branches":[{"decision":"PUBLISH","target":"publish_service"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"service_photos"}]},"save_draft":{"id":"save_draft","type":"task.send","name":"ذخیره پیش‌نویس","config":{"endpoint":"/api/v1/stays/listings/draft","method":"POST","continueOnError":true},"next":"end_draft"},"publish_service":{"id":"publish_service","type":"task.send","name":"انتشار سرویس","config":{"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true},"next":"end_published"},"end_draft":{"id":"end_draft","type":"task.end","name":"پایان — پیش‌نویس"},"end_published":{"id":"end_published","type":"task.end","name":"پایان — سرویس منتشر شد"}}}$fs_sp$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- 3m) تک‌نقشی: Become a Host — فلو اصلی با سه شاخه (Home / Experience / Service)
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.host.become.v1', 1, 'PUBLISHED',
  $fn_bh$فلو Become a Host (میزبان — سه شاخه)$fn_bh$,
  $fd_bh$انتخاب نوع پیشنهاد → شاخه اقامتگاه / تجربه / سرویس — هر شاخه فرم‌های مجزا، یک فلو واحد در orchestrator$fd_bh$,
  'stays',
  $fs_bh${"key":"stays.host.become.v1","name":"Become a Host","description":"فلو واحد میزبان — پس از offering به سه مسیر مجزا","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_published","end_draft"],"meta":{"role":"HOST","mfPages":["/stays/host/new-listing","/stays/host/listings"],"branches":{"home":{"label":"اقامتگاه","steps":["details","location","amenities","photos","pricing"]},"experience":{"label":"تجربه","steps":["category","activity","location","notes","photos","pricing"]},"service":{"label":"سرویس","steps":["category","activity","location","notes","photos","pricing"]}},"ruleSpecKeys":["stays.rule.listing.min-photos.v1","stays.rule.listing.experience.category.v1","stays.rule.listing.experience.activity.v1","stays.rule.listing.service.category.v1","stays.rule.listing.service.activity.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"pick_offering"},"pick_offering":{"id":"pick_offering","type":"task.form","name":"نوع پیشنهاد","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.listing.offering.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT"]},"branches":[{"decision":"CONTINUE","target":"route_offering"},{"decision":"SAVE_DRAFT","target":"save_draft"}]},"route_offering":{"id":"route_offering","type":"task.router","name":"شاخه‌بندی Home / Experience / Service","description":"بر اساس offeringType","config":{"conditions":[{"condition":"offeringType == 'experience'","next":"experience_category"},{"condition":"offeringType == 'service'","next":"service_category"}],"default":"home_details"}},"home_details":{"id":"home_details","type":"task.form","name":"جزئیات اقامتگاه","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.listing.details.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]},"branches":[{"decision":"CONTINUE","target":"home_location"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"pick_offering"}]},"home_location":{"id":"home_location","type":"task.form","name":"موقعیت","sort_order":3,"wizard_item":true,"config":{"formKey":"stays.listing.location.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]},"branches":[{"decision":"CONTINUE","target":"home_amenities"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"home_details"}]},"home_amenities":{"id":"home_amenities","type":"task.form","name":"امکانات","sort_order":4,"wizard_item":true,"config":{"formKey":"stays.listing.amenities.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]},"branches":[{"decision":"CONTINUE","target":"home_photos"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"home_location"}]},"home_photos":{"id":"home_photos","type":"task.form","name":"عکس‌ها","sort_order":5,"wizard_item":true,"config":{"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]},"branches":[{"decision":"CONTINUE","target":"home_validate_photos"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"home_amenities"}]},"home_validate_photos":{"id":"home_validate_photos","type":"task.rules","name":"حداقل یک عکس","config":{"ruleKeys":["stays.rule.listing.min-photos.v1"]},"next":"home_pricing"},"home_pricing":{"id":"home_pricing","type":"task.form","name":"قیمت و تقویم","sort_order":6,"wizard_item":true,"config":{"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]},"branches":[{"decision":"PUBLISH","target":"home_validate_publish"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"home_photos"}]},"home_validate_publish":{"id":"home_validate_publish","type":"task.rules","name":"اعتبارسنجی انتشار اقامتگاه","config":{"ruleKeys":["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1"]},"next":"publish_home"},"publish_home":{"id":"publish_home","type":"task.send","name":"انتشار اقامتگاه","config":{"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true},"next":"end_published"},"experience_category":{"id":"experience_category","type":"task.form","name":"نوع تجربه","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.listing.experience.category.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_validate_category"},{"decision":"BACK","target":"pick_offering"}]},"experience_validate_category":{"id":"experience_validate_category","type":"task.rules","name":"اعتبار دسته تجربه","config":{"ruleKeys":["stays.rule.listing.experience.category.v1"]},"next":"experience_activity"},"experience_activity":{"id":"experience_activity","type":"task.form","name":"فعالیت دقیق","sort_order":3,"wizard_item":true,"config":{"formKey":"stays.listing.experience.activity.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_validate_activity"},{"decision":"BACK","target":"experience_category"}]},"experience_validate_activity":{"id":"experience_validate_activity","type":"task.rules","name":"اعتبار فعالیت","config":{"ruleKeys":["stays.rule.listing.experience.activity.v1"]},"next":"experience_location"},"experience_location":{"id":"experience_location","type":"task.form","name":"مکان برگزاری","sort_order":4,"wizard_item":true,"config":{"formKey":"stays.listing.location.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_notes"},{"decision":"BACK","target":"experience_activity"}]},"experience_notes":{"id":"experience_notes","type":"task.form","name":"توضیحات اضافه","sort_order":5,"wizard_item":true,"config":{"formKey":"stays.listing.experience.notes.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_photos"},{"decision":"BACK","target":"experience_location"}]},"experience_photos":{"id":"experience_photos","type":"task.form","name":"عکس‌های تجربه","sort_order":6,"wizard_item":true,"config":{"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"experience_validate_photos"},{"decision":"BACK","target":"experience_notes"}]},"experience_validate_photos":{"id":"experience_validate_photos","type":"task.rules","name":"حداقل یک عکس","config":{"ruleKeys":["stays.rule.listing.min-photos.v1"]},"next":"experience_pricing"},"experience_pricing":{"id":"experience_pricing","type":"task.form","name":"قیمت و سانس","sort_order":7,"wizard_item":true,"config":{"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]},"branches":[{"decision":"PUBLISH","target":"publish_experience"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"experience_photos"}]},"publish_experience":{"id":"publish_experience","type":"task.send","name":"انتشار تجربه","config":{"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true},"next":"end_published"},"service_category":{"id":"service_category","type":"task.form","name":"نوع سرویس","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.listing.service.category.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_validate_category"},{"decision":"BACK","target":"pick_offering"}]},"service_validate_category":{"id":"service_validate_category","type":"task.rules","name":"اعتبار دسته سرویس","config":{"ruleKeys":["stays.rule.listing.service.category.v1"]},"next":"service_activity"},"service_activity":{"id":"service_activity","type":"task.form","name":"جزئیات سرویس","sort_order":3,"wizard_item":true,"config":{"formKey":"stays.listing.service.activity.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_validate_activity"},{"decision":"BACK","target":"service_category"}]},"service_validate_activity":{"id":"service_validate_activity","type":"task.rules","name":"اعتبار نوع سرویس","config":{"ruleKeys":["stays.rule.listing.service.activity.v1"]},"next":"service_location"},"service_location":{"id":"service_location","type":"task.form","name":"محدوده سرویس","sort_order":4,"wizard_item":true,"config":{"formKey":"stays.listing.location.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_notes"},{"decision":"BACK","target":"service_activity"}]},"service_notes":{"id":"service_notes","type":"task.form","name":"توضیحات اضافه","sort_order":5,"wizard_item":true,"config":{"formKey":"stays.listing.service.notes.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_photos"},{"decision":"BACK","target":"service_location"}]},"service_photos":{"id":"service_photos","type":"task.form","name":"عکس‌های سرویس","sort_order":6,"wizard_item":true,"config":{"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]},"branches":[{"decision":"CONTINUE","target":"service_validate_photos"},{"decision":"BACK","target":"service_notes"}]},"service_validate_photos":{"id":"service_validate_photos","type":"task.rules","name":"حداقل یک عکس","config":{"ruleKeys":["stays.rule.listing.min-photos.v1"]},"next":"service_pricing"},"service_pricing":{"id":"service_pricing","type":"task.form","name":"قیمت سرویس","sort_order":7,"wizard_item":true,"config":{"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]},"branches":[{"decision":"PUBLISH","target":"publish_service"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"service_photos"}]},"publish_service":{"id":"publish_service","type":"task.send","name":"انتشار سرویس","config":{"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true},"next":"end_published"},"save_draft":{"id":"save_draft","type":"task.send","name":"ذخیره پیش‌نویس","config":{"endpoint":"/api/v1/stays/listings/draft","method":"POST","continueOnError":true},"next":"end_draft"},"end_draft":{"id":"end_draft","type":"task.end","name":"پایان — پیش‌نویس"},"end_published":{"id":"end_published","type":"task.end","name":"پایان — منتشر شد"}}}$fs_bh$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- discovery: مسیریاب به فلو رزرو بر اساس offering_type
UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,offeringFlows}',
  '{"home":"stays.booking.lifecycle.v1","experience":"stays.booking.experience.lifecycle.v1","service":"stays.booking.service.lifecycle.v1"}'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
