import L from 'leaflet';

let applied = false;

/**
 * Workaround for 1px hairline / “striped” gaps between Leaflet tiles.
 * Common when the map sits under border-radius + overflow clipping, or while
 * the page scrolls and the browser anti-aliases fractional CSS transforms.
 * @see https://github.com/Leaflet/Leaflet/issues/3575
 */
export function applyLeafletTileGapFix(): void {
  if (applied) return;
  applied = true;

  const proto = L.GridLayer.prototype as L.GridLayer & {
    _initTile: (tile: HTMLElement) => void;
  };
  const originalInitTile = proto._initTile;
  proto._initTile = function initTilePatched(this: L.GridLayer, tile: HTMLElement) {
    originalInitTile.call(this, tile);
    const size = this.getTileSize();
    tile.style.width = `${size.x + 1}px`;
    tile.style.height = `${size.y + 1}px`;
  };
}

function redrawTileLayers(map: L.Map): void {
  map.eachLayer((layer) => {
    if (layer instanceof L.GridLayer) {
      layer.redraw();
    }
  });
}

/**
 * Re-paint the map after the page scrolls (tiles sometimes tear in Chrome while
 * a clipped / rounded map moves through the viewport).
 */
export function bindMapRepaintOnPageScroll(map: L.Map): () => void {
  let ticking = false;
  let settleTimer: number | undefined;

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        if (!map.getContainer()?.isConnected) return;
        map.invalidateSize({ animate: false });
      });
    }
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      if (!map.getContainer()?.isConnected) return;
      redrawTileLayers(map);
    }, 140);
  };

  // Capture so we catch scroll on nested overflow containers (wizard main, etc.)
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });
  return () => {
    window.clearTimeout(settleTimer);
    window.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('scroll', onScroll, true);
  };
}
