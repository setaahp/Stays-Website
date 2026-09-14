import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { attachClickToScrollZoomToMap } from '../../utils/leafletClickToZoom';
import { applyLeafletTileGapFix, bindMapRepaintOnPageScroll } from '../../utils/leafletTileFix';

type Props = {
  onActiveChange?: (active: boolean) => void;
};

/** Scroll-wheel zoom gate + tile/scroll repaint fixes for react-leaflet maps. */
export function ClickToScrollZoom({ onActiveChange }: Props) {
  const map = useMap();

  useEffect(() => {
    applyLeafletTileGapFix();
    map.scrollWheelZoom.disable();
    const zoom = attachClickToScrollZoomToMap(map, {
      onChange: (active) => onActiveChange?.(active),
    });
    const unbindScroll = bindMapRepaintOnPageScroll(map);
    return () => {
      zoom.destroy();
      unbindScroll();
    };
    // onActiveChange is read via stable setState from parents; omit to avoid rebind loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  return null;
}
