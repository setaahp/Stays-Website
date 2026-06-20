// ===================== HQ SETTINGS PAGE =====================

function HqSettingsPage({ user }) {
  var currentUser = user || useStore(function (s) { return s.currentUser; });
  var uiState = useStore(function (s) { return s.uiState || {}; }) || {};
  var settings = (uiState && uiState.hqSettings) || {};
  var consentPdf = settings.consentLocationPdf || null;
  var _useUploading = React.useState(false);
  var uploading = _useUploading[0];
  var setUploading = _useUploading[1];
  var _useActiveTab = React.useState("location");
  var activeTab = _useActiveTab[0];
  var setActiveTab = _useActiveTab[1];

  if (!currentUser || currentUser.role !== ROLES.HQ) {
    return React.createElement(
      "div",
      { className: "rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" },
      "دسترسی به این صفحه فقط برای کاربر ستاد مجاز است.",
    );
  }

  var tabs = [
    { key: "location", label: "ثبت محل کارورزی", icon: "location_on" },
    { key: "approvals", label: "گردش تأییدات", icon: "rule_settings" },
    { key: "notifications", label: "اعلان‌ها", icon: "notifications_active" },
  ];

  function formatSize(bytes) {
    var num = Number(bytes || 0);
    if (!Number.isFinite(num) || num <= 0) return "-";
    if (num < 1024) return String(num) + " B";
    if (num < 1024 * 1024) return (num / 1024).toFixed(1) + " KB";
    return (num / (1024 * 1024)).toFixed(2) + " MB";
  }

  function onPickPdf(event) {
    var file = event && event.target && event.target.files && event.target.files[0];
    if (!file) return;
    if (String(file.type || "").toLowerCase() !== "application/pdf") {
      Actions.showToast("فقط فایل PDF قابل ثبت است.", "error");
      return;
    }
    setUploading(true);
    var reader = new FileReader();
    reader.onload = function () {
      var payload = {
        name: file.name || "consent.pdf",
        size: Number(file.size || 0),
        type: file.type || "application/pdf",
        dataUrl: String(reader.result || ""),
        updatedAt: DateUtils.nowTimestamp(),
        updatedBy: currentUser.id,
      };
      Actions.updateHqConsentLocationPdf(payload);
      setUploading(false);
      Actions.showToast("فایل رضایت‌نامه با موفقیت ذخیره شد.", "success");
    };
    reader.onerror = function () {
      setUploading(false);
      Actions.showToast("خطا در خواندن فایل PDF.", "error");
    };
    reader.readAsDataURL(file);
  }

  function removePdf() {
    Actions.updateHqConsentLocationPdf(null);
    Actions.showToast("فایل رضایت‌نامه حذف شد.", "warning");
  }

  var canWriteHqSettings = legacyCanRenderWriteActions("hq-settings", currentUser);

  function renderLocationSettings() {
    return React.createElement(
      "div",
      { className: "space-y-4" },
      React.createElement(
        "div",
        { className: "rounded-xl border border-slate-200 bg-slate-50 p-4" },
        React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, "تغییر فایل رضایت‌نامه"),
        React.createElement("p", { className: "mt-1 text-xs text-slate-600" }, "این فایل به‌عنوان مرجع رضایت‌نامه برای فرایند ثبت محل کارورزی استفاده می‌شود."),
      ),
      React.createElement(
        "div",
        { className: "flex items-center justify-between gap-3 flex-wrap" },
        React.createElement(
          "div",
          null,
          React.createElement("div", { className: "text-sm font-semibold text-slate-800" }, "فایل قابل قبول: PDF"),
          React.createElement("div", { className: "text-xs text-slate-500 mt-1" }, "در صورت جایگزینی، آخرین نسخه ذخیره‌شده مبنا قرار می‌گیرد."),
        ),
        React.createElement(
          "label",
          canWriteHqSettings
            ? { className: "inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100" }
            : { className: "inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400 opacity-60" },
          React.createElement("span", { className: "material-symbols-outlined text-base" }, "upload_file"),
          uploading ? "در حال بارگذاری..." : "انتخاب فایل PDF",
          canWriteHqSettings
            ? React.createElement("input", {
                type: "file",
                accept: "application/pdf,.pdf",
                className: "hidden",
                disabled: uploading,
                onChange: onPickPdf,
              })
            : null,
        ),
      ),
      consentPdf
        ? React.createElement(
            "div",
            { className: "rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2" },
            React.createElement("div", { className: "text-sm font-semibold text-emerald-800" }, consentPdf.name || "consent.pdf"),
            React.createElement(
              "div",
              { className: "text-xs text-emerald-700" },
              "حجم: " + formatSize(consentPdf.size) + " | آخرین بروزرسانی: " + (consentPdf.updatedAt ? DateUtils.formatDisplayDateTime(consentPdf.updatedAt) : "-"),
            ),
            React.createElement(
              "div",
              { className: "flex items-center gap-2 flex-wrap" },
              consentPdf.dataUrl
                ? React.createElement(
                    "a",
                    {
                      href: consentPdf.dataUrl,
                      target: "_blank",
                      rel: "noreferrer",
                      className: "inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50",
                    },
                    React.createElement("span", { className: "material-symbols-outlined text-sm" }, "visibility"),
                    "مشاهده",
                  )
                : null,
              consentPdf.dataUrl
                ? React.createElement(
                    "a",
                    {
                      href: consentPdf.dataUrl,
                      download: consentPdf.name || "consent.pdf",
                      className: "inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50",
                    },
                    React.createElement("span", { className: "material-symbols-outlined text-sm" }, "download"),
                    "دانلود",
                  )
                : null,
              canWriteHqSettings
                ? React.createElement(
                "button",
                {
                  type: "button",
                  onClick: removePdf,
                  className: "inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100",
                },
                React.createElement("span", { className: "material-symbols-outlined text-sm" }, "delete"),
                "حذف فایل",
              )
                : null,
            ),
          )
        : React.createElement(
            "div",
            { className: "rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600" },
            "هنوز فایل رضایت‌نامه‌ای ثبت نشده است.",
          ),
    );
  }

  function renderPlaceholder(title, description) {
    return React.createElement(
      "div",
      { className: "rounded-xl border border-slate-200 bg-slate-50 p-5" },
      React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, title),
      React.createElement("p", { className: "mt-1 text-xs text-slate-600 leading-6" }, description),
    );
  }

  return React.createElement(
    "div",
    { className: "space-y-5 fade-in" },
    LegacyModuleReadOnlyBanner({ route: "hq-settings", user: currentUser }),
    React.createElement(
      "section",
      { className: "rounded-2xl border border-slate-200 bg-white p-5" },
      React.createElement("h1", { className: "text-xl font-black text-slate-900" }, "تنظیمات ستاد"),
      React.createElement("p", { className: "mt-1 text-sm text-slate-600" }, "تنظیمات کلان سامانه در این بخش دسته‌بندی شده و قابل مدیریت است."),
    ),
    React.createElement(
      "section",
      { className: "rounded-2xl border border-slate-200 bg-white p-5 space-y-4" },
      React.createElement(
        "div",
        { className: "flex items-center gap-2 flex-wrap border-b border-slate-100 pb-3" },
        tabs.map(function (tab) {
          var isActive = activeTab === tab.key;
          return React.createElement(
            "button",
            {
              key: tab.key,
              type: "button",
              onClick: function () { setActiveTab(tab.key); },
              className: "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors " + (isActive
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"),
            },
            React.createElement("span", { className: "material-symbols-outlined text-sm" }, tab.icon),
            tab.label,
          );
        }),
      ),
      activeTab === "location"
        ? renderLocationSettings()
        : activeTab === "approvals"
          ? renderPlaceholder("تنظیمات گردش تأییدات", "این بخش برای قواعد قابل تنظیم گردش‌کار، محدودیت‌های اقدام و سیاست‌های ارجاع مرحله‌ای در نسخه بعدی تکمیل می‌شود.")
          : renderPlaceholder("تنظیمات اعلان‌ها", "این بخش برای مدیریت الگوهای پیام، گیرندگان پیش‌فرض و کانال‌های اعلان در نسخه بعدی تکمیل می‌شود."),
    ),
  );
}
