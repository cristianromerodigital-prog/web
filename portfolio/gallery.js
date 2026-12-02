let portfolioItems = [];
let lightboxItems = [];
let currentFilter = 'all';
let lightboxIndex = 0;
let stopPreviewEffects = () => {};
let portfolioRenderVersion = 0;

function renderPortfolioFilters() {
  try {
    const cats = JSON.parse(localStorage.getItem('crd_categories'));
    if(!cats || !cats.length) return;
    const enabled = cats.filter(c => c.enabled);
    if(!enabled.length) return;
    const container = document.querySelector('#portfolio .portfolio-filters');
    if(!container) return;
    container.innerHTML = '<button class="filter-btn active" data-filter="all">Todos</button>' +
      enabled.map(c => `<button class="filter-btn" data-filter="${escAttr(c.key)}">${escAttr(c.key === 'casamiento' ? container.dataset.weddingLabel || c.name : c.name)}</button>`).join('');
    // Re-attach filter events
    container.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderPortfolio();
      });
    });
  } catch(e) {}
}

function shuffleArray(arr) {
  for(let i = arr.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]] = [arr[j],arr[i]];
  }
  return arr;
}

function renderPortfolio(previousItems) {
  const grid = document.getElementById('portfolio-grid');
  const empty = document.getElementById('portfolio-empty');
  const fastPreview = grid.hasAttribute('data-fast-preview');
  stopPreviewEffects();
  const renderVersion = ++portfolioRenderVersion;
  let items = S.get('crd_portfolio') || [];
  items = shuffleArray([...items]);
  const _pool = currentFilter === 'all' ? items : items.filter(i => i.category === currentFilter);
  const filtered = previousItems || (currentFilter === 'all' ? _pool.slice(0, 20) : _pool);
  const photoLayout = typeof PortfolioPhotoLayout === 'undefined' ? null : PortfolioPhotoLayout;
  const columnCount = window.matchMedia('(max-width:768px)').matches ? 2 :
    window.matchMedia('(max-width:1024px)').matches ? 3 : 4;
  const arranged = photoLayout && filtered.some(item => photoLayout.known(item.url)?.[0] !== false)
    ? photoLayout.arrange(filtered, columnCount) : null;
  grid.classList.toggle('portfolio-arranged', Boolean(arranged));
  portfolioItems = arranged?.ordered || filtered;
  lightboxItems = portfolioItems.filter(i => i.url);

  if (photoLayout) {
    const unknown = [...new Set(filtered.map(item => item.url))]
      .filter(url => photoLayout.known(url) === undefined);
    if (unknown.length) {
      (async () => {
        for (let index = 0; index < unknown.length && renderVersion === portfolioRenderVersion; index += 12) {
          await Promise.all(unknown.slice(index, index + 12).map(url => photoLayout.inspect(url)));
        }
        if (renderVersion === portfolioRenderVersion && !document.getElementById('lightbox').classList.contains('open')) {
          renderPortfolio(filtered);
        }
      })();
    }
  }
  if (!filtered.length) { grid.innerHTML=''; empty.style.display='block'; return; }
  empty.style.display='none';
  const markup = new Map(portfolioItems.map((item, idx) => {
    const preview = fastPreview && /^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+$/.test(item.url);
    const crop = typeof PortfolioCrop === 'undefined' ? null : PortfolioCrop.normalize(item.crop);
    const aspect = photoLayout?.known(item.url)?.[1];
    const imageStyle = crop ? PortfolioCrop.imageStyle(crop) :
      Number.isFinite(aspect) && aspect > 0 ? 'aspect-ratio:auto ' + aspect : '';
    return [item, `
    <div class="portfolio-item${fastPreview ? ' in-view' : ''} ${item.wide ? 'wide' : ''}" data-idx="${idx}" data-filter="${escAttr(item.category)}"${crop && item.url ? ` style="${PortfolioCrop.frameStyle(crop)}"` : ''}>
      ${item.url
        ? `<img src="${escAttr(preview ? item.url + '=w640-rw' : item.url)}" alt="${escAttr(item.title)}" loading="lazy"${fastPreview ? ' decoding="async"' : ''}${imageStyle ? ` style="${imageStyle}"` : ''}>`
        : `<div class="portfolio-placeholder"><svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="opacity:0.2"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg><span>${escAttr(item.title)}</span></div>`
      }
      <div class="portfolio-item-overlay">
        <div class="portfolio-item-info">
          <div class="portfolio-item-cat">${escAttr(item.category)}</div>
          <div class="portfolio-item-title">${escAttr(item.title)}</div>
        </div>
      </div>
    </div>
  `];
  }));
  grid.innerHTML = arranged
    ? `<div style="--portfolio-columns:${columnCount};--portfolio-gap:${fastPreview ? 8 : 2}px">
        <div class="portfolio-columns">${arranged.columns.map(column =>
          `<div>${column.map(item => markup.get(item)).join('')}</div>`).join('')}</div>
        ${arranged.featured.map(item => markup.get(item)).join('')}
        ${arranged.overflow.map(item => `<div class="portfolio-overflow-photo">${markup.get(item)}</div>`).join('')}
      </div>`
    : [...markup.values()].join('');
  const photos = grid.querySelectorAll('.portfolio-item');
  if (fastPreview) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ready = new Set();
    let revealTimer = null;

    function revealNext() {
      revealTimer = null;
      const visible = [...ready].flatMap(photo => {
        const rect = photo.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < window.innerHeight ? [{ photo, rect }] : [];
      });
      visible.sort((a, b) => Math.abs(a.rect.top - b.rect.top) < 8
        ? a.rect.left - b.rect.left
        : a.rect.top - b.rect.top);
      if (!visible.length) return;

      const { photo } = visible[0];
      ready.delete(photo);
      revealObserver.unobserve(photo);
      photo.style.opacity = '';
      photo.animate(
        [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      revealTimer = setTimeout(revealNext, 135);
    }

    const revealObserver = reducedMotion ? null : new IntersectionObserver(entries => {
      entries.forEach(({target, isIntersecting}) => {
        if (isIntersecting) ready.add(target);
        else ready.delete(target);
      });
      if (ready.size && revealTimer === null) revealNext();
    });
    const preloadObserver = new IntersectionObserver(entries => {
      entries.forEach(({target, isIntersecting}) => {
        if (!isIntersecting) return;
        target.loading = 'eager';
        preloadObserver.unobserve(target);
      });
    }, {rootMargin:'500px 0px'});
    let active = true;
    stopPreviewEffects = () => {
      active = false;
      preloadObserver.disconnect();
      revealObserver?.disconnect();
      clearTimeout(revealTimer);
    };

    photos.forEach(photo => {
      const img = photo.querySelector('img');
      if (!img) return;
      const original = portfolioItems[Number(photo.dataset.idx)].url;
      preloadObserver.observe(img);
      if (img.getAttribute('src') !== original) {
        img.addEventListener('error', () => { img.src = original; }, { once: true });
      }
      if (!revealObserver) return;
      photo.style.opacity = '0';
      const revealWhenVisible = () => { if (active) revealObserver.observe(photo); };
      if (img.complete && img.naturalWidth) revealWhenVisible();
      else {
        img.addEventListener('load', revealWhenVisible, { once: true });
        img.addEventListener('error', () => {
          if (img.getAttribute('src') === original && img.complete) photo.style.opacity = '';
        });
      }
    });
  }
  photos.forEach((el, i) => {
    if (!fastPreview) setTimeout(() => el.classList.add('in-view'), i * 60);
    el.addEventListener('click', () => openLightbox(parseInt(el.dataset.idx)));
  });
}

document.querySelectorAll('#portfolio .filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#portfolio .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderPortfolio();
  });
});

for (const breakpoint of ['(max-width:768px)', '(max-width:1024px)']) {
  window.matchMedia(breakpoint).addEventListener('change', () => {
    if (typeof PortfolioPhotoLayout !== 'undefined') renderPortfolio();
  });
}

function openLightbox(idx) {
  const item = portfolioItems[idx];
  if (!item || !item.url) return;
  lightboxIndex = lightboxItems.findIndex(i => i.id === item.id);
  if (lightboxIndex < 0) lightboxIndex = 0;
  showLightboxItem();
}
function showLightboxItem() {
  const item = lightboxItems[lightboxIndex];
  if (!item) return;
  document.getElementById('lightbox-img').src = item.url;
  const cap = document.getElementById('lightbox-caption');
  const cnt = document.getElementById('lightbox-counter');
  if(cap) cap.textContent = item.title + ' · ' + item.category;
  if(cnt) cnt.textContent = (lightboxIndex+1) + ' / ' + lightboxItems.length;
  document.getElementById('lightbox').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('open');
  document.body.style.overflow = '';
}
document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
document.getElementById('lightbox').addEventListener('click', e => { if(e.target===e.currentTarget) closeLightbox(); });
document.getElementById('lightbox-prev').addEventListener('click', e => { e.stopPropagation(); if(!lightboxItems.length) return; lightboxIndex = (lightboxIndex-1+lightboxItems.length)%lightboxItems.length; showLightboxItem(); });
document.getElementById('lightbox-next').addEventListener('click', e => { e.stopPropagation(); if(!lightboxItems.length) return; lightboxIndex = (lightboxIndex+1)%lightboxItems.length; showLightboxItem(); });
document.addEventListener('keydown', e => {
  if(e.key==='Escape') closeLightbox();
  const lb = document.getElementById('lightbox');
  if(!lb || !lb.classList.contains('open') || !lightboxItems.length) return;
  if(e.key==='ArrowRight') { lightboxIndex=(lightboxIndex+1)%lightboxItems.length; showLightboxItem(); }
  if(e.key==='ArrowLeft') { lightboxIndex=(lightboxIndex-1+lightboxItems.length)%lightboxItems.length; showLightboxItem(); }
});

function initPortfolioReveal() {
  const grid = document.getElementById('portfolio-grid');
  if (!grid) return;
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const items = entry.target.querySelectorAll('.portfolio-item');
        items.forEach((item, i) => {
          setTimeout(() => item.classList.add('in-view'), i * 80);
        });
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.05 });
  revealObserver.observe(grid);
}
