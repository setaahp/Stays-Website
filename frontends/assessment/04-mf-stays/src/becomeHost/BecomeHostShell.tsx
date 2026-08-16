import { useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { BH_QUICK, useBhTransition } from './motion';

function pathRank(pathname: string): number {
  if (pathname.startsWith('/host/become/service')) return 3;
  if (pathname.startsWith('/host/become/experience')) return 2;
  if (pathname.startsWith('/host/become/stay')) return 1;
  return 0;
}

/**
 * Overlapping page morph — never waits on a blank screen.
 * Exit fades out while the next route is already entering.
 */
export function BecomeHostShell() {
  const location = useLocation();
  const navType = useNavigationType();
  const transition = useBhTransition({
    ...BH_QUICK,
    duration: 0.45,
    ease: [0.22, 1, 0.36, 1],
  });

  const prevPathRef = useRef(location.pathname);
  const dirRef = useRef(1);

  if (prevPathRef.current !== location.pathname) {
    const nextRank = pathRank(location.pathname);
    const prevRank = pathRank(prevPathRef.current);
    dirRef.current = navType === 'POP' || nextRank < prevRank ? -1 : 1;
    prevPathRef.current = location.pathname;
  }

  const dir = dirRef.current;
  const isChooser = location.pathname.replace(/\/$/, '') === '/host/become';

  // Unlock document scroll as soon as we leave the chooser (don't wait for exit anim).
  useEffect(() => {
    if (!isChooser) {
      document.body.classList.remove('become-host-chooser-lock');
      document.body.style.removeProperty('overflow');
      document.documentElement.style.removeProperty('overflow');
    }
  }, [isChooser]);

  useEffect(() => {
    return () => {
      document.body.classList.remove('become-host-open');
      document.body.classList.remove('become-host-chooser-lock');
      document.body.style.removeProperty('overflow');
      document.documentElement.style.removeProperty('overflow');
    };
  }, []);

  return (
    <div className={`bh-shell${isChooser ? ' bh-shell--chooser' : ' bh-shell--fullscreen'}`}>
      <AnimatePresence initial={false} mode="sync">
        <motion.div
          key={location.pathname}
          className="bh-shell__page"
          initial={{ opacity: 0, x: dir * 40, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{
            opacity: 0,
            x: dir * -28,
            scale: 0.99,
            position: 'absolute',
            insetInline: 0,
            top: 0,
            width: '100%',
            pointerEvents: 'none',
            zIndex: 0,
          }}
          transition={transition}
          style={{ zIndex: 1 }}
        >
          <Outlet />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
