import type { FormScoringSpecExtension, ScoringCriterionDef } from './types.js';

export type CriterionEntryMode = {
  /** مقدار از استعلام بنیاد شهید (سهمیه / وضعیت ایثارگری) */
  fillsFromInquiry: boolean;
  /** والد در ویزارد می‌تواند مقدار را وارد یا ویرایش کند */
  manualEntryAllowed: boolean;
};

/** تفسیر یکپارچهٔ inquiryLocked قدیمی + فیلدهای جدید */
export function resolveCriterionEntryMode(c: ScoringCriterionDef): CriterionEntryMode {
  if (c.inquiryLocked === true) {
    return { fillsFromInquiry: true, manualEntryAllowed: false };
  }
  return {
    fillsFromInquiry: c.fillsFromInquiry === true,
    manualEntryAllowed: c.manualEntryAllowed !== false,
  };
}

export function criterionVisibleInParentWizard(c: ScoringCriterionDef): boolean {
  return resolveCriterionEntryMode(c).manualEntryAllowed;
}

/** ردیف‌های فقط‌استعلامی در UI بارگذاری مدرک ندارند؛ نباید الزام پیوست بگیرند. */
export function criterionRequiresRowAttachment(
  c: ScoringCriterionDef,
  documentPolicy?: FormScoringSpecExtension['documentPolicy'],
): boolean {
  const mode = resolveCriterionEntryMode(c);
  if (mode.fillsFromInquiry && !mode.manualEntryAllowed) return false;
  const requireDocWhenPositive = documentPolicy?.requireDocumentWhenQuantityPositive === true;
  return requireDocWhenPositive || Boolean(c.documentRequired);
}

export function applyCriterionEntryModePatch(
  c: ScoringCriterionDef,
  patch: Partial<CriterionEntryMode>,
): ScoringCriterionDef {
  const cur = resolveCriterionEntryMode(c);
  const next: CriterionEntryMode = { ...cur, ...patch };
  const out: ScoringCriterionDef = {
    ...c,
    fillsFromInquiry: next.fillsFromInquiry,
    manualEntryAllowed: next.manualEntryAllowed,
  };
  if (next.fillsFromInquiry && !next.manualEntryAllowed) {
    out.inquiryLocked = true;
  } else {
    delete (out as { inquiryLocked?: boolean }).inquiryLocked;
  }
  return out;
}
