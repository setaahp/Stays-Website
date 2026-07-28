-- Seed: Stays coverage gaps — فرم/فلو/قانون برای فیچرهای ناقص در استودیو
-- پیش‌نیاز: 03 + 04 + 05
-- اجرا: npm run sandbox:seed
-- دامنه: فقط stays (assessment) — بدون تغییر general

BEGIN;

-- ═══════════════════════════════════════════════════════════
-- 1) Form specs ناقص
-- ═══════════════════════════════════════════════════════════
DELETE FROM form_specs WHERE domain = 'stays' AND key IN (
  'stays.wishlist.collection.pick.form.v1',
  'stays.wishlist.collection.create.form.v1',
  'stays.listing.photo-tour.form.v1',
  'stays.search.destinations.form.v1',
  'stays.booking.payment.form.v1',
  'stays.account.languages.form.v1',
  'stays.notifications.inbox.form.v1',
  'stays.account.settings.form.v1',
  'stays.listing.edit.form.v1',
  'stays.host.earnings.form.v1',
  'stays.booking.checkin.form.v1',
  'stays.booking.complete.form.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.wishlist.collection.pick.form.v1',
   $n$ذخیره در علاقه‌مندی$n$,
   $d$انتخاب لیست موجود برای ذخیره آگهی$d$,
   $s${"sections":[{"id":"pick","title":"لیست علاقه‌مندی","columns":1,"fields":[{"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},{"id":"collectionId","type":"select","label":"لیست","required":true}]}],"decisions":["SAVE","CREATE_NEW"],"settings":{"dir":"rtl"}}$s$),
  ('stays.wishlist.collection.create.form.v1',
   $n$ساخت لیست علاقه‌مندی$n$,
   $d$نام لیست جدید$d$,
   $s${"sections":[{"id":"create","title":"لیست تازه","columns":1,"fields":[{"id":"name","type":"text","label":"نام لیست","required":true,"minLength":2,"help":"مثلاً سفر شمال"},{"id":"listingId","type":"text","label":"آگهی (اختیاری برای ذخیره فوری)","required":false,"dir":"ltr"}]}],"decisions":["CREATE","CANCEL"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.photo-tour.form.v1',
   $n$گشت‌وگذار عکس‌ها$n$,
   $d$مشاهده گالری کامل آگهی$d$,
   $s${"sections":[{"id":"tour","title":"گالری","columns":1,"fields":[{"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},{"id":"photoIndex","type":"number","label":"شاخص عکس","min":0},{"id":"photosCount","type":"number","label":"تعداد عکس","readOnly":true}]}],"decisions":["CLOSE","NEXT","PREV"],"settings":{"dir":"rtl"}}$s$),
  ('stays.search.destinations.form.v1',
   $n$پیشنهاد مقصد$n$,
   $d$جستجوی شهر / مقصد محبوب$d$,
   $s${"sections":[{"id":"dest","title":"مقصد","columns":1,"fields":[{"id":"query","type":"text","label":"جستجوی شهر","required":false},{"id":"city","type":"select","label":"انتخاب از پیشنهادها","required":false}]}],"decisions":["SELECT","CLEAR"],"settings":{"dir":"rtl"}}$s$),
  ('stays.booking.payment.form.v1',
   $n$پرداخت رزرو (دمو)$n$,
   $d$پرداخت پس از تأیید میزبان$d$,
   $s${"sections":[{"id":"pay","title":"پرداخت","columns":1,"fields":[{"id":"bookingId","type":"text","label":"رزرو","readOnly":true,"dir":"ltr"},{"id":"amount","type":"number","label":"مبلغ","readOnly":true,"min":0},{"id":"method","type":"select","label":"روش پرداخت","required":true,"options":[{"value":"demo_card","label":"کارت دمو"},{"value":"demo_wallet","label":"کیف پول دمو"}]}]}],"decisions":["PAY","CANCEL"],"settings":{"dir":"rtl"}}$s$),
  ('stays.account.languages.form.v1',
   $n$زبان رابط$n$,
   $d$انتخاب فارسی یا انگلیسی$d$,
   $s${"sections":[{"id":"lang","title":"زبان","columns":1,"fields":[{"id":"locale","type":"select","label":"زبان","required":true,"options":[{"value":"fa","label":"فارسی"},{"value":"en","label":"English"}]}]}],"decisions":["APPLY"],"settings":{"dir":"rtl"}}$s$),
  ('stays.notifications.inbox.form.v1',
   $n$صندوق اعلان‌ها$n$,
   $d$مشاهده و خواندن اعلان‌ها$d$,
   $s${"sections":[{"id":"inbox","title":"اعلان‌ها","columns":1,"fields":[{"id":"notificationId","type":"select","label":"اعلان","required":false},{"id":"markAllRead","type":"checkbox","label":"همه را خوانده علامت بزن"}]}],"decisions":["OPEN","MARK_READ","REFRESH"],"settings":{"dir":"rtl"}}$s$),
  ('stays.account.settings.form.v1',
   $n$تنظیمات حساب$n$,
   $d$ترجیحات و امنیت پایه$d$,
   $s${"sections":[{"id":"settings","title":"تنظیمات","columns":1,"fields":[{"id":"emailNotify","type":"checkbox","label":"اعلان ایمیلی"},{"id":"smsNotify","type":"checkbox","label":"اعلان پیامکی"},{"id":"marketingOptIn","type":"checkbox","label":"پیام‌های بازاریابی"}]}],"decisions":["SAVE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.listing.edit.form.v1',
   $n$ویرایش آگهی$n$,
   $d$به‌روزرسانی عنوان، قیمت و وضعیت انتشار$d$,
   $s${"sections":[{"id":"edit","title":"ویرایش","columns":2,"fields":[{"id":"listingId","type":"text","label":"شناسه","readOnly":true,"dir":"ltr"},{"id":"title","type":"text","label":"عنوان","required":true,"width":"full"},{"id":"pricePerNight","type":"number","label":"قیمت","required":true,"min":1},{"id":"status","type":"select","label":"وضعیت","required":true,"options":[{"value":"draft","label":"پیش‌نویس"},{"value":"published","label":"منتشر"},{"value":"archived","label":"آرشیو"}]}]}],"decisions":["SAVE","UNPUBLISH","DELETE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.earnings.form.v1',
   $n$گزارش درآمد میزبان$n$,
   $d$خلاصه مالی دمو$d$,
   $s${"sections":[{"id":"earn","title":"درآمد","columns":2,"fields":[{"id":"period","type":"select","label":"بازه","required":true,"options":[{"value":"30d","label":"۳۰ روز"},{"value":"90d","label":"۹۰ روز"},{"value":"year","label":"سال"}]},{"id":"gross","type":"number","label":"ناخالص","readOnly":true},{"id":"fees","type":"number","label":"کارمزد","readOnly":true},{"id":"net","type":"number","label":"خالص","readOnly":true}]}],"decisions":["REFRESH"],"settings":{"dir":"rtl"}}$s$),
  ('stays.booking.checkin.form.v1',
   $n$ورود به اقامت (Check-in)$n$,
   $d$تغییر وضعیت به in_stay$d$,
   $s${"sections":[{"id":"checkin","title":"ورود","columns":1,"fields":[{"id":"bookingId","type":"text","label":"رزرو","readOnly":true,"dir":"ltr"},{"id":"confirmArrival","type":"checkbox","label":"ورود مهمان تأیید می‌شود","required":true}]}],"decisions":["CHECK_IN"],"settings":{"dir":"rtl"}}$s$),
  ('stays.booking.complete.form.v1',
   $n$اتمام اقامت$n$,
   $d$تغییر وضعیت به completed برای باز شدن نظر$d$,
   $s${"sections":[{"id":"complete","title":"اتمام","columns":1,"fields":[{"id":"bookingId","type":"text","label":"رزرو","readOnly":true,"dir":"ltr"},{"id":"confirmCheckout","type":"checkbox","label":"خروج انجام شد","required":true}]}],"decisions":["COMPLETE"],"settings":{"dir":"rtl"}}$s$)
) AS t(k, n, d, s);

-- ═══════════════════════════════════════════════════════════
-- 2) Rules
-- ═══════════════════════════════════════════════════════════
INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.wishlist.name-required.v1', $n$نام لیست الزامی$n$, $d$لیست علاقه‌مندی باید نام معتبر داشته باشد$d$,
   $s${"type":"validation","conditions":[{"id":"name","expression":"name.length >= 2","errorMessage":"نام لیست حداقل ۲ نویسه باشد"}]}$s$),
  ('stays.rule.wishlist.owner-only.v1', $n$فقط مالک لیست$n$, $d$فقط صاحب لیست می‌تواند تغییر دهد$d$,
   $s${"type":"guard","conditions":[{"id":"owner","expression":"userId == collectionOwnerId","errorMessage":"اجازه دسترسی به این لیست را نداری"}]}$s$),
  ('stays.rule.listing.edit-owner-only.v1', $n$ویرایش فقط توسط میزبان$n$, $d$فقط مالک آگهی$d$,
   $s${"type":"guard","conditions":[{"id":"owner","expression":"userId == listingHostId","errorMessage":"فقط میزبان می‌تواند آگهی را ویرایش کند"}]}$s$),
  ('stays.rule.account.locale-valid.v1', $n$زبان مجاز$n$, $d$فقط fa یا en$d$,
   $s${"type":"validation","conditions":[{"id":"locale","expression":"locale == 'fa' || locale == 'en'","errorMessage":"زبان باید فارسی یا انگلیسی باشد"}]}$s$),
  ('stays.rule.booking.payment-amount.v1', $n$مبلغ پرداخت$n$, $d$مبلغ باید مثبت باشد$d$,
   $s${"type":"validation","conditions":[{"id":"amount","expression":"amount > 0","errorMessage":"مبلغ پرداخت نامعتبر است"}]}$s$),
  ('stays.rule.booking.pay-when-confirmed.v1', $n$پرداخت فقط بعد از تأیید$n$, $d$وضعیت باید confirmed باشد$d$,
   $s${"type":"guard","conditions":[{"id":"status","expression":"bookingStatus == 'confirmed'","errorMessage":"پرداخت فقط پس از تأیید رزرو ممکن است"}]}$s$),
  ('stays.rule.notifications.mark-own.v1', $n$خواندن اعلان خود$n$, $d$فقط اعلان‌های کاربر$d$,
   $s${"type":"guard","conditions":[{"id":"own","expression":"userId == notificationUserId","errorMessage":"این اعلان مال تو نیست"}]}$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r WHERE r.key = t.k AND r.domain = 'stays'
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ═══════════════════════════════════════════════════════════
-- 3) Task specs
-- ═══════════════════════════════════════════════════════════
INSERT INTO task_specs (id, key, version, status, name, description, task_type, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, tt, 'stays', s::jsonb, 'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.task.wishlist.pick.v1', $n$انتخاب لیست$n$, $d$formKey pick$d$, 'task.form',
   $s${"formKey":"stays.wishlist.collection.pick.form.v1","assignedRole":"GUEST","decisions":["SAVE","CREATE_NEW"]}$s$),
  ('stays.task.wishlist.create.v1', $n$ساخت لیست$n$, $d$formKey create$d$, 'task.form',
   $s${"formKey":"stays.wishlist.collection.create.form.v1","assignedRole":"GUEST","decisions":["CREATE","CANCEL"]}$s$),
  ('stays.task.wishlist.save-item.v1', $n$ذخیره آیتم$n$, $d$POST wishlist item$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/wishlist/collections/:id/items","method":"POST","continueOnError":true}$s$),
  ('stays.task.search.destinations.v1', $n$پیشنهاد مقصد$n$, $d$GET destinations/suggest$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/destinations/suggest","method":"GET","continueOnError":true}$s$),
  ('stays.task.listing.photo-tour.v1', $n$گالری عکس$n$, $d$formKey photo-tour$d$, 'task.form',
   $s${"formKey":"stays.listing.photo-tour.form.v1","assignedRole":"GUEST","decisions":["CLOSE","NEXT","PREV"]}$s$),
  ('stays.task.booking.payment-form.v1', $n$فرم پرداخت$n$, $d$formKey payment$d$, 'task.form',
   $s${"formKey":"stays.booking.payment.form.v1","assignedRole":"GUEST","decisions":["PAY","CANCEL"]}$s$),
  ('stays.task.account.languages.v1', $n$انتخاب زبان$n$, $d$formKey languages$d$, 'task.form',
   $s${"formKey":"stays.account.languages.form.v1","assignedRole":"GUEST","decisions":["APPLY"]}$s$),
  ('stays.task.notifications.inbox.v1', $n$صندوق اعلان$n$, $d$formKey inbox$d$, 'task.form',
   $s${"formKey":"stays.notifications.inbox.form.v1","assignedRole":"GUEST","decisions":["OPEN","MARK_READ","REFRESH"]}$s$),
  ('stays.task.listing.edit.v1', $n$فرم ویرایش آگهی$n$, $d$formKey edit$d$, 'task.form',
   $s${"formKey":"stays.listing.edit.form.v1","assignedRole":"HOST","decisions":["SAVE","UNPUBLISH","DELETE"]}$s$),
  ('stays.task.listing.update.v1', $n$ذخیره ویرایش$n$, $d$PUT listings/:id$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id","method":"PUT","continueOnError":true}$s$),
  ('stays.task.host.earnings.v1', $n$گزارش درآمد$n$, $d$formKey earnings$d$, 'task.form',
   $s${"formKey":"stays.host.earnings.form.v1","assignedRole":"HOST","decisions":["REFRESH"]}$s$),
  ('stays.task.booking.checkin-form.v1', $n$فرم check-in$n$, $d$formKey checkin$d$, 'task.form',
   $s${"formKey":"stays.booking.checkin.form.v1","assignedRole":"HOST","decisions":["CHECK_IN"]}$s$),
  ('stays.task.booking.complete-form.v1', $n$فرم complete$n$, $d$formKey complete$d$, 'task.form',
   $s${"formKey":"stays.booking.complete.form.v1","assignedRole":"HOST","decisions":["COMPLETE"]}$s$)
) AS t(k, n, d, tt, s)
WHERE NOT EXISTS (
  SELECT 1 FROM task_specs x WHERE x.key = t.k AND x.domain = 'stays'
    AND x.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ═══════════════════════════════════════════════════════════
-- 4) Flow specs جدید
-- ═══════════════════════════════════════════════════════════
DELETE FROM flow_specs WHERE domain = 'stays' AND key IN (
  'stays.wishlist.lifecycle.v1',
  'stays.account.languages.v1',
  'stays.notifications.inbox.v1',
  'stays.listing.edit.v1',
  'stays.host.earnings.v1',
  'stays.account.settings.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- Wishlist
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.wishlist.lifecycle.v1', 1, 'PUBLISHED',
  $fn$فلو علاقه‌مندی‌ها$fn$,
  $fd$انتخاب/ساخت لیست → ذخیره آگهی$fd$,
  'stays',
  $fs${"key":"stays.wishlist.lifecycle.v1","name":"فلو علاقه‌مندی","description":"تک‌نقشی مهمان — Wishlist","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved","end_cancelled"],"meta":{"role":"GUEST","mfPages":["/stays/wishlist","/stays/"],"ruleSpecKeys":["stays.rule.wishlist.name-required.v1","stays.rule.wishlist.owner-only.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"pick_collection"},"pick_collection":{"id":"pick_collection","type":"task.form","name":"انتخاب لیست","config":{"formKey":"stays.wishlist.collection.pick.form.v1","assignedRole":"GUEST","decisions":["SAVE","CREATE_NEW"]},"branches":[{"decision":"SAVE","target":"validate_owner"},{"decision":"CREATE_NEW","target":"create_collection"}]},"create_collection":{"id":"create_collection","type":"task.form","name":"ساخت لیست","config":{"formKey":"stays.wishlist.collection.create.form.v1","assignedRole":"GUEST","decisions":["CREATE","CANCEL"]},"branches":[{"decision":"CREATE","target":"validate_name"},{"decision":"CANCEL","target":"end_cancelled"}]},"validate_name":{"id":"validate_name","type":"task.rules","name":"اعتبار نام","config":{"ruleKeys":["stays.rule.wishlist.name-required.v1"]},"next":"persist_collection"},"persist_collection":{"id":"persist_collection","type":"task.send","name":"ایجاد لیست","config":{"endpoint":"/api/v1/stays/wishlist/collections","method":"POST","continueOnError":true},"next":"save_item"},"validate_owner":{"id":"validate_owner","type":"task.rules","name":"مالک لیست","config":{"ruleKeys":["stays.rule.wishlist.owner-only.v1"]},"next":"save_item"},"save_item":{"id":"save_item","type":"task.send","name":"ذخیره آگهی در لیست","config":{"endpoint":"/api/v1/stays/wishlist/collections/:id/items","method":"POST","continueOnError":true},"next":"end_saved"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان — ذخیره شد"},"end_cancelled":{"id":"end_cancelled","type":"task.end","name":"پایان — انصراف"}}}$fs$::jsonb,
  'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Languages
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.account.languages.v1', 1, 'PUBLISHED',
  $fn$فلو زبان رابط$fn$,
  $fd$انتخاب fa/en و اعمال در UI$fd$,
  'stays',
  $fs${"key":"stays.account.languages.v1","name":"فلو زبان","description":"تک‌نقشی — ترجیح زبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_applied"],"meta":{"roles":["GUEST","HOST"],"mfPages":["/stays/account/languages"],"ruleSpecKeys":["stays.rule.account.locale-valid.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"choose_locale"},"choose_locale":{"id":"choose_locale","type":"task.form","name":"انتخاب زبان","config":{"formKey":"stays.account.languages.form.v1","assignedRole":"GUEST","decisions":["APPLY"]},"branches":[{"decision":"APPLY","target":"validate_locale"}]},"validate_locale":{"id":"validate_locale","type":"task.rules","name":"اعتبار زبان","config":{"ruleKeys":["stays.rule.account.locale-valid.v1"]},"next":"end_applied"},"end_applied":{"id":"end_applied","type":"task.end","name":"پایان — زبان اعمال شد"}}}$fs$::jsonb,
  'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Notifications inbox
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.notifications.inbox.v1', 1, 'PUBLISHED',
  $fn$فلو صندوق اعلان‌ها$fn$,
  $fd$بارگذاری اعلان‌ها → مشاهده → علامت خوانده$fd$,
  'stays',
  $fs${"key":"stays.notifications.inbox.v1","name":"فلو اعلان‌ها","description":"تک‌نقشی — inbox","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_done"],"meta":{"roles":["GUEST","HOST"],"mfPages":["/stays/notifications"],"ruleSpecKeys":["stays.rule.notifications.mark-own.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_inbox"},"load_inbox":{"id":"load_inbox","type":"task.send","name":"بارگذاری اعلان‌ها","config":{"endpoint":"/api/v1/stays/notifications/mine","method":"GET","continueOnError":true},"next":"inbox_form"},"inbox_form":{"id":"inbox_form","type":"task.form","name":"صندوق اعلان","config":{"formKey":"stays.notifications.inbox.form.v1","assignedRole":"GUEST","decisions":["OPEN","MARK_READ","REFRESH"]},"branches":[{"decision":"REFRESH","target":"load_inbox"},{"decision":"MARK_READ","target":"validate_own"},{"decision":"OPEN","target":"end_done"}]},"validate_own":{"id":"validate_own","type":"task.rules","name":"مالک اعلان","config":{"ruleKeys":["stays.rule.notifications.mark-own.v1"]},"next":"mark_read"},"mark_read":{"id":"mark_read","type":"task.send","name":"علامت خوانده","config":{"endpoint":"/api/v1/stays/notifications/:id/read","method":"POST","continueOnError":true},"next":"load_inbox"},"end_done":{"id":"end_done","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Listing edit
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.listing.edit.v1', 1, 'PUBLISHED',
  $fn$فلو ویرایش آگهی$fn$,
  $fd$میزبان آگهی موجود را ویرایش/لغو انتشار می‌کند$fd$,
  'stays',
  $fs${"key":"stays.listing.edit.v1","name":"فلو ویرایش آگهی","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved","end_deleted"],"meta":{"role":"HOST","mfPages":["/stays/host/listings"],"ruleSpecKeys":["stays.rule.listing.edit-owner-only.v1","stays.rule.listing.publish-fields.v1"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"load_listing"},"load_listing":{"id":"load_listing","type":"task.send","name":"بارگذاری آگهی","config":{"endpoint":"/api/v1/stays/listings/:id","method":"GET","continueOnError":true},"next":"validate_owner"},"validate_owner":{"id":"validate_owner","type":"task.rules","name":"مالک آگهی","config":{"ruleKeys":["stays.rule.listing.edit-owner-only.v1"]},"next":"edit_form"},"edit_form":{"id":"edit_form","type":"task.form","name":"ویرایش","config":{"formKey":"stays.listing.edit.form.v1","assignedRole":"HOST","decisions":["SAVE","UNPUBLISH","DELETE"]},"branches":[{"decision":"SAVE","target":"validate_fields"},{"decision":"UNPUBLISH","target":"save_update"},{"decision":"DELETE","target":"delete_listing"}]},"validate_fields":{"id":"validate_fields","type":"task.rules","name":"اعتبار فیلدها","config":{"ruleKeys":["stays.rule.listing.publish-fields.v1"]},"next":"save_update"},"save_update":{"id":"save_update","type":"task.send","name":"ذخیره","config":{"endpoint":"/api/v1/stays/listings/:id","method":"PUT","continueOnError":true},"next":"end_saved"},"delete_listing":{"id":"delete_listing","type":"task.send","name":"حذف","config":{"endpoint":"/api/v1/stays/listings/:id","method":"DELETE","continueOnError":true},"next":"end_deleted"},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان — ذخیره شد"},"end_deleted":{"id":"end_deleted","type":"task.end","name":"پایان — حذف شد"}}}$fs$::jsonb,
  'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Host earnings
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.host.earnings.v1', 1, 'PUBLISHED',
  $fn$فلو درآمد میزبان$fn$,
  $fd$گزارش مالی دمو$fd$,
  'stays',
  $fs${"key":"stays.host.earnings.v1","name":"فلو درآمد","description":"تک‌نقشی میزبان","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_viewed"],"meta":{"role":"HOST","mfPages":["/stays/host/earnings"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"earnings_form"},"earnings_form":{"id":"earnings_form","type":"task.form","name":"گزارش درآمد","config":{"formKey":"stays.host.earnings.form.v1","assignedRole":"HOST","decisions":["REFRESH"]},"branches":[{"decision":"REFRESH","target":"end_viewed"}]},"end_viewed":{"id":"end_viewed","type":"task.end","name":"پایان"}}}$fs$::jsonb,
  'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Account settings
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.account.settings.v1', 1, 'PUBLISHED',
  $fn$فلو تنظیمات حساب$fn$,
  $fd$ترجیحات اعلان و حریم$fd$,
  'stays',
  $fs${"key":"stays.account.settings.v1","name":"فلو تنظیمات","description":"تک‌نقشی","domain":"stays","version":1,"flowCategory":"single-role","initialNode":"start","terminalNodes":["end_saved"],"meta":{"roles":["GUEST","HOST"],"mfPages":["/stays/account/settings"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"settings_form"},"settings_form":{"id":"settings_form","type":"task.form","name":"تنظیمات","config":{"formKey":"stays.account.settings.form.v1","assignedRole":"GUEST","decisions":["SAVE"]},"branches":[{"decision":"SAVE","target":"end_saved"}]},"end_saved":{"id":"end_saved","type":"task.end","name":"پایان — ذخیره شد"}}}$fs$::jsonb,
  'seed:stays-gaps', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ═══════════════════════════════════════════════════════════
-- 5) غنی‌سازی فلوهای موجود: discovery + booking payment/checkin
-- ═══════════════════════════════════════════════════════════

-- Discovery: مقصد + گالری عکس
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(
        spec,
        '{nodes,suggest_destinations}',
        '{"id":"suggest_destinations","type":"task.form","name":"پیشنهاد مقصد","taskKey":"stays.task.search.destinations.v1","config":{"formKey":"stays.search.destinations.form.v1","assignedRole":"GUEST","decisions":["SELECT","CLEAR"]},"branches":[{"decision":"SELECT","target":"search_criteria"},{"decision":"CLEAR","target":"search_criteria"}]}'::jsonb,
        true
      ),
      '{nodes,start,next}',
      '"suggest_destinations"'::jsonb,
      true
    ),
    '{nodes,photo_tour}',
    '{"id":"photo_tour","type":"task.form","name":"گشت عکس‌ها","taskKey":"stays.task.listing.photo-tour.v1","config":{"formKey":"stays.listing.photo-tour.form.v1","assignedRole":"GUEST","decisions":["CLOSE","NEXT","PREV"]},"branches":[{"decision":"CLOSE","target":"end_detail_viewed"},{"decision":"NEXT","target":"photo_tour"},{"decision":"PREV","target":"photo_tour"}]}'::jsonb,
    true
  ),
  '{nodes,listing_detail,next}',
  '"photo_tour"'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  '["stays.search.destinations.form.v1","stays.search.criteria.form.v1","stays.listing.photo-tour.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- Booking lifecycle: فرم پرداخت + قوانین پرداخت + check-in/complete form
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            spec,
            '{nodes,payment_form}',
            '{"id":"payment_form","type":"task.form","name":"پرداخت (مهمان)","taskKey":"stays.task.booking.payment-form.v1","config":{"formKey":"stays.booking.payment.form.v1","assignedRole":"GUEST","decisions":["PAY","CANCEL"]},"branches":[{"decision":"PAY","target":"validate_payment"},{"decision":"CANCEL","target":"end_rejected"}]}'::jsonb,
            true
          ),
          '{nodes,validate_payment}',
          '{"id":"validate_payment","type":"task.rules","name":"اعتبار پرداخت","config":{"ruleKeys":["stays.rule.booking.payment-amount.v1","stays.rule.booking.pay-when-confirmed.v1"]},"next":"collect_payment"}'::jsonb,
          true
        ),
        '{nodes,route_race}',
        '{"id":"route_race","type":"task.router","name":"تاریخ هنوز آزاد است؟","taskKey":"stays.task.booking.router-race.v1","config":{"conditions":[{"condition":"stillAvailable == false","next":"unlock_conflict"}],"default":"payment_form"}}'::jsonb,
        true
      ),
      '{nodes,checkin_form}',
      '{"id":"checkin_form","type":"task.form","name":"ورود (Check-in)","taskKey":"stays.task.booking.checkin-form.v1","config":{"formKey":"stays.booking.checkin.form.v1","assignedRole":"HOST","decisions":["CHECK_IN"]},"branches":[{"decision":"CHECK_IN","target":"mark_in_stay"}]}'::jsonb,
      true
    ),
    '{nodes,complete_form}',
    '{"id":"complete_form","type":"task.form","name":"اتمام اقامت","taskKey":"stays.task.booking.complete-form.v1","config":{"formKey":"stays.booking.complete.form.v1","assignedRole":"HOST","decisions":["COMPLETE"]},"branches":[{"decision":"COMPLETE","target":"mark_completed"}]}'::jsonb,
    true
  ),
  '{nodes,collect_payment,next}',
  '"checkin_form"'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- mark_in_stay → complete_form
UPDATE flow_specs
SET spec = jsonb_set(spec, '{nodes,mark_in_stay,next}', '"complete_form"'::jsonb, true),
    updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- payment meta: linked forms + payment rules (لیست کامل، idempotent)
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    spec,
    '{meta,linkedForms}',
    '["stays.booking.payment.form.v1","stays.booking.checkin.form.v1","stays.booking.complete.form.v1"]'::jsonb,
    true
  ),
  '{meta,ruleSpecKeys}',
  '["stays.rule.booking.dates-valid.v1","stays.rule.booking.race-available.v1","stays.rule.booking.no-self-book.v1","stays.rule.booking.payment-amount.v1","stays.rule.booking.pay-when-confirmed.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- Domain notes
UPDATE domains
SET config = config || $dc${
  "coverageGapsSeed": "06-flow-stays-coverage-gaps.sql",
  "extraFlows": [
    "stays.wishlist.lifecycle.v1",
    "stays.account.languages.v1",
    "stays.notifications.inbox.v1",
    "stays.listing.edit.v1",
    "stays.host.earnings.v1",
    "stays.account.settings.v1"
  ]
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

COMMIT;
