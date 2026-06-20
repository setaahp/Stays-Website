/**
 * رشته‌های مدرسه از سیدا (پروکسی سرویس کارورزی) — SchoolId = local_id مدرسه.
 * کش باید به scope مدرسه (مسیر سازمانی / نقش فعال) وابسته باشد — نه فقط periodType.
 */
var schoolCapacityCache = {};
var schoolCapacityInflight = {};
var SCHOOL_CAPACITY_TTL_MS = 120000;

function schoolCapacityScopeKey(opts) {
  var scope =
    opts && opts.schoolScope
      ? String(opts.schoolScope)
      : opts && opts.orgPath
        ? String(opts.orgPath)
        : "";
  return scope.trim();
}

function schoolCapacityCacheKey(opts) {
  var periodType = opts && opts.periodType ? String(opts.periodType) : "during_year";
  var academicYear = opts && opts.academicYear ? String(opts.academicYear) : "";
  var schoolScope = schoolCapacityScopeKey(opts) || "*";
  return schoolScope + "|" + periodType + "|" + academicYear;
}

function clearSchoolCapacityCache() {
  schoolCapacityCache = {};
  schoolCapacityInflight = {};
}

if (typeof window !== "undefined") {
  window.__INTERNSHIP_CLEAR_SCHOOL_CAPACITY_CACHE__ = clearSchoolCapacityCache;
}

function fetchSchoolCapacityMajors(opts) {
  var key = schoolCapacityCacheKey(opts);
  var hit = schoolCapacityCache[key];
  if (hit && (Date.now() - hit.at) < SCHOOL_CAPACITY_TTL_MS) {
    return Promise.resolve(hit.data);
  }
  if (schoolCapacityInflight[key]) return schoolCapacityInflight[key];

  var periodType = opts && opts.periodType ? String(opts.periodType) : "during_year";
  var academicYear = opts && opts.academicYear ? String(opts.academicYear) : "";
  var qs = new URLSearchParams();
  qs.set("periodType", periodType);
  if (academicYear) qs.set("academicYear", academicYear);

  schoolCapacityInflight[key] = fetch("/api/v1/internship/school-capacity?" + qs.toString(), {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  })
    .then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || !body || body.ok === false) {
          var msg =
            (body && body.message) ||
            (res.status === 502 ? "سرویس ظرفیت مدرسه در دسترس نیست." : res.statusText) ||
            "خطا در دریافت رشته‌های مدرسه";
          throw new Error(msg);
        }
        var data = body.data || {};
        if (data.majorLabels) setSidaMajorLabelsCache(data.majorLabels);
        schoolCapacityCache[key] = { at: Date.now(), data: data };
        return data;
      });
    })
    .finally(function () {
      delete schoolCapacityInflight[key];
    });

  return schoolCapacityInflight[key];
}

var sidaMajorLabelsInflight = {};

function fetchSidaMajorLabels(ids) {
  var list = Array.isArray(ids) ? ids : [];
  var uniq = Array.from(
    new Set(list.map(function (id) { return String(id || "").trim(); }).filter(Boolean)),
  );
  if (!uniq.length) return Promise.resolve({});
  var qs = uniq.map(encodeURIComponent).join(",");
  if (sidaMajorLabelsInflight[qs]) return sidaMajorLabelsInflight[qs];
  sidaMajorLabelsInflight[qs] = fetch("/api/v1/internship/majors/labels?ids=" + qs, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  })
    .then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || !body || body.ok === false) {
          throw new Error((body && body.message) || "خطا در دریافت برچسب رشته‌ها");
        }
        var labels = body.data || {};
        setSidaMajorLabelsCache(labels);
        return labels;
      });
    })
    .finally(function () {
      delete sidaMajorLabelsInflight[qs];
    });
  return sidaMajorLabelsInflight[qs];
}
