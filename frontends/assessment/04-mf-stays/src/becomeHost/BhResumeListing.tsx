import { IconHome, IconImage, IconPlus, IconSparkles } from '../design-system/icons';
import type { BecomeDraftKind } from './draftStorage';
import { BhIconSlot } from './shared';

type Props = {
  userName: string;
  kind: BecomeDraftKind;
  draftTitle: string;
  draftSubtitle?: string;
  draftPhoto?: string | null;
  onFinish: () => void;
  onStartNew: () => void;
};

const KIND_LABEL: Record<BecomeDraftKind, string> = {
  home: 'اقامتگاه',
  experience: 'تجربه',
  service: 'سرویس',
};

function firstName(full: string): string {
  const t = full.trim();
  if (!t) return 'میزبان';
  return t.split(/\s+/)[0] || t;
}

export function BhResumeListing({
  userName,
  kind,
  draftTitle,
  draftSubtitle,
  draftPhoto,
  onFinish,
  onStartNew,
}: Props) {
  const KindIcon = kind === 'experience' ? IconSparkles : kind === 'service' ? IconImage : IconHome;

  return (
    <div className="bh-resume" dir="rtl">
      <div className="bh-resume__inner">
        <h1 className="bh-resume__hello">خوش آمدید، {firstName(userName)}</h1>

        <section className="bh-resume__section">
          <h2 className="bh-resume__section-title">آگهی ناتمام را تمام کنید</h2>
          <button type="button" className="bh-resume__card" onClick={onFinish}>
            <div className="bh-resume__thumb">
              {draftPhoto ? (
                <img src={draftPhoto} alt="" />
              ) : (
                <BhIconSlot>
                  <KindIcon size={20} />
                </BhIconSlot>
              )}
            </div>
            <div className="bh-resume__card-body">
              <strong className="bh-resume__card-title">{draftTitle || `پیش‌نویس ${KIND_LABEL[kind]}`}</strong>
              {draftSubtitle ? <span className="bh-resume__card-sub">{draftSubtitle}</span> : null}
              <span className="bh-resume__card-meta">ادامه از جایی که رها کردید</span>
            </div>
          </button>
        </section>

        <section className="bh-resume__section">
          <h2 className="bh-resume__section-title">آگهی جدید بسازید</h2>
          <p className="bh-resume__lead">پیش‌نویس قبلی نگه داشته می‌شود؛ می‌توانید بعداً به آن برگردید.</p>
          <button type="button" className="bh-resume__new" onClick={onStartNew}>
            <span className="bh-resume__new-icon" aria-hidden>
              <IconPlus size={18} />
            </span>
            <span>
              <strong>شروع {KIND_LABEL[kind]} جدید</strong>
              <span className="bh-resume__new-sub">از مرحلهٔ اول، بدون بارگذاری پیش‌نویس</span>
            </span>
          </button>
        </section>
      </div>
    </div>
  );
}
