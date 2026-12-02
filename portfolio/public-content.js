const PUBLIC_CONTENT_URL = 'https://web.cristian-romero-digital.workers.dev';
const PORTFOLIO_CONTENT_KEYS = ['crd_portfolio', 'crd_categories'];

async function loadFromCloud(keys) {
  try {
    await Promise.all(keys.map(async key => {
      const res = await fetch(PUBLIC_CONTENT_URL + '/' + key + '?t=' + Date.now()); // bypass cache
      const text = await res.text();
      if (text && text !== 'null') {
        localStorage.setItem(key, text); // always overwrite with cloud data
      }
    }));
  } catch(e) {
    console.log('Cloud sync failed, using localStorage:', e.message);
  }
}
// ── STORAGE HELPERS ──
const S = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)) } catch(e) { return null } },
  set: (k,v) => localStorage.setItem(k, JSON.stringify(v))
};

function escAttr(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function openWA(msgKey) {
  let c = {};
  try { c = JSON.parse(localStorage.getItem('crd_content')) || {}; } catch(e) {}
  // Read WA number from crd_content first, fallback to crd_settings
  let wa = (c.contact && c.contact.wa_number) || '';
  if(!wa) {
    try {
      const s = JSON.parse(localStorage.getItem('crd_settings')) || {};
      wa = (s.waSuffix || '5491100000000').replace(/[^0-9]/g,'');
    } catch(e) { wa = '5491100000000'; }
  }
  wa = wa.replace(/[^0-9]/g,'');
  const msgs = (c.cta_messages) || {};
  const defaultMsgs = {
    consultar: 'Hola! Me interesa consultar disponibilidad para mi evento.',
    portfolio: 'Hola! Quisiera ver más trabajos y consultar sobre sus servicios.',
    boda: 'Hola! Quisiera consultar sobre paquetes para mi boda.',
    xv: 'Hola! Quisiera consultar sobre paquetes para los 15 años.',
    servicios: 'Hola! Quisiera obtener más información sobre sus servicios.',
    precios: 'Hola! Quisiera consultar sobre precios y disponibilidad.',
    consultar_nav: 'Hola! Me interesa consultar disponibilidad.',
  };
  // Check if button is set to go to form instead
  const destinations = (c.cta_destinations) || {};
  if(destinations[msgKey] === 'form') {
    const contact = document.getElementById('contacto');
    if (contact) contact.scrollIntoView({behavior:'smooth'});
    else window.location.href = '/#contacto';
    return;
  }
  const text = msgs[msgKey] || defaultMsgs[msgKey] || defaultMsgs.consultar;
  window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank');
}
