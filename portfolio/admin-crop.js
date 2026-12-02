(() => {
  const wide = document.getElementById('pm-wide');
  const editor = document.createElement('fieldset');
  editor.hidden = true;
  editor.style.cssText = 'margin:16px 0;padding:14px;border:1px solid rgba(255,255,255,.18);min-width:0';
  editor.innerHTML = `
    <legend>Recorte de la foto</legend>
    <label for="pm-crop-orientation">Formato</label>
    <select id="pm-crop-orientation" class="form-input">
      <option value="original">Original</option>
      <option value="vertical">Vertical (4:5)</option>
      <option value="horizontal">Horizontal (3:2)</option>
    </select>
    <div id="pm-crop-preview" style="width:100%;margin:12px auto 0;background:var(--black);overflow:hidden">
      <img alt="Vista previa del recorte" draggable="false" style="width:100%;display:block">
    </div>
    <div id="pm-crop-controls" hidden style="margin-top:12px">
      <p style="font-size:12px;margin-bottom:8px">Arrastrá la foto para encuadrarla o usá los controles.</p>
      <label style="display:block">Zoom <input type="range" id="pm-crop-zoom" min="1" max="3" step="0.01" value="1"></label>
      <label style="display:block">Posición horizontal <input type="range" id="pm-crop-x" min="0" max="100" step="0.1" value="50"></label>
      <label style="display:block">Posición vertical <input type="range" id="pm-crop-y" min="0" max="100" step="0.1" value="50"></label>
      <button type="button" class="btn-sm" id="pm-crop-reset">Centrar encuadre</button>
    </div>`;
  wide.parentElement.insertAdjacentElement('afterend', editor);

  const orientation = editor.querySelector('#pm-crop-orientation');
  const frame = editor.querySelector('#pm-crop-preview');
  const image = frame.querySelector('img');
  const controls = editor.querySelector('#pm-crop-controls');
  const zoom = editor.querySelector('#pm-crop-zoom');
  const x = editor.querySelector('#pm-crop-x');
  const y = editor.querySelector('#pm-crop-y');
  let drag;

  function readCrop() {
    return PortfolioCrop.normalize({ orientation: orientation.value, x: x.value, y: y.value, zoom: zoom.value });
  }

  function preview() {
    const crop = readCrop();
    controls.hidden = !crop;
    frame.style.cssText = 'width:100%;margin:12px auto 0;background:var(--black);overflow:hidden;' +
      (crop ? PortfolioCrop.frameStyle(crop) + 'max-width:' +
        (crop.orientation === 'vertical' ? '220px' : '360px') + ';touch-action:none;cursor:grab;' : 'max-width:360px;');
    image.style.cssText = 'display:block;' + (crop ? PortfolioCrop.imageStyle(crop) : 'width:100%;max-height:270px;object-fit:contain;');
  }

  editor.addEventListener('input', preview);
  editor.querySelector('#pm-crop-reset').addEventListener('click', () => {
    x.value = y.value = '50';
    zoom.value = '1';
    preview();
  });
  frame.addEventListener('pointerdown', event => {
    if (!readCrop() || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: Number(x.value), y: Number(y.value) };
    frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const rect = frame.getBoundingClientRect();
    x.value = drag.x - (event.clientX - drag.startX) * 100 / rect.width;
    y.value = drag.y - (event.clientY - drag.startY) * 100 / rect.height;
    preview();
  });
  frame.addEventListener('lostpointercapture', () => { drag = null; });

  const open = window.openPortfolioModal;
  window.openPortfolioModal = function(id) {
    const result = open.apply(this, arguments);
    const item = (S.get('crd_portfolio') || []).find(photo => photo.id === id);
    const crop = PortfolioCrop.normalize(item?.crop);
    editor.hidden = !item?.url;
    if (item?.url) image.src = item.url;
    else image.removeAttribute('src');
    orientation.value = crop?.orientation || 'original';
    x.value = crop?.x ?? 50;
    y.value = crop?.y ?? 50;
    zoom.value = crop?.zoom ?? 1;
    preview();
    return result;
  };

  const save = window.savePortfolioItems;
  window.savePortfolioItems = function() {
    if (editor.hidden || !editingId) return save.apply(this, arguments);
    const crop = readCrop();
    const id = editingId;
    const set = S.set;
    S.set = function(key, value) {
      if (key === 'crd_portfolio') {
        const item = value.find(photo => photo.id === id);
        if (item && crop) item.crop = crop;
        else if (item) delete item.crop;
      }
      return set.apply(this, arguments);
    };
    try { return save.apply(this, arguments); }
    finally { S.set = set; }
  };
})();
