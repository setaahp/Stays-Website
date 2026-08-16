import { useRef, useState } from 'react';
import { INTRO_BULLETS, INTRO_VIDEO_POSTER, INTRO_VIDEO_SRC } from '../constants';

type Props = {
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
};

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path
        d="M6 6l12 12M18 6 6 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path d="M8 5.5v13l11-6.5L8 5.5z" fill="currentColor" />
    </svg>
  );
}

function BulletIcon() {
  return (
    <span className="host-wizard-intro__bullet-icon" aria-hidden>
      <svg viewBox="0 0 20 20" width="14" height="14">
        <circle cx="10" cy="10" r="4.5" fill="currentColor" />
      </svg>
    </span>
  );
}

export function IntroStep({ onConfirm, onClose, busy }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const hasVideo = Boolean(INTRO_VIDEO_SRC.trim());

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el || !hasVideo) return;
    if (el.paused) {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="host-wizard-intro">
      <div className="host-wizard-intro__card">
        <header className="host-wizard-intro__top">
          <button
            type="button"
            className="host-wizard-intro__close"
            onClick={onClose}
            aria-label="بستن و بازگشت به فهرست اقامتگاه‌ها"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="host-wizard-intro__media">
          {hasVideo ? (
            <>
              <video
                ref={videoRef}
                className="host-wizard-intro__video"
                src={INTRO_VIDEO_SRC}
                poster={INTRO_VIDEO_POSTER}
                playsInline
                preload="metadata"
                onEnded={() => setPlaying(false)}
                onPause={() => setPlaying(false)}
                onPlay={() => setPlaying(true)}
              />
              {!playing && (
                <button
                  type="button"
                  className="host-wizard-intro__play"
                  onClick={togglePlay}
                  aria-label="پخش ویدیو"
                >
                  <PlayIcon />
                </button>
              )}
            </>
          ) : (
            <>
              <img
                className="host-wizard-intro__poster"
                src={INTRO_VIDEO_POSTER}
                alt=""
              />
              <button
                type="button"
                className="host-wizard-intro__play"
                onClick={togglePlay}
                aria-label="ویدیوی راهنما به‌زودی"
                disabled
              >
                <PlayIcon />
              </button>
            </>
          )}
        </div>

        <h1 className="host-wizard-intro__title">
          میزبان عزیز ساباط، پیش از آغاز فرآیند، از تمامی جزئیات شرایط ثبت اقامتگاه آگاه شوید.
        </h1>

        <ul className="host-wizard-intro__bullets">
          {INTRO_BULLETS.map((text) => (
            <li key={text} className="host-wizard-intro__bullet">
              <BulletIcon />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <div className="host-wizard-intro__spacer" aria-hidden />

        <div className="host-wizard-intro__actions">
          <button
            type="button"
            className="btn btn-primary host-wizard-intro__cta"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'لطفاً صبر کن…' : 'تایید و شروع ثبت اقامتگاه'}
          </button>
        </div>
      </div>
    </div>
  );
}
