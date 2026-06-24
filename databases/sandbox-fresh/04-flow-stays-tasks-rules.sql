-- Seed: Stays task_specs + rule_specs + link taskKey on flow nodes
-- نمایش: /workflow/workflow/specs/tasks و /workflow/workflow/specs/rules
-- پیش‌نیاز: 03-flow-stays-workflow.sql
-- فقط flow_orchestrator — بدون تغییر سرویس‌های پلتفرم

BEGIN;

-- ── 1) پاک‌سازی نسخه‌های قبلی stays ───────────────────────────
DELETE FROM task_specs WHERE domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
DELETE FROM rule_specs WHERE domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── 2) Rule specs ─────────────────────────────────────────────
INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.booking.dates-valid.v1', $n$اعتبار تاریخ رزرو$n$, $d$check_out باید بعد از check_in باشد$d$,
   $s${"type":"validation","conditions":[{"id":"dates_order","expression":"checkOut > checkIn","errorMessage":"تاریخ خروج باید بعد از ورود باشد"}]}$s$),
  ('stays.rule.booking.guests-min.v1', $n$حداقل یک مهمان$n$, $d$تعداد مهمان حداقل ۱$d$,
   $s${"type":"validation","conditions":[{"id":"guests_min","expression":"guests >= 1","errorMessage":"حداقل یک مهمان لازم است"}]}$s$),
  ('stays.rule.booking.no-self-book.v1', $n$ممنوعیت رزرو ملک خود$n$, $d$مهمان نمی‌تواند میزبان همان اقامتگاه باشد$d$,
   $s${"type":"guard","conditions":[{"id":"not_host","expression":"guestId != hostId","errorMessage":"نمی‌توانید ملک خود را رزرو کنید"}]}$s$),
  ('stays.rule.booking.instant-book.v1', $n$مسیریاب رزرو فوری$n$, $d$اگر instantBook فعال باشد مستقیم به race-check$d$,
   $s${"type":"routing","conditions":[{"id":"instant","expression":"instantBook == true","errorMessage":""}]}$s$),
  ('stays.rule.booking.race-available.v1', $n$در دسترس بودن پس از race-check$n$, $d$stillAvailable باید true باشد$d$,
   $s${"type":"guard","conditions":[{"id":"available","expression":"stillAvailable == true","errorMessage":"تاریخ دیگر در دسترس نیست (تداخل هم‌زمانی)"}]}$s$),
  ('stays.rule.cancellation.policy-refund.v1', $n$محاسبه refund بر اساس سیاست$n$, $d$flexible / moderate / strict — فاصله تا check_in$d$,
   $s${"type":"compute","conditions":[{"id":"refund","expression":"refundAmount >= 0","errorMessage":"مبلغ بازگشتی نامعتبر"}]}$s$),
  ('stays.rule.messaging.no-pii-before-booking.v1', $n$ممنوعیت تماس قبل از رزرو$n$, $d$شماره، ایمیل، آدرس دقیق در چت قبل از bookingConfirmed$d$,
   $s${"type":"validation","conditions":[{"id":"no_phone","expression":"!matchesPhone(body)","errorMessage":"اشتراک شماره تماس قبل از رزرو مجاز نیست"},{"id":"no_email","expression":"!matchesEmail(body)","errorMessage":"اشتراک ایمیل قبل از رزرو مجاز نیست"}]}$s$),
  ('stays.rule.review.completed-only.v1', $n$نظر فقط پس از اقامت$n$, $d$وضعیت رزرو باید completed باشد$d$,
   $s${"type":"guard","conditions":[{"id":"completed","expression":"bookingStatus == 'completed'","errorMessage":"فقط پس از پایان اقامت می‌توان نظر داد"}]}$s$),
  ('stays.rule.listing.publish-fields.v1', $n$فیلدهای الزامی انتشار$n$, $d$عنوان، شهر، قیمت برای publish$d$,
   $s${"type":"validation","conditions":[{"id":"title","expression":"title != ''","errorMessage":"عنوان الزامی است"},{"id":"city","expression":"city != ''","errorMessage":"شهر الزامی است"},{"id":"price","expression":"pricePerNight > 0","errorMessage":"قیمت باید بیشتر از صفر باشد"}]}$s$),
  ('stays.rule.listing.min-photos.v1', $n$حداقل یک عکس$n$, $d$برای انتشار حداقل یک تصویر$d$,
   $s${"type":"validation","conditions":[{"id":"photos","expression":"photosCount >= 1","errorMessage":"حداقل یک عکس لازم است"}]}$s$),
  ('stays.rule.experience.session-required.v1', $n$انتخاب سانس الزامی (تجربه)$n$, $d$sessionId باید مقدار داشته باشد$d$,
   $s${"type":"validation","conditions":[{"id":"session","expression":"sessionId != null && sessionId != ''","errorMessage":"انتخاب سانس الزامی است"}]}$s$),
  ('stays.rule.experience.capacity.v1', $n$مدیریت ظرفیت تجربه$n$, $d$guests + spotsBooked <= maxCapacity — سانس پر غیرفعال$d$,
   $s${"type":"guard","conditions":[{"id":"capacity","expression":"guests <= spotsLeft","errorMessage":"ظرفیت کافی برای این سانس وجود ندارد"}]}$s$),
  ('stays.rule.service.area.v1', $n$اعتبارسنجی محدوده سرویس$n$, $d$آدرس مهمان باید در ServiceArea میزبان باشد$d$,
   $s${"type":"guard","conditions":[{"id":"in_area","expression":"serviceAreaCovers(serviceAddress)","errorMessage":"Service not available in your area"}]}$s$),
  ('stays.rule.service.fields-required.v1', $n$فیلدهای الزامی سرویس$n$, $d$نوع سرویس، آدرس و زمان الزامی$d$,
   $s${"type":"validation","conditions":[{"id":"type","expression":"serviceType != ''","errorMessage":"نوع سرویس الزامی است"},{"id":"address","expression":"serviceAddress != ''","errorMessage":"آدرس محل سرویس الزامی است"},{"id":"slot","expression":"sessionId != null","errorMessage":"انتخاب زمان الزامی است"}]}$s$),
  ('stays.rule.listing.experience.category.v1', $n$دسته تجربه الزامی (ثبت میزبان)$n$, $d$category باید انتخاب شود$d$,
   $s${"type":"validation","conditions":[{"id":"cat","expression":"category != ''","errorMessage":"نوع تجربه را انتخاب کنید"}]}$s$),
  ('stays.rule.listing.experience.activity.v1', $n$فعالیت تجربه (ثبت میزبان)$n$, $d$preset یا custom حداقل ۳ کاراکتر$d$,
   $s${"type":"validation","conditions":[{"id":"act","expression":"activityPreset != '' || length(activityCustom) >= 3","errorMessage":"فعالیت را انتخاب یا توضیح دهید"}]}$s$),
  ('stays.rule.listing.service.category.v1', $n$دسته سرویس الزامی$n$, $d$category باید انتخاب شود$d$,
   $s${"type":"validation","conditions":[{"id":"cat","expression":"category != ''","errorMessage":"نوع سرویس را انتخاب کنید"}]}$s$),
  ('stays.rule.listing.service.activity.v1', $n$نوع دقیق سرویس$n$, $d$preset یا custom$d$,
   $s${"type":"validation","conditions":[{"id":"act","expression":"activityPreset != '' || length(activityCustom) >= 3","errorMessage":"نوع سرویس را انتخاب یا توضیح دهید"}]}$s$)
) AS t(k, n, d, s);

-- ── 3) Task specs (قالب نودها — منطبق با فلوهای stays) ───────
INSERT INTO task_specs (id, key, version, status, name, description, task_type, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, tt, 'stays', s::jsonb, 'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.task.shared.start.v1', $n$شروع فلو$n$, $d$نقطه شروع استاندارد$d$, 'task.start', $s${}$s$),
  ('stays.task.shared.end.v1', $n$پایان فلو$n$, $d$نقطه پایان استاندارد$d$, 'task.end', $s${}$s$),
  ('stays.task.listing.basics.v1', $n$فرم مشخصات پایه ملک$n$, $d$گام ۱ wizard میزبان$d$, 'task.form',
   $s${"formKey":"stays.listing.basics.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT"]}$s$),
  ('stays.task.listing.photos.v1', $n$فرم آپلود عکس$n$, $d$گام ۲ — حداقل یک عکس$d$, 'task.form',
   $s${"formKey":"stays.listing.photos.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]}$s$),
  ('stays.task.listing.pricing.v1', $n$ظرفیت و قیمت$n$, $d$گام ۳ — instant book$d$, 'task.form',
   $s${"formKey":"stays.listing.pricing.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]}$s$),
  ('stays.task.listing.calendar.v1', $n$تقویم و سیاست کنسلی$n$, $d$گام ۴ — انتشار$d$, 'task.form',
   $s${"formKey":"stays.listing.calendar.form.v1","assignedRole":"HOST","decisions":["PUBLISH","SAVE_DRAFT","BACK"]}$s$),
  ('stays.task.listing.save-draft.v1', $n$ذخیره پیش‌نویس ملک$n$, $d$POST /listings/draft$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/draft","method":"POST","continueOnError":true}$s$),
  ('stays.task.listing.publish.v1', $n$انتشار ملک$n$, $d$POST /listings/:id/publish$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings","method":"POST","continueOnError":true}$s$),
  ('stays.task.listing.validate-publish.v1', $n$اعتبارسنجی قبل از انتشار$n$, $d$قوانین فیلد و عکس$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1"]}$s$),
  ('stays.task.discovery.search.v1', $n$فرم جستجو$n$, $d$معیارهای مهمان$d$, 'task.form',
   $s${"formKey":"stays.search.criteria.form.v1","assignedRole":"GUEST","decisions":["SEARCH"]}$s$),
  ('stays.task.discovery.fetch.v1', $n$بارگذاری نتایج جستجو$n$, $d$GET /listings$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings","method":"GET","continueOnError":true}$s$),
  ('stays.task.discovery.detail.v1', $n$جزئیات اقامتگاه (PDP)$n$, $d$GET /listings/:id$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id","method":"GET","continueOnError":true}$s$),
  ('stays.task.profile.verify.v1', $n$تأیید هویت (دمو)$n$, $d$POST /auth/verify$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/auth/verify","method":"POST","continueOnError":true}$s$),
  ('stays.task.profile.edit.v1', $n$ویرایش پروفایل$n$, $d$فرم پروفایل و امنیت$d$, 'task.form',
   $s${"formKey":"stays.profile.security.form.v1","assignedRole":"GUEST","decisions":["SAVE"]}$s$),
  ('stays.task.profile.activity.v1', $n$تاریخچه فعالیت$n$, $d$GET /auth/me/activity$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/auth/me/activity","method":"GET","continueOnError":true}$s$),
  ('stays.task.booking.request.guest.v1', $n$درخواست رزرو مهمان$n$, $d$فرم تاریخ و مهمان$d$, 'task.form',
   $s${"formKey":"stays.booking.request.form.v1","assignedRole":"GUEST","decisions":["REQUEST"]}$s$),
  ('stays.task.booking.validate-rules.v1', $n$قوانین رزرو$n$, $d$تاریخ، مهمان، عدم رزرو خودی$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.booking.dates-valid.v1","stays.rule.booking.guests-min.v1","stays.rule.booking.no-self-book.v1"]}$s$),
  ('stays.task.booking.pending-lock.v1', $n$Pending + قفل تاریخ$n$, $d$ایجاد رزرو با وضعیت pending$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true}$s$),
  ('stays.task.booking.notify-host.v1', $n$اعلان به میزبان$n$, $d$نوتیفیکیشن رزرو جدید$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/notifications/host-new-booking/:id","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.router-instant.v1', $n$مسیریاب رزرو فوری$n$, $d$instant book → race-check$d$, 'task.router',
   $s${"conditions":[{"condition":"instantBook == true","next":"race_check"}],"default":"host_decision"}$s$),
  ('stays.task.booking.host-decision.v1', $n$تصمیم میزبان$n$, $d$تأیید یا رد$d$, 'task.form',
   $s${"formKey":"stays.host.confirm.form.v1","assignedRole":"HOST","decisions":["APPROVE","REJECT"]}$s$),
  ('stays.task.booking.race-check.v1', $n$بررسی هم‌زمانی (race)$n$, $d$POST /bookings/:id/race-check$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/race-check","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.router-race.v1', $n$مسیریاب پس از race-check$n$, $d$stillAvailable → پرداخت$d$, 'task.router',
   $s${"conditions":[{"condition":"stillAvailable == false","next":"unlock_conflict"}],"default":"collect_payment"}$s$),
  ('stays.task.booking.collect-payment.v1', $n$پرداخت / Paid$n$, $d$POST /bookings/:id/pay$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/pay","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.mark-in-stay.v1', $n$شروع اقامت$n$, $d$وضعیت in_stay$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/check-in","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.mark-completed.v1', $n$پایان اقامت$n$, $d$وضعیت completed$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/complete","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.unlock-reject.v1', $n$رد و آزادسازی$n$, $d$reject + unlock dates$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/reject","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.reject-notify.v1', $n$اعلان رد به مهمان$n$, $d$notification rejected$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/notifications/booking-rejected/:id","method":"POST","continueOnError":true}$s$),
  ('stays.task.booking.unlock-conflict.v1', $n$آزادسازی پس از تداخل$n$, $d$race conflict unlock$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/unlock","method":"POST","continueOnError":true}$s$),
  ('stays.task.cancel.request.v1', $n$فرم درخواست کنسلی$n$, $d$مهمان یا میزبان$d$, 'task.form',
   $s${"formKey":"stays.cancellation.request.form.v1","assignedRole":"GUEST","decisions":["SUBMIT"]}$s$),
  ('stays.task.cancel.calc-refund.v1', $n$محاسبه refund$n$, $d$preview cancel policy$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/cancel/preview","method":"POST","continueOnError":true}$s$),
  ('stays.task.cancel.router-initiator.v1', $n$مسیریاب کنسلی$n$, $d$host-initiated → تأیید مهمان$d$, 'task.router',
   $s${"conditions":[{"condition":"initiatorRole == 'host'","next":"guest_must_ack"}],"default":"auto_or_host_ack"}$s$),
  ('stays.task.cancel.guest-ack.v1', $n$تأیید مهمان (کنسلی میزبان)$n$, $d$فرم ack$d$, 'task.form',
   $s${"formKey":"stays.cancellation.ack.form.v1","assignedRole":"GUEST","decisions":["CONFIRM","DISPUTE"]}$s$),
  ('stays.task.cancel.auto-cancel.v1', $n$اعمال کنسلی مهمان$n$, $d$POST /cancel$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/cancel","method":"POST","continueOnError":true}$s$),
  ('stays.task.cancel.settle-refund.v1', $n$تسویه refund$n$, $d$شارژ کیف پول$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/refund","method":"POST","continueOnError":true}$s$),
  ('stays.task.cancel.unlock-dates.v1', $n$آزادسازی تقویم پس از کنسلی$n$, $d$unlock dates$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/unlock","method":"POST","continueOnError":true}$s$),
  ('stays.task.cancel.validate-refund.v1', $n$اعتبارسنجی سیاست refund$n$, $d$قانون کنسلی$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.cancellation.policy-refund.v1"]}$s$),
  ('stays.task.messaging.guest.v1', $n$پیام مهمان$n$, $d$فرم inquiry$d$, 'task.form',
   $s${"formKey":"stays.messaging.inquiry.form.v1","assignedRole":"GUEST","decisions":["SEND"]}$s$),
  ('stays.task.messaging.moderate.v1', $n$Moderation پیام$n$, $d$مسدودسازی PII قبل از رزرو$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.messaging.no-pii-before-booking.v1"]}$s$),
  ('stays.task.messaging.host-reply.v1', $n$پاسخ میزبان در چت$n$, $d$فرم reply$d$, 'task.form',
   $s${"formKey":"stays.messaging.reply.form.v1","assignedRole":"HOST","decisions":["REPLY"]}$s$),
  ('stays.task.messaging.unlock-sensitive.v1', $n$اجازه اطلاعات حساس$n$, $d$پس از booking confirmed$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/messages/:id/unlock-sensitive","method":"POST","continueOnError":true}$s$),
  ('stays.task.review.check-eligible.v1', $n$بررسی صلاحیت نظر$n$, $d$eligible-for-review API$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.review.completed-only.v1"]}$s$),
  ('stays.task.review.guest.v1', $n$امتیاز مهمان$n$, $d$فرم review$d$, 'task.form',
   $s${"formKey":"stays.guest.review.form.v1","assignedRole":"GUEST","decisions":["SUBMIT"]}$s$),
  ('stays.task.review.publish.v1', $n$انتشار نظر$n$, $d$POST /reviews$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/reviews","method":"POST","continueOnError":true}$s$),
  ('stays.task.review.host-reply.v1', $n$پاسخ عمومی میزبان$n$, $d$فرم host reply$d$, 'task.form',
   $s${"formKey":"stays.host.review.reply.form.v1","assignedRole":"HOST","decisions":["PUBLISH_REPLY"]}$s$),
  ('stays.task.experience.load-sessions.v1', $n$بارگذاری سانس‌های تجربه$n$, $d$GET /listings/:id/sessions$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id/sessions","method":"GET","continueOnError":true}$s$),
  ('stays.task.experience.reserve-form.v1', $n$فرم رزرو تجربه$n$, $d$سانس + تعداد نفرات$d$, 'task.form',
   $s${"formKey":"stays.booking.experience.form.v1","assignedRole":"GUEST","decisions":["RESERVE","CANCEL"]}$s$),
  ('stays.task.experience.validate-rules.v1', $n$قوانین ظرفیت تجربه$n$, $d$session + capacity + no self-book$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.experience.session-required.v1","stays.rule.experience.capacity.v1","stays.rule.booking.no-self-book.v1"]}$s$),
  ('stays.task.experience.create-booking.v1', $n$ثبت رزرو confirmed + QR$n$, $d$POST /bookings experience$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true}$s$),
  ('stays.task.service.load-slots.v1', $n$بارگذاری اسلات سرویس$n$, $d$GET /listings/:id/sessions$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id/sessions","method":"GET","continueOnError":true}$s$),
  ('stays.task.service.request-form.v1', $n$فرم درخواست سرویس$n$, $d$نوع + آدرس + زمان$d$, 'task.form',
   $s${"formKey":"stays.booking.service.form.v1","assignedRole":"GUEST","decisions":["REQUEST","CANCEL"]}$s$),
  ('stays.task.service.validate-rules.v1', $n$قوانین سرویس (محدوده + فیلدها)$n$, $d$ServiceArea + فیلدهای الزامی$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.service.fields-required.v1","stays.rule.service.area.v1","stays.rule.booking.no-self-book.v1"]}$s$),
  ('stays.task.service.create-pending.v1', $n$ثبت درخواست pending$n$, $d$POST /bookings service$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true}$s$),
  ('stays.task.service.notify-host.v1', $n$اعلان درخواست سرویس$n$, $d$نوتیفیکیشن به سرویس‌دهنده$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/notifications/host-new-booking/:id","method":"POST","continueOnError":true}$s$),
  ('stays.task.service.host-decision.v1', $n$تصمیم در صف سرویس$n$, $d$فرم Requests Queue$d$, 'task.form',
   $s${"formKey":"stays.host.service.queue.form.v1","assignedRole":"HOST","decisions":["APPROVE","REJECT"]}$s$),
  ('stays.task.service.approve.v1', $n$تأیید درخواست سرویس$n$, $d$POST /bookings/:id/approve$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/approve","method":"POST","continueOnError":true}$s$),
  ('stays.task.service.reject.v1', $n$رد درخواست سرویس$n$, $d$POST /bookings/:id/reject + آزادسازی اسلات$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/bookings/:id/reject","method":"POST","continueOnError":true}$s$),
  ('stays.task.host.sessions.load.v1', $n$بارگذاری سانس‌های میزبان$n$, $d$GET /listings/mine/sessions$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/mine/sessions?offering_type=experience","method":"GET","continueOnError":true}$s$),
  ('stays.task.host.sessions.form.v1', $n$فرم Session Manager$n$, $d$مدیریت سانس تجربه$d$, 'task.form',
   $s${"formKey":"stays.host.sessions.form.v1","assignedRole":"HOST","decisions":["ADD","REFRESH"]}$s$),
  ('stays.task.host.sessions.create.v1', $n$افزودن سانس جدید$n$, $d$POST /listings/:id/sessions$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id/sessions","method":"POST","bodyFromContext":"formData","continueOnError":true}$s$),
  ('stays.task.discovery.destinations.v1', $n$پیشنهاد مقصد (شهر)$n$, $d$GET /listings/destinations/suggest$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/destinations/suggest","method":"GET","continueOnError":true}$s$),
  ('stays.task.wishlist.collection.pick.v1', $n$انتخاب کالکشن wishlist$n$, $d$فرم انتخاب یا ساخت لیست$d$, 'task.form',
   $s${"formKey":"stays.wishlist.collection.pick.form.v1","assignedRole":"GUEST","decisions":["SAVE","CREATE_NEW","CANCEL"]}$s$),
  ('stays.task.wishlist.collection.create.v1', $n$ساخت کالکشن wishlist$n$, $d$POST /wishlist/collections$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/wishlist/collections","method":"POST","continueOnError":true}$s$),
  ('stays.task.discovery.photo-tour.v1', $n$گالری عکس (Photo tour)$n$, $d$صفحه اسکرول‌شونده عکس‌های ملک$d$, 'task.form',
   $s${"formKey":"stays.listing.photo-tour.form.v1","assignedRole":"GUEST","decisions":["CLOSE"]}$s$),
  ('stays.task.listing.offering.v1', $n$نوع پیشنهاد (Home/Experience/Service)$n$, $d$گام ۱ wizard میزبان — Airbnb-style$d$, 'task.form',
   $s${"formKey":"stays.listing.offering.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT"]}$s$),
  ('stays.task.listing.details.v1', $n$جزئیات ملک$n$, $d$نوع اقامتگاه و حریم خصوصی$d$, 'task.form',
   $s${"formKey":"stays.listing.details.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]}$s$),
  ('stays.task.listing.location.v1', $n$موقعیت و نقشه$n$, $d$آدرس و مختصات$d$, 'task.form',
   $s${"formKey":"stays.listing.location.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]}$s$),
  ('stays.task.listing.amenities.v1', $n$امکانات$n$, $d$انتخاب amenity با آیکون$d$, 'task.form',
   $s${"formKey":"stays.listing.amenities.form.v1","assignedRole":"HOST","decisions":["CONTINUE","SAVE_DRAFT","BACK"]}$s$),
  ('stays.task.listing.experience.category.v1', $n$فرم نوع تجربه$n$, $d$آشپزی، سفالگری، …$d$, 'task.form',
   $s${"formKey":"stays.listing.experience.category.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]}$s$),
  ('stays.task.listing.experience.activity.v1', $n$فرم فعالیت تجربه$n$, $d$preset یا custom$d$, 'task.form',
   $s${"formKey":"stays.listing.experience.activity.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]}$s$),
  ('stays.task.listing.experience.notes.v1', $n$توضیحات اضافه تجربه$n$, $d$اختیاری$d$, 'task.form',
   $s${"formKey":"stays.listing.experience.notes.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]}$s$),
  ('stays.task.listing.experience.validate-category.v1', $n$قانون دسته تجربه$n$, $d$category required$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.listing.experience.category.v1"]}$s$),
  ('stays.task.listing.experience.validate-activity.v1', $n$قانون فعالیت تجربه$n$, $d$preset or custom$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.listing.experience.activity.v1"]}$s$),
  ('stays.task.listing.service.category.v1', $n$فرم نوع سرویس$n$, $d$آرایش، عکاسی، …$d$, 'task.form',
   $s${"formKey":"stays.listing.service.category.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]}$s$),
  ('stays.task.listing.service.activity.v1', $n$فرم جزئیات سرویس$n$, $d$preset یا custom$d$, 'task.form',
   $s${"formKey":"stays.listing.service.activity.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]}$s$),
  ('stays.task.listing.service.notes.v1', $n$توضیحات اضافه سرویس$n$, $d$اختیاری$d$, 'task.form',
   $s${"formKey":"stays.listing.service.notes.form.v1","assignedRole":"HOST","decisions":["CONTINUE","BACK"]}$s$),
  ('stays.task.listing.service.validate-category.v1', $n$قانون دسته سرویس$n$, $d$category required$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.listing.service.category.v1"]}$s$),
  ('stays.task.listing.service.validate-activity.v1', $n$قانون نوع سرویس$n$, $d$preset or custom$d$, 'task.rules',
   $s${"ruleKeys":["stays.rule.listing.service.activity.v1"]}$s$),
  ('stays.task.listing.experience.publish.v1', $n$انتشار تجربه$n$, $d$POST publish$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true}$s$),
  ('stays.task.listing.service.publish.v1', $n$انتشار سرویس$n$, $d$POST publish$d$, 'task.send',
   $s${"endpoint":"/api/v1/stays/listings/:id/publish","method":"POST","continueOnError":true}$s$),
  ('stays.task.host.become.route-offering.v1', $n$شاخه‌بندی Become a Host$n$, $d$home / experience / service بر اساس offeringType$d$, 'task.router',
   $s${"conditions":[{"condition":"offeringType == 'experience'","next":"experience_category"},{"condition":"offeringType == 'service'","next":"service_category"}],"default":"home_details"}$s$)
) AS t(k, n, d, tt, s);

-- ── 4) اتصال taskKey به نودهای فلو (برای صفحه Tasks و usage) ───
DO $$
DECLARE
  ws uuid;
  rec record;
BEGIN
  SELECT id INTO ws FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1;

  FOR rec IN
    SELECT * FROM (VALUES
      ('stays.listing.publish.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.listing.publish.v1', 'listing_basics', 'stays.task.listing.basics.v1'),
      ('stays.listing.publish.v1', 'listing_photos', 'stays.task.listing.photos.v1'),
      ('stays.listing.publish.v1', 'listing_pricing', 'stays.task.listing.pricing.v1'),
      ('stays.listing.publish.v1', 'listing_calendar', 'stays.task.listing.calendar.v1'),
      ('stays.listing.publish.v1', 'save_draft', 'stays.task.listing.save-draft.v1'),
      ('stays.listing.publish.v1', 'publish_listing', 'stays.task.listing.publish.v1'),
      ('stays.listing.publish.v1', 'end_draft', 'stays.task.shared.end.v1'),
      ('stays.listing.publish.v1', 'end_published', 'stays.task.shared.end.v1'),
      ('stays.guest.discovery.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.guest.discovery.v1', 'search_criteria', 'stays.task.discovery.search.v1'),
      ('stays.guest.discovery.v1', 'fetch_results', 'stays.task.discovery.fetch.v1'),
      ('stays.guest.discovery.v1', 'browse_results', 'stays.task.discovery.search.v1'),
      ('stays.guest.discovery.v1', 'listing_detail', 'stays.task.discovery.detail.v1'),
      ('stays.guest.discovery.v1', 'end_detail_viewed', 'stays.task.shared.end.v1'),
      ('stays.profile.security.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.profile.security.v1', 'verify_identity', 'stays.task.profile.verify.v1'),
      ('stays.profile.security.v1', 'edit_profile', 'stays.task.profile.edit.v1'),
      ('stays.profile.security.v1', 'load_activity', 'stays.task.profile.activity.v1'),
      ('stays.profile.security.v1', 'end_saved', 'stays.task.shared.end.v1'),
      ('stays.booking.cancellation.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.booking.cancellation.v1', 'cancel_request', 'stays.task.cancel.request.v1'),
      ('stays.booking.cancellation.v1', 'calc_refund', 'stays.task.cancel.calc-refund.v1'),
      ('stays.booking.cancellation.v1', 'route_initiator', 'stays.task.cancel.router-initiator.v1'),
      ('stays.booking.cancellation.v1', 'guest_must_ack', 'stays.task.cancel.guest-ack.v1'),
      ('stays.booking.cancellation.v1', 'auto_or_host_ack', 'stays.task.cancel.auto-cancel.v1'),
      ('stays.booking.cancellation.v1', 'settle_refund', 'stays.task.cancel.settle-refund.v1'),
      ('stays.booking.cancellation.v1', 'unlock_dates', 'stays.task.cancel.unlock-dates.v1'),
      ('stays.booking.cancellation.v1', 'end_refunded', 'stays.task.shared.end.v1'),
      ('stays.booking.cancellation.v1', 'end_disputed', 'stays.task.shared.end.v1'),
      ('stays.messaging.inquiry.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.messaging.inquiry.v1', 'guest_message', 'stays.task.messaging.guest.v1'),
      ('stays.messaging.inquiry.v1', 'moderation_scan', 'stays.task.messaging.moderate.v1'),
      ('stays.messaging.inquiry.v1', 'host_reply', 'stays.task.messaging.host-reply.v1'),
      ('stays.messaging.inquiry.v1', 'allow_sensitive', 'stays.task.messaging.unlock-sensitive.v1'),
      ('stays.messaging.inquiry.v1', 'end_thread', 'stays.task.shared.end.v1'),
      ('stays.review.lifecycle.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.review.lifecycle.v1', 'check_eligible', 'stays.task.review.check-eligible.v1'),
      ('stays.review.lifecycle.v1', 'guest_review', 'stays.task.review.guest.v1'),
      ('stays.review.lifecycle.v1', 'publish_review', 'stays.task.review.publish.v1'),
      ('stays.review.lifecycle.v1', 'host_reply_optional', 'stays.task.review.host-reply.v1'),
      ('stays.review.lifecycle.v1', 'save_host_reply', 'stays.task.review.publish.v1'),
      ('stays.review.lifecycle.v1', 'end_reviewed', 'stays.task.shared.end.v1'),
      ('stays.booking.experience.lifecycle.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.booking.experience.lifecycle.v1', 'load_sessions', 'stays.task.experience.load-sessions.v1'),
      ('stays.booking.experience.lifecycle.v1', 'guest_reserve', 'stays.task.experience.reserve-form.v1'),
      ('stays.booking.experience.lifecycle.v1', 'validate_experience_rules', 'stays.task.experience.validate-rules.v1'),
      ('stays.booking.experience.lifecycle.v1', 'create_confirmed', 'stays.task.experience.create-booking.v1'),
      ('stays.booking.experience.lifecycle.v1', 'end_confirmed', 'stays.task.shared.end.v1'),
      ('stays.booking.experience.lifecycle.v1', 'end_capacity_denied', 'stays.task.shared.end.v1'),
      ('stays.booking.service.lifecycle.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.booking.service.lifecycle.v1', 'load_slots', 'stays.task.service.load-slots.v1'),
      ('stays.booking.service.lifecycle.v1', 'guest_request', 'stays.task.service.request-form.v1'),
      ('stays.booking.service.lifecycle.v1', 'validate_service_rules', 'stays.task.service.validate-rules.v1'),
      ('stays.booking.service.lifecycle.v1', 'create_pending', 'stays.task.service.create-pending.v1'),
      ('stays.booking.service.lifecycle.v1', 'notify_host', 'stays.task.service.notify-host.v1'),
      ('stays.booking.service.lifecycle.v1', 'host_decision', 'stays.task.service.host-decision.v1'),
      ('stays.booking.service.lifecycle.v1', 'approve_service', 'stays.task.service.approve.v1'),
      ('stays.booking.service.lifecycle.v1', 'reject_service', 'stays.task.service.reject.v1'),
      ('stays.booking.service.lifecycle.v1', 'end_confirmed', 'stays.task.shared.end.v1'),
      ('stays.booking.service.lifecycle.v1', 'end_rejected', 'stays.task.shared.end.v1'),
      ('stays.booking.service.lifecycle.v1', 'end_area_denied', 'stays.task.shared.end.v1'),
      ('stays.host.experience.sessions.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.host.experience.sessions.v1', 'load_host_sessions', 'stays.task.host.sessions.load.v1'),
      ('stays.host.experience.sessions.v1', 'session_manager', 'stays.task.host.sessions.form.v1'),
      ('stays.host.experience.sessions.v1', 'create_session', 'stays.task.host.sessions.create.v1'),
      ('stays.host.experience.sessions.v1', 'end_saved', 'stays.task.shared.end.v1'),
      ('stays.listing.experience.publish.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.listing.experience.publish.v1', 'pick_offering', 'stays.task.listing.offering.v1'),
      ('stays.listing.experience.publish.v1', 'experience_category', 'stays.task.listing.experience.category.v1'),
      ('stays.listing.experience.publish.v1', 'validate_category', 'stays.task.listing.experience.validate-category.v1'),
      ('stays.listing.experience.publish.v1', 'experience_activity', 'stays.task.listing.experience.activity.v1'),
      ('stays.listing.experience.publish.v1', 'validate_activity', 'stays.task.listing.experience.validate-activity.v1'),
      ('stays.listing.experience.publish.v1', 'experience_location', 'stays.task.listing.location.v1'),
      ('stays.listing.experience.publish.v1', 'experience_notes', 'stays.task.listing.experience.notes.v1'),
      ('stays.listing.experience.publish.v1', 'experience_photos', 'stays.task.listing.photos.v1'),
      ('stays.listing.experience.publish.v1', 'validate_photos', 'stays.task.listing.validate-publish.v1'),
      ('stays.listing.experience.publish.v1', 'experience_pricing', 'stays.task.listing.pricing.v1'),
      ('stays.listing.experience.publish.v1', 'save_draft', 'stays.task.listing.save-draft.v1'),
      ('stays.listing.experience.publish.v1', 'publish_experience', 'stays.task.listing.experience.publish.v1'),
      ('stays.listing.experience.publish.v1', 'end_draft', 'stays.task.shared.end.v1'),
      ('stays.listing.experience.publish.v1', 'end_published', 'stays.task.shared.end.v1'),
      ('stays.listing.service.publish.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.listing.service.publish.v1', 'pick_offering', 'stays.task.listing.offering.v1'),
      ('stays.listing.service.publish.v1', 'service_category', 'stays.task.listing.service.category.v1'),
      ('stays.listing.service.publish.v1', 'validate_category', 'stays.task.listing.service.validate-category.v1'),
      ('stays.listing.service.publish.v1', 'service_activity', 'stays.task.listing.service.activity.v1'),
      ('stays.listing.service.publish.v1', 'validate_activity', 'stays.task.listing.service.validate-activity.v1'),
      ('stays.listing.service.publish.v1', 'service_location', 'stays.task.listing.location.v1'),
      ('stays.listing.service.publish.v1', 'service_notes', 'stays.task.listing.service.notes.v1'),
      ('stays.listing.service.publish.v1', 'service_photos', 'stays.task.listing.photos.v1'),
      ('stays.listing.service.publish.v1', 'validate_photos', 'stays.task.listing.validate-publish.v1'),
      ('stays.listing.service.publish.v1', 'service_pricing', 'stays.task.listing.pricing.v1'),
      ('stays.listing.service.publish.v1', 'save_draft', 'stays.task.listing.save-draft.v1'),
      ('stays.listing.service.publish.v1', 'publish_service', 'stays.task.listing.service.publish.v1'),
      ('stays.listing.service.publish.v1', 'end_draft', 'stays.task.shared.end.v1'),
      ('stays.listing.service.publish.v1', 'end_published', 'stays.task.shared.end.v1'),
      ('stays.host.become.v1', 'start', 'stays.task.shared.start.v1'),
      ('stays.host.become.v1', 'pick_offering', 'stays.task.listing.offering.v1'),
      ('stays.host.become.v1', 'route_offering', 'stays.task.host.become.route-offering.v1'),
      ('stays.host.become.v1', 'home_details', 'stays.task.listing.details.v1'),
      ('stays.host.become.v1', 'home_location', 'stays.task.listing.location.v1'),
      ('stays.host.become.v1', 'home_amenities', 'stays.task.listing.amenities.v1'),
      ('stays.host.become.v1', 'home_photos', 'stays.task.listing.photos.v1'),
      ('stays.host.become.v1', 'home_validate_photos', 'stays.task.listing.validate-publish.v1'),
      ('stays.host.become.v1', 'home_pricing', 'stays.task.listing.pricing.v1'),
      ('stays.host.become.v1', 'home_validate_publish', 'stays.task.listing.validate-publish.v1'),
      ('stays.host.become.v1', 'publish_home', 'stays.task.listing.publish.v1'),
      ('stays.host.become.v1', 'experience_category', 'stays.task.listing.experience.category.v1'),
      ('stays.host.become.v1', 'experience_validate_category', 'stays.task.listing.experience.validate-category.v1'),
      ('stays.host.become.v1', 'experience_activity', 'stays.task.listing.experience.activity.v1'),
      ('stays.host.become.v1', 'experience_validate_activity', 'stays.task.listing.experience.validate-activity.v1'),
      ('stays.host.become.v1', 'experience_location', 'stays.task.listing.location.v1'),
      ('stays.host.become.v1', 'experience_notes', 'stays.task.listing.experience.notes.v1'),
      ('stays.host.become.v1', 'experience_photos', 'stays.task.listing.photos.v1'),
      ('stays.host.become.v1', 'experience_validate_photos', 'stays.task.listing.validate-publish.v1'),
      ('stays.host.become.v1', 'experience_pricing', 'stays.task.listing.pricing.v1'),
      ('stays.host.become.v1', 'publish_experience', 'stays.task.listing.experience.publish.v1'),
      ('stays.host.become.v1', 'service_category', 'stays.task.listing.service.category.v1'),
      ('stays.host.become.v1', 'service_validate_category', 'stays.task.listing.service.validate-category.v1'),
      ('stays.host.become.v1', 'service_activity', 'stays.task.listing.service.activity.v1'),
      ('stays.host.become.v1', 'service_validate_activity', 'stays.task.listing.service.validate-activity.v1'),
      ('stays.host.become.v1', 'service_location', 'stays.task.listing.location.v1'),
      ('stays.host.become.v1', 'service_notes', 'stays.task.listing.service.notes.v1'),
      ('stays.host.become.v1', 'service_photos', 'stays.task.listing.photos.v1'),
      ('stays.host.become.v1', 'service_validate_photos', 'stays.task.listing.validate-publish.v1'),
      ('stays.host.become.v1', 'service_pricing', 'stays.task.listing.pricing.v1'),
      ('stays.host.become.v1', 'publish_service', 'stays.task.listing.service.publish.v1'),
      ('stays.host.become.v1', 'save_draft', 'stays.task.listing.save-draft.v1'),
      ('stays.host.become.v1', 'end_draft', 'stays.task.shared.end.v1'),
      ('stays.host.become.v1', 'end_published', 'stays.task.shared.end.v1')
    ) AS m(flow_key, node_id, task_key)
  LOOP
    UPDATE flow_specs
    SET spec = jsonb_set(spec, ARRAY['nodes', rec.node_id, 'taskKey'], to_jsonb(rec.task_key), true),
        updated_at = NOW()
    WHERE key = rec.flow_key AND workspace_id = ws AND status = 'PUBLISHED'
      AND spec->'nodes' ? rec.node_id;
  END LOOP;
END $$;

-- ── 5) فلو رزرو v3 — نود validate-rules + taskKey + ruleSpecKeys در meta ─
DELETE FROM flow_specs WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'stays.booking.lifecycle.v1', 3, 'PUBLISHED',
  $fn_b$فلو رزرو و تأییدیه (چندنقشی)$fn_b$,
  $fd_b$مهمان → قوانین → pending → میزبان/فوری → race-check → پرداخت → completed$fd_b$,
  'stays',
  $fs_b${"key":"stays.booking.lifecycle.v1","name":"فلو رزرو تعاملی","description":"چندنقشی — با task specs و rule specs","domain":"stays","version":3,"flowCategory":"multi-role","initialNode":"start","terminalNodes":["end_completed","end_rejected","end_conflict"],"meta":{"linkedFlows":{"cancellation":"stays.booking.cancellation.v1","review":"stays.review.lifecycle.v1"},"ruleSpecKeys":["stays.rule.booking.dates-valid.v1","stays.rule.booking.race-available.v1","stays.rule.booking.no-self-book.v1"],"stateMachine":["pending","confirmed","paid","in_stay","completed","rejected"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","taskKey":"stays.task.shared.start.v1","next":"guest_request"},"guest_request":{"id":"guest_request","type":"task.form","name":"درخواست رزرو (مهمان)","taskKey":"stays.task.booking.request.guest.v1","sort_order":1,"wizard_item":true,"config":{"formKey":"stays.booking.request.form.v1","assignedRole":"GUEST","decisions":["REQUEST"]},"branches":[{"decision":"REQUEST","target":"validate_booking_rules"}]},"validate_booking_rules":{"id":"validate_booking_rules","type":"task.rules","name":"اعتبارسنجی رزرو","taskKey":"stays.task.booking.validate-rules.v1","config":{"ruleKeys":["stays.rule.booking.dates-valid.v1","stays.rule.booking.guests-min.v1","stays.rule.booking.no-self-book.v1"]},"next":"set_pending_lock"},"set_pending_lock":{"id":"set_pending_lock","type":"task.send","name":"Pending + قفل تاریخ","taskKey":"stays.task.booking.pending-lock.v1","config":{"endpoint":"/api/v1/stays/bookings","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"notify_host"},"notify_host":{"id":"notify_host","type":"task.send","name":"اعلان میزبان","taskKey":"stays.task.booking.notify-host.v1","config":{"endpoint":"/api/v1/stays/notifications/host-new-booking/:id","method":"POST","continueOnError":true},"next":"route_instant"},"route_instant":{"id":"route_instant","type":"task.router","name":"رزرو فوری؟","taskKey":"stays.task.booking.router-instant.v1","config":{"conditions":[{"condition":"instantBook == true","next":"race_check"}],"default":"host_decision"}},"host_decision":{"id":"host_decision","type":"task.form","name":"تصمیم میزبان","taskKey":"stays.task.booking.host-decision.v1","sort_order":2,"wizard_item":true,"config":{"formKey":"stays.host.confirm.form.v1","assignedRole":"HOST","decisions":["APPROVE","REJECT"]},"branches":[{"decision":"APPROVE","target":"race_check"},{"decision":"REJECT","target":"unlock_reject"}]},"race_check":{"id":"race_check","type":"task.send","name":"Race check","taskKey":"stays.task.booking.race-check.v1","config":{"endpoint":"/api/v1/stays/bookings/:id/race-check","method":"POST","continueOnError":true},"next":"route_race"},"route_race":{"id":"route_race","type":"task.router","name":"تاریخ آزاد است؟","taskKey":"stays.task.booking.router-race.v1","config":{"conditions":[{"condition":"stillAvailable == false","next":"unlock_conflict"}],"default":"collect_payment"}},"collect_payment":{"id":"collect_payment","type":"task.send","name":"پرداخت","taskKey":"stays.task.booking.collect-payment.v1","config":{"endpoint":"/api/v1/stays/bookings/:id/pay","method":"POST","continueOnError":true},"next":"mark_in_stay"},"mark_in_stay":{"id":"mark_in_stay","type":"task.send","name":"In stay","taskKey":"stays.task.booking.mark-in-stay.v1","config":{"endpoint":"/api/v1/stays/bookings/:id/check-in","method":"POST","continueOnError":true},"next":"mark_completed"},"mark_completed":{"id":"mark_completed","type":"task.send","name":"Completed","taskKey":"stays.task.booking.mark-completed.v1","config":{"endpoint":"/api/v1/stays/bookings/:id/complete","method":"POST","continueOnError":true},"next":"end_completed"},"unlock_reject":{"id":"unlock_reject","type":"task.send","name":"رد + unlock","taskKey":"stays.task.booking.unlock-reject.v1","config":{"endpoint":"/api/v1/stays/bookings/:id/reject","method":"POST","continueOnError":true},"next":"notify_guest_rejected"},"notify_guest_rejected":{"id":"notify_guest_rejected","type":"task.send","name":"اعلان رد","taskKey":"stays.task.booking.reject-notify.v1","config":{"endpoint":"/api/v1/stays/notifications/booking-rejected/:id","method":"POST","continueOnError":true},"next":"end_rejected"},"unlock_conflict":{"id":"unlock_conflict","type":"task.send","name":"تداخل — unlock","taskKey":"stays.task.booking.unlock-conflict.v1","config":{"endpoint":"/api/v1/stays/bookings/:id/unlock","method":"POST","continueOnError":true},"next":"end_conflict"},"end_completed":{"id":"end_completed","type":"task.end","name":"پایان — Completed","taskKey":"stays.task.shared.end.v1"},"end_rejected":{"id":"end_rejected","type":"task.end","name":"پایان — Rejected","taskKey":"stays.task.shared.end.v1"},"end_conflict":{"id":"end_conflict","type":"task.end","name":"پایان — تداخل","taskKey":"stays.task.shared.end.v1"}}}$fs_b$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- listing publish: نود validate قبل از publish + taskKey listing_calendar → validate
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    spec,
    '{nodes,listing_calendar,branches}',
    '[{"decision":"PUBLISH","target":"validate_listing_rules"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"listing_pricing"}]'::jsonb,
    true
  ),
  '{meta,ruleSpecKeys}',
  '["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{nodes,validate_listing_rules}',
  '{"id":"validate_listing_rules","type":"task.rules","name":"اعتبارسنجی انتشار","taskKey":"stays.task.listing.validate-publish.v1","config":{"ruleKeys":["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1"]},"next":"publish_listing"}'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- messaging: moderation به task.rules
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(spec, '{nodes,moderation_scan,type}', '"task.rules"', true),
  '{meta,ruleSpecKeys}',
  '["stays.rule.messaging.no-pii-before-booking.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.messaging.inquiry.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- cancellation: rule node بعد از calc_refund
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(spec, '{nodes,calc_refund,next}', '"validate_cancel_rules"', true),
  '{nodes,validate_cancel_rules}',
  '{"id":"validate_cancel_rules","type":"task.rules","name":"اعتبار refund","taskKey":"stays.task.cancel.validate-refund.v1","config":{"ruleKeys":["stays.rule.cancellation.policy-refund.v1"]},"next":"route_initiator"}'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.booking.cancellation.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,ruleSpecKeys}',
  '["stays.rule.cancellation.policy-refund.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.booking.cancellation.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- review flow meta
UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,ruleSpecKeys}',
  '["stays.rule.review.completed-only.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.review.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- domain config — فهرست task/rule
UPDATE domains
SET config = config || $dc${
  "taskSpecCount": 79,
  "ruleSpecCount": 18,
  "catalogRef": "databases/sandbox-fresh/04-flow-stays-tasks-rules.sql",
  "hostBecomeFlow": {
    "master": "stays.host.become.v1",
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
      { "flowKey": "stays.review.lifecycle.v1", "label": "نظر و پاسخ میزبان" },
      { "flowKey": "stays.host.experience.sessions.v1", "label": "مدیریت سانس تجربه" }
    ]
  },
  "offeringFlows": {
    "home": "stays.booking.lifecycle.v1",
    "experience": "stays.booking.experience.lifecycle.v1",
    "service": "stays.booking.service.lifecycle.v1"
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

-- فلوهای فرعی ثبت ملک — ارجاع به فلو اصلی Become a Host
UPDATE flow_specs
SET spec = jsonb_set(spec, '{meta,parentFlow}', '"stays.host.become.v1"'::jsonb, true),
    updated_at = NOW()
WHERE key IN ('stays.listing.publish.v1', 'stays.listing.experience.publish.v1', 'stays.listing.service.publish.v1')
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
