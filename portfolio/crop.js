const PortfolioCrop = (() => {
  const ratios = { vertical: '4 / 5', horizontal: '3 / 2' };

  function clamp(value, min, max, fallback) {
    const number = Number(value);
    return value == null || !Number.isFinite(number) ? fallback : Math.min(max, Math.max(min, number));
  }

  function normalize(crop) {
    if (!crop || !Object.hasOwn(ratios, crop.orientation)) return null;
    return {
      orientation: crop.orientation,
      x: clamp(crop.x, 0, 100, 50),
      y: clamp(crop.y, 0, 100, 50),
      zoom: clamp(crop.zoom, 1, 3, 1)
    };
  }

  function frameStyle(crop) {
    return 'aspect-ratio:' + ratios[crop.orientation] + ';overflow:hidden;';
  }

  function imageStyle(crop) {
    const position = crop.x + '% ' + crop.y + '%';
    return 'width:100%;height:100%;object-fit:cover;object-position:' + position +
      ';transform-origin:' + position + ';transform:scale(' + crop.zoom + ');';
  }

  return { normalize, frameStyle, imageStyle };
})();
