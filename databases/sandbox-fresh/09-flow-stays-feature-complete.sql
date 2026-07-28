-- Seed: Stays feature-complete — داشبورد، تقویم، جزئیات رزرو، رزرو آنی، اعتماد، اشتراک علاقه‌مندی، راهنما/هدیه/هم‌میزبان/معرفی
-- پیش‌نیاز: 03–08
-- فقط sandbox-fresh / assessment — بدون تغییر general/
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${"featureCompleteSeed": "09-flow-stays-feature-complete.sql",
  "featureCompleteFlows": [
    "stays.host.dashboard.v1",
    "stays.host.calendar.manage.v1",
    "stays.booking.detail.v1",
    "stays.listing.instant-book.v1",
    "stays.platform.instant-book.v1",
    "stays.host.trust.v1",
    "stays.wishlist.share.v1",
    "stays.help.center.v1",
    "stays.gift.cards.v1",
    "stays.host.cohost.v1",
    "stays.host.refer.v1",
    "stays.guest.trips.v1"
  ],
  "featureUi": {
    "hostDashboard": "/stays/host/listings",
    "hostCalendar": "/stays/host/listings/:id/calendar",
    "hostBookingDetail": "/stays/host/bookings/:id",
    "guestBookingDetail": "/stays/trips/:id",
    "wishlistShare": "/stays/wishlist/shared/:token",
    "instantBookListing": "listing.instant_book AND platform.instant_book_global",
    "currency": "IRR/تومان only",
    "hostFeePercent": 12
  }}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

DELETE FROM form_specs WHERE domain = 'stays' AND key IN (
  'stays.host.dashboard.form.v1',
  'stays.host.calendar.day.form.v1',
  'stays.booking.detail.form.v1',
  'stays.listing.instant-book.form.v1',
  'stays.platform.instant-book.form.v1',
  'stays.messaging.context.form.v1',
  'stays.host.trust.form.v1',
  'stays.wishlist.share.form.v1',
  'stays.wishlist.share.public.form.v1',
  'stays.notifications.prefs.form.v1',
  'stays.payment.demo.form.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-feature-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.host.dashboard.form.v1', $n$داشبورد میزبان$n$, $d$خلاصه آگهی‌ها، رزروها، پیام‌ها، درآمد$d$,
   $s${"sections":[{"id":"dash","title":"میزبانی","columns":2,"fields":[{"id":"listingsCount","type":"number","label":"آگهی‌ها","readOnly":true},{"id":"pendingReservations","type":"number","label":"رزرو در انتظار","readOnly":true},{"id":"unreadMessages","type":"number","label":"پیام خوانده‌نشده","readOnly":true},{"id":"monthEarnings","type":"number","label":"درآمد ماه (تومان)","readOnly":true},{"id":"nav","type":"select","label":"رفتن به","options":[{"value":"listings","label":"آگهی‌ها"},{"value":"reservations","label":"رزروها"},{"value":"calendar","label":"تقویم"},{"value":"messages","label":"پیام‌ها"},{"value":"earnings","label":"درآمد"},{"value":"trust","label":"اعتماد میزبان"}]}]}],"decisions":["REFRESH","OPEN"],"settings":{"dir":"rtl","currency":"IRR"}}$s$),
  ('stays.host.calendar.day.form.v1', $n$روز تقویم میزبان$n$, $d$مسدودسازی یا قیمت سفارشی روز$d$,
   $s${"sections":[{"id":"day","title":"روز","columns":2,"fields":[{"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},{"id":"date","type":"date","label":"تاریخ","required":true},{"id":"blocked","type":"checkbox","label":"مسدود"},{"id":"overridePrice","type":"number","label":"قیمت روز (تومان)","min":0},{"id":"useBasePrice","type":"checkbox","label":"استفاده از قیمت پایه"}]}],"decisions":["SAVE","CLEAR_OVERRIDE"],"settings":{"dir":"rtl","currency":"IRR"}}$s$),
  ('stays.booking.detail.form.v1', $n$جزئیات رزرو$n$, $d$مشاهده رزرو برای مهمان یا میزبان$d$,
   $s${"sections":[{"id":"detail","title":"رزرو","columns":2,"fields":[{"id":"bookingId","type":"text","label":"شناسه","readOnly":true,"dir":"ltr"},{"id":"status","type":"text","label":"وضعیت","readOnly":true},{"id":"checkIn","type":"date","label":"ورود","readOnly":true},{"id":"checkOut","type":"date","label":"خروج","readOnly":true},{"id":"guests","type":"number","label":"مهمان","readOnly":true},{"id":"totalAmount","type":"number","label":"مبلغ (تومان)","readOnly":true},{"id":"listingTitle","type":"text","label":"آگهی","readOnly":true},{"id":"counterpartyName","type":"text","label":"طرف مقابل","readOnly":true}]}],"decisions":["MESSAGE","PAY","CANCEL","APPROVE","REJECT","CHECK_IN","COMPLETE","BACK"],"settings":{"dir":"rtl","currency":"IRR"}}$s$),
  ('stays.listing.instant-book.form.v1', $n$رزرو آنی آگهی$n$, $d$فعال/غیرفعال رزرو آنی روی آگهی$d$,
   $s${"sections":[{"id":"ib","title":"رزرو آنی","columns":1,"fields":[{"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},{"id":"instantBook","type":"checkbox","label":"رزرو آنی برای این آگهی"},{"id":"platformEnabled","type":"checkbox","label":"فعال در سطح پلتفرم","readOnly":true}]}],"decisions":["SAVE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.platform.instant-book.form.v1', $n$تنظیمات رزرو پلتفرم$n$, $d$ادمین: رزرو آنی، قفل pending، حداقل/حداکثر اقامت$d$,
   $s${"sections":[{"id":"plat","title":"رزرو آنی","columns":1,"fields":[{"id":"instantBookGlobal","type":"checkbox","label":"رزرو آنی در کل سامانه فعال باشد","required":true}]},{"id":"calendar","title":"تقویم و موجودی","columns":2,"fields":[{"id":"lockPendingBookings","type":"checkbox","label":"قفل موقت تاریخ برای درخواست‌های در انتظار (pending)","help":"اگر خاموش باشد pending فقط زرد است و موجودی را قفل نمی‌کند"},{"id":"allowSameDayBooking","type":"checkbox","label":"رزرو همان‌روز مجاز"},{"id":"minimumStay","type":"number","label":"حداقل شب اقامت","min":1,"defaultValue":1},{"id":"maximumStay","type":"number","label":"حداکثر شب اقامت (خالی=نامحدود)","min":1},{"id":"advanceNoticeDays","type":"number","label":"حداقل فاصله تا ورود (روز)","min":0,"defaultValue":0},{"id":"bookingWindowDays","type":"number","label":"پنجره رزرو رو به جلو (روز)","min":1}]}],"decisions":["SAVE"],"settings":{"dir":"rtl","adminOnly":true}}$s$),
  ('stays.messaging.context.form.v1', $n$زمینه پیام رزرو/آگهی$n$, $d$باز کردن گفتگو از جزئیات رزرو یا آگهی$d$,
   $s${"sections":[{"id":"ctx","title":"گفتگو","columns":1,"fields":[{"id":"listingId","type":"number","label":"آگهی","required":true},{"id":"bookingId","type":"text","label":"رزرو (اختیاری)","dir":"ltr"},{"id":"peerName","type":"text","label":"مخاطب","readOnly":true},{"id":"body","type":"textarea","label":"پیام","required":true,"minLength":1}]}],"decisions":["SEND","OPEN_THREAD"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.trust.form.v1', $n$چک‌لیست اعتماد میزبان$n$, $d$تأیید هویت دمو، نرخ پاسخ، زمان پاسخ$d$,
   $s${"sections":[{"id":"trust","title":"اعتماد","columns":1,"fields":[{"id":"verified","type":"checkbox","label":"هویت تأییدشده (دمو)","readOnly":true},{"id":"responseRate","type":"number","label":"نرخ پاسخ %","readOnly":true,"min":0,"max":100},{"id":"responseHours","type":"number","label":"میانگین ساعت پاسخ","readOnly":true,"min":0},{"id":"profileComplete","type":"checkbox","label":"پروفایل کامل","readOnly":true},{"id":"hasPublishedListing","type":"checkbox","label":"آگهی منتشرشده","readOnly":true}]}],"decisions":["REFRESH","OPEN_PROFILE","OPEN_LISTINGS"],"settings":{"dir":"rtl"}}$s$),
  ('stays.wishlist.share.form.v1', $n$اشتراک علاقه‌مندی$n$, $d$ساخت لینک عمومی فقط‌خواندنی$d$,
   $s${"sections":[{"id":"share","title":"اشتراک","columns":1,"fields":[{"id":"collectionId","type":"text","label":"لیست","readOnly":true,"dir":"ltr"},{"id":"shareUrl","type":"text","label":"لینک اشتراک","readOnly":true,"dir":"ltr"}]}],"decisions":["GENERATE","COPY"],"settings":{"dir":"rtl"}}$s$),
  ('stays.wishlist.share.public.form.v1', $n$لیست اشتراکی (عمومی)$n$, $d$مشاهده فقط‌خواندنی بدون ورود$d$,
   $s${"sections":[{"id":"public","title":"لیست عمومی","columns":1,"fields":[{"id":"token","type":"text","label":"توکن","readOnly":true,"dir":"ltr"},{"id":"collectionName","type":"text","label":"نام لیست","readOnly":true},{"id":"itemsCount","type":"number","label":"تعداد آگهی","readOnly":true}]}],"decisions":["VIEW","OPEN_LISTING"],"settings":{"dir":"rtl","public":true}}$s$),
  ('stays.notifications.prefs.form.v1', $n$ترجیحات اعلان$n$, $d$ایمیل / پیامک / درون‌برنامه$d$,
   $s${"sections":[{"id":"prefs","title":"ترجیحات","columns":1,"fields":[{"id":"email","type":"checkbox","label":"ایمیل"},{"id":"sms","type":"checkbox","label":"پیامک"},{"id":"in_app","type":"checkbox","label":"درون‌برنامه"}]}],"decisions":["SAVE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.payment.demo.form.v1', $n$پرداخت دمو (تومان)$n$, $d$پرداخت آزمایشی — بدون درگاه واقعی؛ فقط IRR$d$,
   $s${"sections":[{"id":"pay","title":"پرداخت","columns":1,"fields":[{"id":"bookingId","type":"text","label":"رزرو","readOnly":true,"dir":"ltr"},{"id":"amount","type":"number","label":"مبلغ (تومان)","readOnly":true,"min":1},{"id":"currency","type":"text","label":"ارز","readOnly":true,"defaultValue":"IRR"},{"id":"notice","type":"textarea","label":"توجه","readOnly":true,"defaultValue":"پرداخت دمو است؛ تبدیل ارز نداریم."},{"id":"method","type":"select","label":"روش","required":true,"options":[{"value":"demo_card","label":"کارت دمو"},{"value":"demo_wallet","label":"کیف پول دمو"}]}]}],"decisions":["PAY","CANCEL"],"settings":{"dir":"rtl","currency":"IRR"}}$s$)
) AS t(k, n, d, s);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"help","title":"راهنما","columns":1,"fields":[{"id":"category","type":"select","label":"دسته","required":true,"options":[{"value":"booking","label":"رزرو"},{"value":"hosting","label":"میزبانی"},{"value":"account","label":"حساب"},{"value":"payments","label":"پرداخت"},{"value":"safety","label":"ایمنی"}]},{"id":"query","type":"text","label":"جستجو در سوالات"},{"id":"articleId","type":"select","label":"مقاله"}]}],"decisions":["SEARCH","OPEN","BACK"],"settings":{"dir":"rtl"}}$s$::jsonb,
    name = $n$مرکز راهنما$n$,
    description = $d$دسته‌ها و سوالات رایج Airbnb-like$d$,
    updated_at = NOW()
WHERE key = 'stays.help.center.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"gift","title":"کارت هدیه","columns":1,"fields":[{"id":"amount","type":"number","label":"مبلغ (تومان)","required":true,"min":100000},{"id":"recipientEmail","type":"text","label":"ایمیل گیرنده","required":true},{"id":"message","type":"textarea","label":"پیام"},{"id":"demoNotice","type":"textarea","label":"توجه","readOnly":true,"defaultValue":"خرید دمو — بدون پرداخت واقعی؛ مبلغ به تومان."}]}],"decisions":["BUY","VIEW_MINE"],"settings":{"dir":"rtl","currency":"IRR"}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.gift.cards.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"cohost","title":"هم‌میزبان","columns":1,"fields":[{"id":"email","type":"text","label":"ایمیل هم‌میزبان","required":true},{"id":"role","type":"select","label":"نقش","required":true,"options":[{"value":"calendar","label":"تقویم"},{"value":"messaging","label":"پیام‌ها"},{"value":"full","label":"کامل (دمو)"}]},{"id":"listingId","type":"text","label":"آگهی (اختیاری)","dir":"ltr"},{"id":"notes","type":"textarea","label":"یادداشت"}]}],"decisions":["INVITE","LIST"],"settings":{"dir":"rtl"}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.host.cohost.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"refer","title":"معرفی میزبان","columns":1,"fields":[{"id":"referCode","type":"text","label":"کد معرفی","readOnly":true,"dir":"ltr"},{"id":"inviteUrl","type":"text","label":"لینک دعوت","readOnly":true,"dir":"ltr"},{"id":"successCount","type":"number","label":"معرفی موفق","readOnly":true}]}],"decisions":["COPY","SHARE","REFRESH"],"settings":{"dir":"rtl"}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.host.refer.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"settings","title":"تنظیمات حساب","columns":1,"fields":[{"id":"email","type":"checkbox","label":"اعلان ایمیلی"},{"id":"sms","type":"checkbox","label":"اعلان پیامکی"},{"id":"in_app","type":"checkbox","label":"اعلان درون‌برنامه"},{"id":"marketingOptIn","type":"checkbox","label":"پیام‌های بازاریابی"}]}],"decisions":["SAVE"],"settings":{"dir":"rtl"}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.account.settings.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"earn","title":"درآمد","columns":2,"fields":[{"id":"period","type":"select","label":"بازه","required":true,"options":[{"value":"30d","label":"۳۰ روز"},{"value":"90d","label":"۹۰ روز"},{"value":"year","label":"سال"}]},{"id":"gross","type":"number","label":"ناخالص (تومان)","readOnly":true},{"id":"feePercent","type":"number","label":"کارمزد %","readOnly":true,"defaultValue":12},{"id":"fees","type":"number","label":"کارمزد (تومان)","readOnly":true},{"id":"net","type":"number","label":"خالص (تومان)","readOnly":true}]}],"decisions":["REFRESH"],"settings":{"dir":"rtl","currency":"IRR","hostFeePercent":12}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.host.earnings.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"cal","title":"تقویم","columns":2,"fields":[{"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},{"id":"date","type":"date","label":"تاریخ","required":true},{"id":"blocked","type":"checkbox","label":"مسدود"},{"id":"basePrice","type":"number","label":"قیمت پایه (تومان)","min":1},{"id":"overridePrice","type":"number","label":"قیمت روز (تومان)","min":0}]}],"decisions":["SAVE","CLEAR_OVERRIDE"],"settings":{"dir":"rtl","currency":"IRR"}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.host.calendar.manage.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"lang","title":"زبان","columns":1,"fields":[{"id":"locale","type":"select","label":"زبان","required":true,"options":[{"value":"fa","label":"فارسی"},{"value":"en","label":"English"}]},{"id":"currencyNote","type":"textarea","label":"ارز","readOnly":true,"defaultValue":"قیمت‌ها فقط به تومان (IRR) نمایش داده می‌شوند."}]}],"decisions":["APPLY"],"settings":{"dir":"rtl","currency":"IRR"}}$s$::jsonb,
    name = $n$زبان رابط$n$,
    description = $d$انتخاب فارسی/انگلیسی — بدون تبدیل ارز$d$,
    updated_at = NOW()
WHERE key = 'stays.account.languages.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $s${"sections":[{"id":"inbox","title":"اعلان‌ها","columns":1,"fields":[{"id":"category","type":"select","label":"دسته","options":[{"value":"all","label":"همه"},{"value":"booking","label":"رزرو"},{"value":"message","label":"پیام"},{"value":"review","label":"نظر"},{"value":"system","label":"سیستم"}]},{"id":"notificationId","type":"select","label":"اعلان"},{"id":"markAllRead","type":"checkbox","label":"همه را خوانده علامت بزن"}]}],"decisions":["OPEN","MARK_READ","REFRESH","FILTER"],"settings":{"dir":"rtl"}}$s$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.notifications.inbox.form.v1' AND domain = 'stays' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-feature-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.platform.instant-book-global.v1', $n$رزرو آنی سراسری$n$, $d$رزرو آنی فقط اگر پلتفرم و آگهی فعال باشند$d$,
   $s${"type":"routing","conditions":[{"id":"both","expression":"listingInstantBook == true && platformInstantBookGlobal == true","errorMessage":"رزرو آنی در دسترس نیست"}]}$s$),
  ('stays.rule.listing.instant-book-owner.v1', $n$تغییر رزرو آنی فقط مالک$n$, $d$فقط میزبان آگهی$d$,
   $s${"type":"guard","conditions":[{"id":"owner","expression":"userId == listingHostId","errorMessage":"فقط میزبان می‌تواند رزرو آنی را تغییر دهد"}]}$s$),
  ('stays.rule.calendar.day-price.v1', $n$قیمت روز معتبر$n$, $d$override خالی یا > 0$d$,
   $s${"type":"validation","conditions":[{"id":"price","expression":"useBasePrice == true || overridePrice > 0","errorMessage":"قیمت روز باید مثبت باشد"}]}$s$),
  ('stays.rule.calendar.host-only.v1', $n$تقویم فقط میزبان$n$, $d$مالک آگهی$d$,
   $s${"type":"guard","conditions":[{"id":"owner","expression":"userId == listingHostId","errorMessage":"فقط میزبان تقویم را مدیریت می‌کند"}]}$s$),
  ('stays.rule.booking.party-only.v1', $n$جزئیات رزرو فقط طرفین$n$, $d$مهمان یا میزبان همان رزرو$d$,
   $s${"type":"guard","conditions":[{"id":"party","expression":"userId == guestId || userId == hostId","errorMessage":"دسترسی به این رزرو ندارید"}]}$s$),
  ('stays.rule.cohost.email-required.v1', $n$ایمیل هم‌میزبان$n$, $d$ایمیل معتبر الزامی$d$,
   $s${"type":"validation","conditions":[{"id":"email","expression":"email != '' && email.includes('@')","errorMessage":"ایمیل هم‌میزبان معتبر نیست"}]}$s$),
  ('stays.rule.gift.min-amount.v1', $n$حداقل مبلغ کارت هدیه$n$, $d$حداقل ۱۰۰٬۰۰۰ تومان$d$,
   $s${"type":"validation","conditions":[{"id":"min","expression":"amount >= 100000","errorMessage":"حداقل مبلغ کارت هدیه ۱۰۰٬۰۰۰ تومان است"}]}$s$),
  ('stays.rule.wishlist.share-readonly.v1', $n$لیست اشتراکی فقط‌خواندنی$n$, $d$توکن عمومی ویرایش ندارد$d$,
   $s${"type":"guard","conditions":[{"id":"ro","expression":"shareToken != '' && !canEdit","errorMessage":"این لیست فقط‌خواندنی است"}]}$s$),
  ('stays.rule.platform.admin-only.v1', $n$تنظیمات پلتفرم فقط ادمین$n$, $d$is_admin$d$,
   $s${"type":"guard","conditions":[{"id":"admin","expression":"isAdmin == true","errorMessage":"فقط ادمین می‌تواند تنظیمات پلتفرم را تغییر دهد"}]}$s$),
  ('stays.rule.account.settings-shape.v1', $n$شکل ترجیحات اعلان$n$, $d$email/sms/in_app بولین$d$,
   $s${"type":"validation","conditions":[{"id":"shape","expression":"typeof email == 'boolean' || email == null","errorMessage":"ترجیحات اعلان نامعتبر است"}]}$s$),
  ('stays.rule.host.fee-12.v1', $n$کارمزد ۱۲٪$n$, $d$net = gross * (1 - 0.12)$d$,
   $s${"type":"compute","conditions":[{"id":"fee","expression":"fees == round(gross * 0.12) && net == gross - fees","errorMessage":"محاسبه کارمزد نادرست است"}]}$s$),
  ('stays.rule.currency.irr-only.v1', $n$فقط تومان / IRR$n$, $d$بدون تبدیل ارز$d$,
   $s${"type":"validation","conditions":[{"id":"irr","expression":"currency == 'IRR' || currency == 'TMN' || currency == null","errorMessage":"فقط تومان پشتیبانی می‌شود"}]}$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r WHERE r.key = t.k AND r.domain = 'stays'
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO task_specs (id, key, version, status, name, description, task_type, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, tt, 'stays', s::jsonb, 'seed:stays-feature-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.task.host.dashboard.v1', $n$فرم داشبورد میزبان$n$, $d$خلاصه میزبانی$d$, 'task.form',
   $s${"formKey":"stays.host.dashboard.form.v1","assignedRole":"HOST","decisions":["REFRESH","OPEN"]}$s$),
  ('stays.task.host.calendar-day.v1', $n$فرم روز تقویم$n$, $d$مسدود/قیمت روز$d$, 'task.form',
   $s${"formKey":"stays.host.calendar.day.form.v1","assignedRole":"HOST","decisions":["SAVE","CLEAR_OVERRIDE"]}$s$),
  ('stays.task.host.calendar-save.v1', $n$ذخیره تقویم$n$, $d$PUT listings/:id (blocked_dates, price_overrides)$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id","method":"PUT","continueOnError":true}$s$),
  ('stays.task.booking.detail.v1', $n$فرم جزئیات رزرو$n$, $d$GET bookings/:id$d$, 'task.form',
   $s${"formKey":"stays.booking.detail.form.v1","assignedRole":"GUEST","decisions":["MESSAGE","PAY","CANCEL","APPROVE","REJECT","CHECK_IN","COMPLETE","BACK"]}$s$),
  ('stays.task.booking.load-detail.v1', $n$بارگذاری جزئیات رزرو$n$, $d$GET /bookings/:id$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id","method":"GET","continueOnError":true}$s$),
  ('stays.task.listing.instant-book.v1', $n$فرم رزرو آنی آگهی$n$, $d$toggle listing$d$, 'task.form',
   $s${"formKey":"stays.listing.instant-book.form.v1","assignedRole":"HOST","decisions":["SAVE"]}$s$),
  ('stays.task.platform.instant-book.v1', $n$فرم رزرو آنی پلتفرم$n$, $d$admin toggle$d$, 'task.form',
   $s${"formKey":"stays.platform.instant-book.form.v1","assignedRole":"ADMIN","decisions":["SAVE"]}$s$),
  ('stays.task.platform.save.v1', $n$ذخیره تنظیمات پلتفرم$n$, $d$PUT /extras/platform$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/extras/platform","method":"PUT","continueOnError":true}$s$),
  ('stays.task.messaging.context.v1', $n$زمینه پیام$n$, $d$formKey context$d$, 'task.form',
   $s${"formKey":"stays.messaging.context.form.v1","assignedRole":"GUEST","decisions":["SEND","OPEN_THREAD"]}$s$),
  ('stays.task.messaging.load-context.v1', $n$بارگذاری زمینه گفتگو$n$, $d$GET /messages/listing/:listingId/context$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/messages/listing/:listingId/context","method":"GET","continueOnError":true}$s$),
  ('stays.task.host.trust.v1', $n$فرم اعتماد میزبان$n$, $d$checklist$d$, 'task.form',
   $s${"formKey":"stays.host.trust.form.v1","assignedRole":"HOST","decisions":["REFRESH","OPEN_PROFILE","OPEN_LISTINGS"]}$s$),
  ('stays.task.wishlist.share.v1', $n$فرم اشتراک علاقه‌مندی$n$, $d$generate link$d$, 'task.form',
   $s${"formKey":"stays.wishlist.share.form.v1","assignedRole":"GUEST","decisions":["GENERATE","COPY"]}$s$),
  ('stays.task.wishlist.share-generate.v1', $n$ساخت لینک اشتراک$n$, $d$POST share$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/wishlist/collections/:collectionId/share","method":"POST","continueOnError":true}$s$),
  ('stays.task.wishlist.share-public.v1', $n$مشاهده لیست اشتراکی$n$, $d$GET shared/:token$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/wishlist/shared/:token","method":"GET","continueOnError":true}$s$),
  ('stays.task.help.center.v1', $n$فرم راهنما$n$, $d$help center$d$, 'task.form',
   $s${"formKey":"stays.help.center.form.v1","assignedRole":"GUEST","decisions":["SEARCH","OPEN","BACK"]}$s$),
  ('stays.task.gift.buy.v1', $n$فرم کارت هدیه$n$, $d$gift form$d$, 'task.form',
   $s${"formKey":"stays.gift.cards.form.v1","assignedRole":"GUEST","decisions":["BUY","VIEW_MINE"]}$s$),
  ('stays.task.gift.persist.v1', $n$خرید کارت هدیه دمو$n$, $d$POST extras/gift-cards$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/extras/gift-cards","method":"POST","continueOnError":true}$s$),
  ('stays.task.cohost.invite.v1', $n$فرم دعوت هم‌میزبان$n$, $d$cohost form$d$, 'task.form',
   $s${"formKey":"stays.host.cohost.form.v1","assignedRole":"HOST","decisions":["INVITE","LIST"]}$s$),
  ('stays.task.cohost.persist.v1', $n$ثبت دعوت هم‌میزبان$n$, $d$POST cohost-invites$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/extras/cohost-invites","method":"POST","continueOnError":true}$s$),
  ('stays.task.refer.form.v1', $n$فرم معرفی میزبان$n$, $d$refer form$d$, 'task.form',
   $s${"formKey":"stays.host.refer.form.v1","assignedRole":"HOST","decisions":["COPY","SHARE","REFRESH"]}$s$),
  ('stays.task.refer.load.v1', $n$بارگذاری کد معرفی$n$, $d$GET /extras/refer$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/extras/refer","method":"GET","continueOnError":true}$s$),
  ('stays.task.account.settings-save.v1', $n$ذخیره تنظیمات$n$, $d$PUT /auth/me$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/auth/me","method":"PUT","continueOnError":true}$s$),
  ('stays.task.notifications.prefs.v1', $n$فرم ترجیحات اعلان$n$, $d$prefs form$d$, 'task.form',
   $s${"formKey":"stays.notifications.prefs.form.v1","assignedRole":"GUEST","decisions":["SAVE"]}$s$),
  ('stays.task.payment.demo.v1', $n$فرم پرداخت دمو$n$, $d$IRR only$d$, 'task.form',
   $s${"formKey":"stays.payment.demo.form.v1","assignedRole":"GUEST","decisions":["PAY","CANCEL"]}$s$)
) AS t(k, n, d, tt, s)
WHERE NOT EXISTS (
  SELECT 1 FROM task_specs x WHERE x.key = t.k AND x.domain = 'stays'
    AND x.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM flow_specs WHERE domain = 'stays' AND key IN (
  'stays.host.dashboard.v1',
  'stays.host.calendar.manage.v1',
  'stays.booking.detail.v1',
  'stays.listing.instant-book.v1',
  'stays.platform.instant-book.v1',
  'stays.host.trust.v1',
  'stays.wishlist.share.v1',
  'stays.help.center.v1',
  'stays.gift.cards.v1',
  'stays.host.cohost.v1',
  'stays.host.refer.v1',
  'stays.guest.trips.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES
(
  gen_random_uuid(), 'stays.host.dashboard.v1', 1, 'PUBLISHED',
  $fn$فلو داشبورد میزبان$fn$, $fd$هاب میزبانی — آگهی/رزرو/پیام/درآمد$fd$, 'stays',
  $fs${"key":"stays.host.dashboard.v1","name":"فلو داشبورد میزبان","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_done"],"meta":{"role":"HOST","mfPages":["/stays/host/listings"],"linkedForms":["stays.host.dashboard.form.v1","stays.host.hub.form.v1","stays.host.trust.form.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"dashboard"},"dashboard":{"id":"dashboard","type":"task.form","name":"داشبورد","taskKey":"stays.task.host.dashboard.v1","config":{"formKey":"stays.host.dashboard.form.v1","assignedRole":"HOST","decisions":["REFRESH","OPEN"]},"branches":[{"decision":"REFRESH","target":"dashboard"},{"decision":"OPEN","target":"end_done"}]},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.host.calendar.manage.v1', 1, 'PUBLISHED',
  $fn$فلو مدیریت تقویم میزبان$fn$, $fd$مسدودسازی روز و قیمت سفارشی$fd$, 'stays',
  $fs${"key":"stays.host.calendar.manage.v1","name":"فلو تقویم میزبان","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved"],"meta":{"role":"HOST","mfPages":["/stays/host/listings/:id/calendar"],"linkedForms":["stays.host.calendar.manage.form.v1","stays.host.calendar.day.form.v1"],"ruleSpecKeys":["stays.rule.calendar.host-only.v1","stays.rule.calendar.day-price.v1","stays.rule.currency.irr-only.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_listing"},"load_listing":{"id":"load_listing","type":"task.send","name":"بارگذاری آگهی","config":{"endpoint":"/api/v1/stays/listings/:id","method":"GET","continueOnError":true},"next":"validate_owner"},"validate_owner":{"id":"validate_owner","type":"task.rules","name":"مالک تقویم","config":{"ruleKeys":["stays.rule.calendar.host-only.v1"]},"next":"day_form"},"day_form":{"id":"day_form","type":"task.form","name":"روز تقویم","taskKey":"stays.task.host.calendar-day.v1","config":{"formKey":"stays.host.calendar.day.form.v1","assignedRole":"HOST","decisions":["SAVE","CLEAR_OVERRIDE"]},"branches":[{"decision":"SAVE","target":"validate_price"},{"decision":"CLEAR_OVERRIDE","target":"save_calendar"}]},"validate_price":{"id":"validate_price","type":"task.rules","name":"اعتبار قیمت روز","config":{"ruleKeys":["stays.rule.calendar.day-price.v1","stays.rule.currency.irr-only.v1"]},"next":"save_calendar"},"save_calendar":{"id":"save_calendar","type":"task.send","name":"ذخیره تقویم","taskKey":"stays.task.host.calendar-save.v1","config":{"endpoint":"/api/v1/stays/listings/:id","method":"PUT","continueOnError":true},"next":"end_saved"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان — ذخیره شد"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.booking.detail.v1', 1, 'PUBLISHED',
  $fn$فلو جزئیات رزرو$fn$, $fd$مشاهده رزرو مهمان/میزبان + اقدام$fd$, 'stays',
  $fs${"key":"stays.booking.detail.v1","name":"فلو جزئیات رزرو","description":"چندنقشی مهمان/میزبان","domain":"stays","version":1,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_done","end_messaged"],"meta":{"roles":["GUEST","HOST"],"mfPages":["/stays/trips/:id","/stays/host/bookings/:id"],"linkedForms":["stays.booking.detail.form.v1","stays.messaging.context.form.v1"],"ruleSpecKeys":["stays.rule.booking.party-only.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_booking"},"load_booking":{"id":"load_booking","type":"task.send","name":"بارگذاری رزرو","taskKey":"stays.task.booking.load-detail.v1","config":{"endpoint":"/api/v1/stays/bookings/:id","method":"GET","continueOnError":true},"next":"validate_party"},"validate_party":{"id":"validate_party","type":"task.rules","name":"طرفین رزرو","config":{"ruleKeys":["stays.rule.booking.party-only.v1"]},"next":"detail_form"},"detail_form":{"id":"detail_form","type":"task.form","name":"جزئیات رزرو","taskKey":"stays.task.booking.detail.v1","config":{"formKey":"stays.booking.detail.form.v1","assignedRole":"GUEST","decisions":["MESSAGE","PAY","CANCEL","APPROVE","REJECT","CHECK_IN","COMPLETE","BACK"]},"branches":[{"decision":"MESSAGE","target":"msg_context"},{"decision":"PAY","target":"end_done"},{"decision":"CANCEL","target":"end_done"},{"decision":"APPROVE","target":"end_done"},{"decision":"REJECT","target":"end_done"},{"decision":"CHECK_IN","target":"end_done"},{"decision":"COMPLETE","target":"end_done"},{"decision":"BACK","target":"end_done"}]},"msg_context":{"id":"msg_context","type":"task.form","name":"پیام به طرف مقابل","taskKey":"stays.task.messaging.context.v1","config":{"formKey":"stays.messaging.context.form.v1","assignedRole":"GUEST","decisions":["SEND","OPEN_THREAD"]},"branches":[{"decision":"SEND","target":"end_messaged"},{"decision":"OPEN_THREAD","target":"end_messaged"}]},"end_messaged":{"id":"end_messaged","type":"task.end","name":"پایان — پیام"},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.listing.instant-book.v1', 1, 'PUBLISHED',
  $fn$فلو رزرو آنی آگهی$fn$, $fd$میزبان سوییچ رزرو آنی آگهی را تنظیم می‌کند$fd$, 'stays',
  $fs${"key":"stays.listing.instant-book.v1","name":"فلو رزرو آنی آگهی","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved"],"meta":{"role":"HOST","mfPages":["/stays/host/listings","/stays/host/listings/:id/calendar"],"linkedForms":["stays.listing.instant-book.form.v1"],"ruleSpecKeys":["stays.rule.listing.instant-book-owner.v1","stays.rule.platform.instant-book-global.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_platform"},"load_platform":{"id":"load_platform","type":"task.send","name":"وضعیت پلتفرم","config":{"endpoint":"/api/v1/stays/extras/platform","method":"GET","continueOnError":true},"next":"ib_form"},"ib_form":{"id":"ib_form","type":"task.form","name":"رزرو آنی آگهی","taskKey":"stays.task.listing.instant-book.v1","config":{"formKey":"stays.listing.instant-book.form.v1","assignedRole":"HOST","decisions":["SAVE"]},"branches":[{"decision":"SAVE","target":"validate_owner"}]},"validate_owner":{"id":"validate_owner","type":"task.rules","name":"مالک آگهی","config":{"ruleKeys":["stays.rule.listing.instant-book-owner.v1"]},"next":"save_listing"},"save_listing":{"id":"save_listing","type":"task.send","name":"ذخیره آگهی","config":{"endpoint":"/api/v1/stays/listings/:id","method":"PUT","continueOnError":true},"next":"end_saved"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.platform.instant-book.v1', 1, 'PUBLISHED',
  $fn$فلو رزرو آنی پلتفرم$fn$, $fd$ادمین سوییچ سراسری$fd$, 'stays',
  $fs${"key":"stays.platform.instant-book.v1","name":"فلو رزرو آنی پلتفرم","description":"تک‌نقشی ادمین","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved"],"meta":{"role":"ADMIN","mfPages":["/stays/account/settings"],"linkedForms":["stays.platform.instant-book.form.v1"],"ruleSpecKeys":["stays.rule.platform.admin-only.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"validate_admin"},"validate_admin":{"id":"validate_admin","type":"task.rules","name":"ادمین","config":{"ruleKeys":["stays.rule.platform.admin-only.v1"]},"next":"plat_form"},"plat_form":{"id":"plat_form","type":"task.form","name":"سوییچ پلتفرم","taskKey":"stays.task.platform.instant-book.v1","config":{"formKey":"stays.platform.instant-book.form.v1","assignedRole":"ADMIN","decisions":["SAVE"]},"branches":[{"decision":"SAVE","target":"save_platform"}]},"save_platform":{"id":"save_platform","type":"task.send","name":"ذخیره","taskKey":"stays.task.platform.save.v1","config":{"endpoint":"/api/v1/stays/extras/platform","method":"PUT","continueOnError":true},"next":"end_saved"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.host.trust.v1', 1, 'PUBLISHED',
  $fn$فلو اعتماد میزبان$fn$, $fd$چک‌لیست اعتماد و نرخ پاسخ$fd$, 'stays',
  $fs${"key":"stays.host.trust.v1","name":"فلو اعتماد میزبان","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_done"],"meta":{"role":"HOST","mfPages":["/stays/host/listings","/stays/host/:id"],"linkedForms":["stays.host.trust.form.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_host"},"load_host":{"id":"load_host","type":"task.send","name":"پروفایل میزبان","config":{"endpoint":"/api/v1/stays/hosts/:id","method":"GET","continueOnError":true},"next":"trust_form"},"trust_form":{"id":"trust_form","type":"task.form","name":"چک‌لیست اعتماد","taskKey":"stays.task.host.trust.v1","config":{"formKey":"stays.host.trust.form.v1","assignedRole":"HOST","decisions":["REFRESH","OPEN_PROFILE","OPEN_LISTINGS"]},"branches":[{"decision":"REFRESH","target":"load_host"},{"decision":"OPEN_PROFILE","target":"end_done"},{"decision":"OPEN_LISTINGS","target":"end_done"}]},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.wishlist.share.v1', 1, 'PUBLISHED',
  $fn$فلو اشتراک علاقه‌مندی$fn$, $fd$لینک عمومی فقط‌خواندنی$fd$, 'stays',
  $fs${"key":"stays.wishlist.share.v1","name":"فلو اشتراک علاقه‌مندی","description":"تک‌نقشی مهمان + مشاهده عمومی","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_shared","end_viewed"],"meta":{"role":"GUEST","mfPages":["/stays/wishlist/:collectionId","/stays/wishlist/shared/:token"],"linkedForms":["stays.wishlist.share.form.v1","stays.wishlist.share.public.form.v1"],"ruleSpecKeys":["stays.rule.wishlist.share-readonly.v1","stays.rule.wishlist.owner-only.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"share_form"},"share_form":{"id":"share_form","type":"task.form","name":"اشتراک","taskKey":"stays.task.wishlist.share.v1","config":{"formKey":"stays.wishlist.share.form.v1","assignedRole":"GUEST","decisions":["GENERATE","COPY"]},"branches":[{"decision":"GENERATE","target":"validate_owner"},{"decision":"COPY","target":"end_shared"}]},"validate_owner":{"id":"validate_owner","type":"task.rules","name":"مالک لیست","config":{"ruleKeys":["stays.rule.wishlist.owner-only.v1"]},"next":"generate_link"},"generate_link":{"id":"generate_link","type":"task.send","name":"ساخت لینک","taskKey":"stays.task.wishlist.share-generate.v1","config":{"endpoint":"/api/v1/stays/wishlist/collections/:collectionId/share","method":"POST","continueOnError":true},"next":"end_shared"},"end_shared":{"id":"end_shared","type":"task.end","name":"پایان — لینک آماده"},"public_load":{"id":"public_load","type":"task.send","name":"بارگذاری عمومی","taskKey":"stays.task.wishlist.share-public.v1","config":{"endpoint":"/api/v1/stays/wishlist/shared/:token","method":"GET","continueOnError":true},"next":"public_form"},"public_form":{"id":"public_form","type":"task.form","name":"لیست عمومی","config":{"formKey":"stays.wishlist.share.public.form.v1","assignedRole":"GUEST","decisions":["VIEW","OPEN_LISTING"]},"branches":[{"decision":"VIEW","target":"end_viewed"},{"decision":"OPEN_LISTING","target":"end_viewed"}]},"end_viewed":{"id":"end_viewed","type":"task.end","name":"پایان — مشاهده عمومی"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.help.center.v1', 1, 'PUBLISHED',
  $fn$فلو مرکز راهنما$fn$, $fd$دسته‌ها و مقالات راهنما$fd$, 'stays',
  $fs${"key":"stays.help.center.v1","name":"فلو راهنما","description":"تک‌نقشی","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_done"],"meta":{"roles":["GUEST","HOST"],"mfPages":["/stays/help"],"linkedForms":["stays.help.center.form.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"help_form"},"help_form":{"id":"help_form","type":"task.form","name":"راهنما","taskKey":"stays.task.help.center.v1","config":{"formKey":"stays.help.center.form.v1","assignedRole":"GUEST","decisions":["SEARCH","OPEN","BACK"]},"branches":[{"decision":"SEARCH","target":"help_form"},{"decision":"OPEN","target":"end_done"},{"decision":"BACK","target":"end_done"}]},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.gift.cards.v1', 1, 'PUBLISHED',
  $fn$فلو کارت هدیه$fn$, $fd$خرید دمو کارت هدیه به تومان$fd$, 'stays',
  $fs${"key":"stays.gift.cards.v1","name":"فلو کارت هدیه","description":"تک‌نقشی مهمان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_bought","end_viewed"],"meta":{"role":"GUEST","mfPages":["/stays/gift-cards"],"linkedForms":["stays.gift.cards.form.v1"],"ruleSpecKeys":["stays.rule.gift.min-amount.v1","stays.rule.currency.irr-only.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"gift_form"},"gift_form":{"id":"gift_form","type":"task.form","name":"کارت هدیه","taskKey":"stays.task.gift.buy.v1","config":{"formKey":"stays.gift.cards.form.v1","assignedRole":"GUEST","decisions":["BUY","VIEW_MINE"]},"branches":[{"decision":"BUY","target":"validate_amount"},{"decision":"VIEW_MINE","target":"end_viewed"}]},"validate_amount":{"id":"validate_amount","type":"task.rules","name":"حداقل مبلغ","config":{"ruleKeys":["stays.rule.gift.min-amount.v1","stays.rule.currency.irr-only.v1"]},"next":"persist_gift"},"persist_gift":{"id":"persist_gift","type":"task.send","name":"ثبت دمو","taskKey":"stays.task.gift.persist.v1","config":{"endpoint":"/api/v1/stays/extras/gift-cards","method":"POST","continueOnError":true},"next":"end_bought"},"end_bought":{"id":"end_bought","type":"task.end","name":"پایان — خرید دمو"},"end_viewed":{"id":"end_viewed","type":"task.end","name":"پایان — لیست من"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.host.cohost.v1', 1, 'PUBLISHED',
  $fn$فلو دعوت هم‌میزبان$fn$, $fd$دعوت با ایمیل و نقش$fd$, 'stays',
  $fs${"key":"stays.host.cohost.v1","name":"فلو هم‌میزبان","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_invited","end_listed"],"meta":{"role":"HOST","mfPages":["/stays/host/cohost"],"linkedForms":["stays.host.cohost.form.v1"],"ruleSpecKeys":["stays.rule.cohost.email-required.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"cohost_form"},"cohost_form":{"id":"cohost_form","type":"task.form","name":"دعوت هم‌میزبان","taskKey":"stays.task.cohost.invite.v1","config":{"formKey":"stays.host.cohost.form.v1","assignedRole":"HOST","decisions":["INVITE","LIST"]},"branches":[{"decision":"INVITE","target":"validate_email"},{"decision":"LIST","target":"end_listed"}]},"validate_email":{"id":"validate_email","type":"task.rules","name":"ایمیل","config":{"ruleKeys":["stays.rule.cohost.email-required.v1"]},"next":"persist_invite"},"persist_invite":{"id":"persist_invite","type":"task.send","name":"ثبت دعوت","taskKey":"stays.task.cohost.persist.v1","config":{"endpoint":"/api/v1/stays/extras/cohost-invites","method":"POST","continueOnError":true},"next":"end_invited"},"end_invited":{"id":"end_invited","type":"task.end","name":"پایان — دعوت شد"},"end_listed":{"id":"end_listed","type":"task.end","name":"پایان — لیست"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.host.refer.v1', 1, 'PUBLISHED',
  $fn$فلو معرفی میزبان$fn$, $fd$کد و لینک دعوت$fd$, 'stays',
  $fs${"key":"stays.host.refer.v1","name":"فلو معرفی میزبان","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_done"],"meta":{"role":"HOST","mfPages":["/stays/host/refer"],"linkedForms":["stays.host.refer.form.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_refer"},"load_refer":{"id":"load_refer","type":"task.send","name":"بارگذاری کد","taskKey":"stays.task.refer.load.v1","config":{"endpoint":"/api/v1/stays/extras/refer","method":"GET","continueOnError":true},"next":"refer_form"},"refer_form":{"id":"refer_form","type":"task.form","name":"معرفی","taskKey":"stays.task.refer.form.v1","config":{"formKey":"stays.host.refer.form.v1","assignedRole":"HOST","decisions":["COPY","SHARE","REFRESH"]},"branches":[{"decision":"COPY","target":"end_done"},{"decision":"SHARE","target":"end_done"},{"decision":"REFRESH","target":"load_refer"}]},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
),
(
  gen_random_uuid(), 'stays.guest.trips.v1', 1, 'PUBLISHED',
  $fn$فلو سفرهای مهمان$fn$, $fd$تب‌ها + جزئیات رزرو$fd$, 'stays',
  $fs${"key":"stays.guest.trips.v1","name":"فلو سفرها","description":"تک‌نقشی مهمان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_done"],"meta":{"role":"GUEST","mfPages":["/stays/trips","/stays/trips/:id"],"linkedForms":["stays.trips.tabs.form.v1","stays.booking.detail.form.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"tabs"},"tabs":{"id":"tabs","type":"task.form","name":"تب سفرها","config":{"formKey":"stays.trips.tabs.form.v1","assignedRole":"GUEST","decisions":["VIEW"]},"branches":[{"decision":"VIEW","target":"open_detail"}]},"open_detail":{"id":"open_detail","type":"task.form","name":"جزئیات سفر","config":{"formKey":"stays.booking.detail.form.v1","assignedRole":"GUEST","decisions":["MESSAGE","PAY","CANCEL","BACK"]},"branches":[{"decision":"MESSAGE","target":"end_done"},{"decision":"PAY","target":"end_done"},{"decision":"CANCEL","target":"end_done"},{"decision":"BACK","target":"tabs"}]},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-feature-complete', NOW(), NOW(), (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(
        spec,
        '{nodes,validate_settings}',
        '{"id":"validate_settings","type":"task.rules","name":"اعتبار ترجیحات","config":{"ruleKeys":["stays.rule.account.settings-shape.v1"]},"next":"save_settings"}'::jsonb,
        true
      ),
      '{nodes,save_settings}',
      '{"id":"save_settings","type":"task.send","name":"ذخیره پروفایل","taskKey":"stays.task.account.settings-save.v1","config":{"endpoint":"/api/v1/stays/auth/me","method":"PUT","continueOnError":true},"next":"end_saved"}'::jsonb,
      true
    ),
    '{nodes,settings_form,branches}',
    '[{"decision":"SAVE","target":"validate_settings"}]'::jsonb,
    true
  ),
  '{meta,linkedForms}',
  '["stays.account.settings.form.v1","stays.notifications.prefs.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.account.settings.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) || '["stays.notifications.prefs.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.notifications.inbox.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      spec,
      '{nodes,validate_fee}',
      '{"id":"validate_fee","type":"task.rules","name":"کارمزد ۱۲٪","config":{"ruleKeys":["stays.rule.host.fee-12.v1","stays.rule.currency.irr-only.v1"]},"next":"end_viewed"}'::jsonb,
      true
    ),
    '{nodes,earnings_form,branches}',
    '[{"decision":"REFRESH","target":"validate_fee"}]'::jsonb,
    true
  ),
  '{meta,ruleSpecKeys}',
  '["stays.rule.host.fee-12.v1","stays.rule.currency.irr-only.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.host.earnings.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) || '["stays.wishlist.share.form.v1","stays.wishlist.share.public.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.wishlist.lifecycle.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      spec,
      '{nodes,route_instant,config}',
      '{"conditions":[{"condition":"listingInstantBook == true && platformInstantBookGlobal == true","next":"race_check"}],"default":"host_decision"}'::jsonb,
      true
    ),
    '{meta,ruleSpecKeys}',
    COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) || '["stays.rule.platform.instant-book-global.v1","stays.rule.booking.party-only.v1","stays.rule.currency.irr-only.v1"]'::jsonb,
    true
  ),
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) || '["stays.payment.demo.form.v1","stays.booking.detail.form.v1","stays.messaging.context.form.v1","stays.listing.instant-book.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    spec,
    '{nodes,load_context}',
    '{"id":"load_context","type":"task.send","name":"زمینه گفتگو","taskKey":"stays.task.messaging.load-context.v1","config":{"endpoint":"/api/v1/stays/messages/listing/:listingId/context","method":"GET","continueOnError":true},"next":"guest_message"}'::jsonb,
    true
  ),
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) || '["stays.messaging.context.form.v1","stays.header.inbox.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.messaging.inquiry.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) || '["stays.listing.instant-book.form.v1","stays.host.calendar.manage.form.v1","stays.host.dashboard.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.edit.v1' AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
