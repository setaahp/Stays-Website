import type { Map as LeafletMap } from 'leaflet';
import L from 'leaflet';
import { applyLeafletTileGapFix } from './leafletTileFix';

export type ClickToScrollZoomHandle = {
  destroy: () => void;
  isActive: () => boolean;
};

type Options = {
  /** Called whenever scroll-wheel zoom becomes active/inactive. */
  onChange?: (active: boolean) => void;
};

/**
 * Scroll-wheel zoom stays OFF until the user clicks/taps the map; turns OFF again
 * on mouseleave. Does NOT stopPropagation on wheel — so the page can still scroll
 * when the cursor is over the map.
 */
export function bindClickToScrollZoom(
  map: LeafletMap,
  container: HTMLElement,
  opts?: Options,
): ClickToScrollZoomHandle {
  applyLeafletTileGapFix();

  let active = false;

  const setActive = (next: boolean) => {
    if (active === next) return;
    active = next;
    if (next) map.scrollWheelZoom.enable();
    else map.scrollWheelZoom.disable();
    container.classList.toggle('is-wheel-active', next);
    opts?.onChange?.(next);
  };

  map.scrollWheelZoom.disable();
  container.classList.remove('is-wheel-active');

  const onActivate = (e: Event) => {
    const t = e.target;
    if (t instanceof Element && t.closest('button, a, input, label, .zw-map-zoom-controls')) {
      return;
    }
    setActive(true);
  };
  const onDeactivate = () => setActive(false);

  container.addEventListener('mousedown', onActivate);
  container.addEventListener('touchstart', onActivate, { passive: true });
  container.addEventListener('mouseleave', onDeactivate);

  const onZoomEnd = () => {
    if (!active && map.scrollWheelZoom.enabled()) map.scrollWheelZoom.disable();
  };
  map.on('zoomend', onZoomEnd);

  return {
    destroy: () => {
      container.removeEventListener('mousedown', onActivate);
      container.removeEventListener('touchstart', onActivate);
      container.removeEventListener('mouseleave', onDeactivate);
      map.off('zoomend', onZoomEnd);
      map.scrollWheelZoom.disable();
      container.classList.remove('is-wheel-active');
      active = false;
    },
    isActive: () => active,
  };
}

/** react-leaflet helper — call from a child of MapContainer. */
export function attachClickToScrollZoomToMap(
  map: LeafletMap,
  opts?: Options,
): ClickToScrollZoomHandle {
  applyLeafletTileGapFix();
  const container = map.getContainer();
  const wrap = (container.parentElement as HTMLElement | null) ?? container;
  L.DomUtil.addClass(wrap, 'zw-map-click-to-zoom');
  return bindClickToScrollZoom(map, wrap, opts);
}
