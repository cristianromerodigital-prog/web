const PortfolioPhotoLayout = (() => {
  const drivePattern = /^https:\/\/lh3\.googleusercontent\.com\/d\/([\w-]+)$/;
  let stored;
  try { stored = JSON.parse(localStorage.getItem('crp_photo_metadata_v1')) || {}; }
  catch { stored = {}; }
  const cache = new Map(Object.entries(stored));
  const pending = new Map();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  function known(url) {
    if (!url) return [false, 1];
    const driveId = drivePattern.exec(url)?.[1];
    return driveId && Object.hasOwn(portfolioPhotoMetadata, driveId)
      ? portfolioPhotoMetadata[driveId] : cache.get(url);
  }

  function inspect(url) {
    if (known(url) !== undefined) return null;
    if (pending.has(url)) return pending.get(url);

    const job = new Promise(resolve => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      const timeout = setTimeout(() => resolve(null), 4500);
      image.onerror = () => { clearTimeout(timeout); resolve(null); };
      image.onload = () => {
        clearTimeout(timeout);
        try {
          context.clearRect(0, 0, 32, 32);
          context.drawImage(image, 0, 0, 32, 32);
          const data = context.getImageData(0, 0, 32, 32).data;
          let pixels = 0, chromatic = 0;
          for (let offset = 0; offset < data.length; offset += 4) {
            if (data[offset + 3] < 128) continue;
            const r = data[offset], g = data[offset + 1], b = data[offset + 2];
            pixels++;
            if (Math.max(r, g, b) - Math.min(r, g, b) > 12) chromatic++;
          }
          resolve(pixels ? [chromatic / pixels < 0.05, image.naturalWidth / image.naturalHeight] : null);
        } catch { resolve(null); }
      };
      image.src = drivePattern.test(url) ? url + '=w96-rw' : url;
    }).then(result => {
      cache.set(url, result);
      pending.delete(url);
      if (result && !url.startsWith('data:')) {
        stored[url] = result;
        try { localStorage.setItem('crp_photo_metadata_v1', JSON.stringify(stored)); } catch {}
      }
    });
    pending.set(url, job);
    return job;
  }

  function arrange(items, columnCount) {
    const columns = Array.from({ length: columnCount }, () => ({ photos: [], depth: 0 }));
    const overflow = [];
    const featured = [];
    const placements = [];
    const colorCount = items.filter(item => known(item.url)?.[0] === false).length;
    const monoCapacity = Math.ceil(colorCount * Math.ceil(columnCount / 2) / Math.floor(columnCount / 2));
    let monochromesPlaced = 0;

    items.forEach(item => {
      if (columnCount === 3 && item.wide) {
        featured.push(item);
        return;
      }
      const metadata = known(item.url);
      const mono = metadata?.[0] !== false;
      const ratio = item.crop?.orientation === 'vertical' ? 0.8 :
        item.crop?.orientation === 'horizontal' ? 1.5 : metadata?.[1] || 1.33;
      if (mono && monochromesPlaced >= monoCapacity) {
        overflow.push(item);
        return;
      }

      const eligible = mono ? columns.filter((_, index) => index % 2 === 0) : columns;
      const column = eligible.reduce((best, candidate) => candidate.depth < best.depth ? candidate : best);
      placements.push({ item, depth: column.depth, column: columns.indexOf(column) });
      column.photos.push(item);
      column.depth += 1 / ratio + 0.025;
      if (mono) monochromesPlaced++;
    });
    placements.sort((a, b) => a.depth - b.depth || a.column - b.column);
    return {
      columns: columns.map(column => column.photos),
      overflow,
      featured,
      ordered: placements.map(entry => entry.item).concat(featured, overflow)
    };
  }

  return { known, inspect, arrange };
})();
