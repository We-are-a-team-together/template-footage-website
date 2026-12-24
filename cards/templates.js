'use strict';
/* Website_creator digital business cards — ONE shared file, 20 templates.
   Sealed: every template renders from the card data only. Unknown or broken
   template id falls back to the safe fallback layout, never a blank page.
   Phone and email are tappable icons only — never written out on the card.
   Nothing about any person or business is hard-coded here. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CardTemplates = api;
})(typeof window !== 'undefined' ? window : this, function () {

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeUrl(v) {
    var u = String(v || '').trim();
    if (!u) return '';
    if (/^(https?:|tel:|mailto:)/i.test(u)) return u;
    if (/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u)) return 'https://' + u;
    if (/^[\w./-]+$/.test(u) && u.indexOf('..') < 0) return u; /* repo file path */
    return '';
  }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join('') || '?';
  }
  /* Stable clean slug naming company + person, e.g. example-builders-jane-doe.
     Created once; changing the displayed name later never changes the slug,
     so a link already written to a printed NFC card keeps working. */
  function buildSlug(businessName, personName) {
    function part(s) {
      return String(s || '').toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
    var slug = [part(businessName), part(personName)].filter(Boolean).join('-');
    return slug || 'card';
  }
  function uniqueSlug(slug, taken) {
    var base = slug, n = 2;
    while ((taken || []).indexOf(slug) >= 0) { slug = base + '-' + n; n += 1; }
    return slug;
  }
  /* vCard 3.0 — one Save tap saves the full contact. */
  function vEsc(v) {
    return String(v || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function buildVCard(card) {
    card = card || {};
    var parts = String(card.name || '').trim().split(/\s+/);
    var family = parts.length > 1 ? parts.slice(1).join(' ') : '';
    var given = parts[0] || '';
    var lines = ['BEGIN:VCARD', 'VERSION:3.0'];
    lines.push('N:' + vEsc(family) + ';' + vEsc(given) + ';;;');
    lines.push('FN:' + vEsc(card.name || ''));
    if (card.businessName) lines.push('ORG:' + vEsc(card.businessName));
    if (card.role) lines.push('TITLE:' + vEsc(card.role));
    if (card.phone) lines.push('TEL;TYPE=CELL:' + vEsc(card.phone));
    if (card.email) lines.push('EMAIL;TYPE=INTERNET:' + vEsc(card.email));
    var site = safeUrl(card.website);
    if (site) lines.push('URL:' + vEsc(site));
    (card.links || []).forEach(function (l) {
      var u = safeUrl(l && l.url);
      if (u) lines.push('URL:' + vEsc(u));
    });
    var note = [card.slogan, card.tagline, card.description].filter(Boolean).join(' — ');
    if (note) lines.push('NOTE:' + vEsc(note));
    lines.push('END:VCARD');
    return lines.join('\r\n') + '\r\n';
  }
  /* Static per-card share-preview page (cards/<slug>/index.html), rewritten
     on every admin Save. WhatsApp/Facebook crawlers do not run JavaScript,
     so the og: tags are baked in here; humans are sent on to the living
     card page. og:image should be absolute — pass the site domain. */
  function buildPreviewPage(card, siteDomain) {
    card = card || {};
    var title = [card.name, card.role, card.businessName].filter(Boolean).join(' — ');
    var desc = card.tagline || card.slogan || card.description || title;
    var img = card.previewImage || card.logo || card.photo || '';
    var domain = String(siteDomain || '').trim().replace(/\/+$/, '');
    if (domain && !/^https?:\/\//i.test(domain)) domain = 'https://' + domain;
    var absImg = img && domain && !/^https?:\/\//i.test(img)
      ? domain + '/' + img.replace(/^\//, '') : img;
    var target = '../../card.html?c=' + encodeURIComponent(card.slug || '');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(title) + '</title>\n' +
      '<meta property="og:type" content="profile">\n' +
      '<meta property="og:title" content="' + esc(title) + '">\n' +
      '<meta property="og:description" content="' + esc(desc) + '">\n' +
      (absImg ? '<meta property="og:image" content="' + esc(absImg) + '">\n' +
        '<meta name="twitter:image" content="' + esc(absImg) + '">\n' +
        '<link rel="icon" href="' + esc(absImg) + '">\n' +
        '<link rel="apple-touch-icon" href="' + esc(absImg) + '">\n' : '') +
      '<meta name="twitter:card" content="summary_large_image">\n' +
      '<meta http-equiv="refresh" content="0; url=' + esc(target) + '">\n' +
      '</head>\n<body style="margin:0;background:#14213d">\n' +
      '<script>location.replace(' + JSON.stringify(target) + ');<\/script>\n' +
      '</body>\n</html>\n';
  }

  var ICONS = {
    phone: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm7 6h-3a15 15 0 0 0-1.3-3.6A8 8 0 0 1 19 8zM12 4a13 13 0 0 1 1.9 4h-3.8A13 13 0 0 1 12 4zM4.3 14a8.2 8.2 0 0 1 0-4h3.3a16 16 0 0 0 0 4H4.3zm.7 2h3a15 15 0 0 0 1.3 3.6A8 8 0 0 1 5 16zm3-8H5a8 8 0 0 1 4.3-3.6A15 15 0 0 0 8 8zm4 12a13 13 0 0 1-1.9-4h3.8A13 13 0 0 1 12 20zm2.3-6H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.4 5.6A15 15 0 0 0 16 16h3a8 8 0 0 1-4.3 3.6zM16.4 14a16 16 0 0 0 0-4h3.3a8.2 8 0 0 1 0 4h-3.3z"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3.9 12a5 5 0 0 1 5-5h4v2h-4a3 3 0 0 0 0 6h4v2h-4a5 5 0 0 1-5-5zm7-1h6v2h-6v-2zm4.2-4h-4V5h4a5 5 0 0 1 0 10h-4v-2h4a3 3 0 0 0 0-6z" transform="translate(-1 2)"/></svg>'
  };

  function defaults(card) {
    var c = Object.assign({}, card || {});
    c.colours = Object.assign(
      { background: '#14213d', text: '#ffffff', accent: '#f2c14e', panel: '#ffffff', panelText: '#1d2733' },
      c.colours || {});
    c.fonts = Object.assign(
      { heading: "Georgia, 'Times New Roman', serif", body: 'Arial, Helvetica, sans-serif' },
      c.fonts || {});
    c.sizes = Object.assign({ name: 1.9, body: 1 }, c.sizes || {});
    c.links = Array.isArray(c.links) ? c.links : [];
    return c;
  }
  function photoHtml(c, style) {
    var src = safeUrl(c.photo);
    if (src) return '<img alt="" src="' + esc(src) + '" style="' + style + 'object-fit:cover;object-position:top center;display:block">';
    return '<div aria-hidden="true" style="' + style + 'display:flex;align-items:center;justify-content:center;' +
      'background:' + esc(c.colours.accent) + ';color:' + esc(c.colours.background) + ';font-weight:700;font-size:2rem;' +
      'font-family:' + esc(c.fonts.heading) + '">' + esc(initials(c.name)) + '</div>';
  }
  function logoHtml(c, style) {
    var src = safeUrl(c.logo);
    if (!src) return '';
    return '<img alt="' + esc(c.businessName || '') + '" src="' + esc(src) + '" style="' + style + 'object-fit:contain;display:block">';
  }
  function iconBtn(href, label, icon, c, filled) {
    return '<a href="' + esc(href) + '" aria-label="' + esc(label) + '" title="' + esc(label) + '" ' +
      'style="width:52px;height:52px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;' +
      'text-decoration:none;border:2px solid ' + esc(c.colours.accent) + ';' +
      (filled ? 'background:' + esc(c.colours.accent) + ';color:' + esc(c.colours.background)
              : 'color:' + esc(c.colours.accent)) + '">' + icon + '</a>';
  }
  /* Phone/email: icons only, values never printed. Website/social: icon +
     the owner's own label (never the raw address unless they label it so). */
  function iconRow(c, filled) {
    var out = [];
    if (c.phone) out.push(iconBtn('tel:' + String(c.phone).replace(/[^+\d]/g, ''), 'Call', ICONS.phone, c, filled));
    if (c.email) out.push(iconBtn('mailto:' + c.email, 'Email', ICONS.mail, c, filled));
    var site = safeUrl(c.website);
    if (site) out.push(iconBtn(site, 'Website', ICONS.globe, c, filled));
    return out.length
      ? '<div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin:18px 0">' + out.join('') + '</div>'
      : '';
  }
  function linkPills(c, dark) {
    var glyphs={linkedin:'in',facebook:'f',instagram:'◎',whatsapp:'✆',youtube:'▶',tiktok:'♪',x:'𝕏',twitter:'𝕏',website:'◎',reviews:'★',google:'G'};
    var pills = c.links.filter(function (l) { return l && safeUrl(l.url); }).map(function (l) {
      var key=String(l.platform||l.label||'').toLowerCase().replace(/[^a-z]/g,'');
      var g=glyphs[key];
      if(g) return '<a href="'+esc(safeUrl(l.url))+'" target="_blank" rel="noopener" aria-label="'+esc(l.label||key)+'" title="'+esc(l.label||key)+'" style="width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;text-decoration:none;font-weight:700;font-size:1.05rem;border:2px solid '+esc(c.colours.accent)+';color:'+esc(c.colours.accent)+'">'+g+'</a>';
      return '<a href="' + esc(safeUrl(l.url)) + '" target="_blank" rel="noopener" style="display:inline-block;padding:8px 16px;border-radius:999px;text-decoration:none;font-size:.92rem;border:1px solid ' + esc(c.colours.accent) + ';color:' + esc(dark ? c.colours.panelText : c.colours.text) + '">' + esc(l.label || 'Link') + '</a>';
    });
    return pills.length ? '<div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;align-items:center;margin:6px 0 4px">' + pills.join('') + '</div>' : '';
  }
  function nameBlock(c, align, colour) {
    var col = colour || c.colours.text;
    var h = '<div style="text-align:' + align + '">';
    if (c.name) h += '<div style="font-family:' + esc(c.fonts.heading) + ';font-size:' +
      Number(c.sizes.name || 1.9) + 'rem;line-height:1.15;color:' + esc(col) + '">' + esc(c.name) + '</div>';
    if (c.role) h += '<div style="color:' + esc(c.colours.accent) + ';letter-spacing:.08em;text-transform:uppercase;' +
      'font-size:.82rem;margin-top:6px">' + esc(c.role) + '</div>';
    if (c.businessName) h += '<div style="font-size:.95rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;margin-top:14px;color:' +
      esc(c.colours.accent) + '">' + esc(c.businessName) + '</div>';
    if (c.slogan) h += '<div style="font-style:italic;opacity:.85;margin-top:2px;color:' + esc(col) + '">' + esc(c.slogan) + '</div>';
    if (c.tagline) h += '<div style="margin:16px auto 0;max-width:88%;font-family:' + esc(c.fonts.heading) +
      ';font-style:italic;font-size:1.08rem;color:' + esc(col) + '">' + esc(c.tagline) + '</div>' +
      '<div style="width:54px;height:2px;background:' + esc(c.colours.accent) + ';margin:16px auto 0;opacity:.8"></div>';
    if (c.description) h += '<p style="margin:14px auto 0;max-width:92%;font-size:.92rem;line-height:1.6;color:' + esc(col) + ';opacity:.78">' +
      esc(c.description).replace(/\n/g, '<br>') + '</p>';
    return h + '</div>';
  }
  function buttons(c) {
    var base = 'flex:1;padding:15px 10px;border-radius:12px;font-size:1.05rem;font-weight:700;cursor:pointer;' +
      'font-family:' + esc(c.fonts.body) + ';border:2px solid ' + esc(c.colours.accent) + ';';
    return '<div style="position:sticky;bottom:12px;z-index:5;display:flex;gap:12px;margin-top:20px;background:'+esc(c.colours.background)+';padding:10px;border-radius:16px;box-shadow:0 8px 28px rgba(0,0,0,.35)">' +
      '<button type="button" data-card-action="save" style="' + base + 'background:' + esc(c.colours.accent) +
      ';color:' + esc(c.colours.background) + '">Save</button>' +
      '<button type="button" data-card-action="share" style="' + base + 'background:transparent;color:' +
      esc(c.colours.accent) + '">Share</button></div>';
  }
  function shell(c, inner, extra) {
    return '<article style="max-width:430px;margin:0 auto;min-height:100dvh;box-sizing:border-box;' +
      'background:' + esc(c.colours.background) + ';color:' + esc(c.colours.text) +
      ';font-family:' + esc(c.fonts.body) + ';font-size:' + Number(c.sizes.body || 1) + 'rem;' +
      (extra || '') + '">' + inner + '</article>';
  }
  function pad(inner) { return '<div style="padding:26px 24px 34px">' + inner + '</div>'; }
  function centreLogo(c, h) {
    var l = logoHtml(c, 'height:' + (h || 54) + 'px;max-width:78%;margin:0 auto;');
    return l ? '<div style="text-align:center;margin-bottom:16px">' + l + '</div>' : '';
  }

  /* Each template: suggested palette/fonts applied when picked in admin
     (owner can change every colour/font/size afterwards). */
  var T = [
    { id: 1, name: 'Classic Header', layout: 'header',
      suggest: { background: '#14213d', text: '#ffffff', accent: '#f2c14e', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 2, name: 'Printed Card', layout: 'frame',
      suggest: { background: '#101d33', text: '#ffffff', accent: '#c9a227', panel: '#101d33', panelText: '#ffffff' } },
    { id: 3, name: 'Photo and Panel', layout: 'panel',
      suggest: { background: '#f5efe3', text: '#1d2733', accent: '#b8860b', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 4, name: 'Minimal Dark', layout: 'minimal',
      suggest: { background: '#111111', text: '#ffffff', accent: '#ffffff', panel: '#111111', panelText: '#ffffff' } },
    { id: 5, name: 'Diagonal Split', layout: 'diagonal',
      suggest: { background: '#14213d', text: '#ffffff', accent: '#f2c14e', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 6, name: 'Light Frame', layout: 'lightframe',
      suggest: { background: '#f7f3ea', text: '#14213d', accent: '#14213d', panel: '#14213d', panelText: '#ffffff' } },
    { id: 7, name: 'Centred Portrait', layout: 'centred',
      suggest: { background: '#ffffff', text: '#1d2733', accent: '#146c2e', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 8, name: 'Side Rail', layout: 'rail',
      suggest: { background: '#ffffff', text: '#1d2733', accent: '#0f766e', panel: '#f0fdfa', panelText: '#1d2733' } },
    { id: 9, name: 'Logo Strip', layout: 'logostrip',
      suggest: { background: '#1f2937', text: '#ffffff', accent: '#38bdf8', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 10, name: 'Bottom Sheet', layout: 'sheet',
      suggest: { background: '#312e81', text: '#ffffff', accent: '#fbbf24', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 11, name: 'Serif Elegant', layout: 'serif',
      suggest: { background: '#faf7f0', text: '#3b2f2f', accent: '#9a7b4f', panel: '#faf7f0', panelText: '#3b2f2f' } },
    { id: 12, name: 'Bold Blocks', layout: 'blocks',
      suggest: { background: '#0b3d2e', text: '#ffffff', accent: '#ffd166', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 13, name: 'Round Badge', layout: 'badge',
      suggest: { background: '#7f1d1d', text: '#ffffff', accent: '#fde68a', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 14, name: 'Two Column', layout: 'columns',
      suggest: { background: '#ffffff', text: '#1d2733', accent: '#b45309', panel: '#fff7ed', panelText: '#1d2733' } },
    { id: 15, name: 'Gradient Header', layout: 'gradient',
      suggest: { background: '#0ea5e9', text: '#ffffff', accent: '#083344', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 16, name: 'Outline Whitespace', layout: 'outline',
      suggest: { background: '#ffffff', text: '#111827', accent: '#111827', panel: '#ffffff', panelText: '#111827' } },
    { id: 17, name: 'Corner Ribbon', layout: 'ribbon',
      suggest: { background: '#1e3a5f', text: '#ffffff', accent: '#e11d48', panel: '#ffffff', panelText: '#1d2733' } },
    { id: 18, name: 'Stacked Bands', layout: 'bands',
      suggest: { background: '#27272a', text: '#ffffff', accent: '#a3e635', panel: '#3f3f46', panelText: '#ffffff' } },
    { id: 19, name: 'Photo Right', layout: 'photoright',
      suggest: { background: '#fdf6ec', text: '#292524', accent: '#c2410c', panel: '#ffffff', panelText: '#292524' } },
    { id: 20, name: 'Footer Bar', layout: 'footerbar',
      suggest: { background: '#ffffff', text: '#1d2733', accent: '#14213d', panel: '#14213d', panelText: '#ffffff' } }
  ];

  function renderLayout(layout, c) {
    var A = c.colours.accent, B = c.colours.background, P = c.colours.panel, PT = c.colours.panelText;
    switch (layout) {
      case 'header':
        return shell(c, '<div style="background:' + esc(B) + ';padding:28px 24px 0;text-align:center">' +
          centreLogo(c) + photoHtml(c, 'width:132px;height:132px;border-radius:50%;margin:0 auto;border:4px solid ' + esc(A) + ';') +
          '</div>' + pad(nameBlock(c, 'center') + iconRow(c, true) + linkPills(c) + buttons(c)));
      case 'frame':
        return shell(c, pad('<div style="border:2px solid ' + esc(A) + ';outline:1px solid ' + esc(A) +
          ';outline-offset:6px;padding:28px 22px">' +
          '<div style="position:relative;margin-bottom:38px">' +
          photoHtml(c, 'width:84%;aspect-ratio:210/297;max-height:430px;border-radius:18px;margin:0 auto;') +
          (logoHtml(c,'position:absolute;right:14px;bottom:-30px;width:88px;height:88px;border-radius:50%;object-fit:cover;border:3px solid '+esc(A)+';background:#fff;')||'') +
          '</div>' +
          nameBlock(c, 'center') + iconRow(c) + linkPills(c) + buttons(c) + '</div>'));
      case 'panel':
        return shell(c, photoHtml(c, 'width:100%;height:300px;') +
          '<div style="background:' + esc(P) + ';color:' + esc(PT) + ';margin:-34px 16px 0;border-radius:20px;' +
          'padding:26px 22px 30px;box-shadow:0 12px 32px rgba(0,0,0,.18)">' + centreLogo(c, 44) +
          nameBlock(c, 'center', PT) + iconRow(c, true) + linkPills(c, true) + buttons(c) + '</div>' +
          '<div style="height:26px"></div>');
      case 'minimal':
        return shell(c, pad(centreLogo(c, 40) +
          '<div style="height:3px;background:' + esc(A) + ';width:56px;margin:10px 0 24px"></div>' +
          nameBlock(c, 'left') + iconRow(c) + linkPills(c) + buttons(c) +
          photoHtml(c, 'width:100%;height:220px;border-radius:14px;margin-top:26px;')));
      case 'diagonal':
        return shell(c, '<div style="background:linear-gradient(160deg,' + esc(A) + ' 0 34%,' + esc(B) +
          ' 34.2%);padding:30px 24px 8px;text-align:center">' + centreLogo(c) +
          photoHtml(c, 'width:128px;height:128px;border-radius:50%;margin:6px auto 0;border:4px solid #fff;') +
          '</div>' + pad(nameBlock(c, 'center') + iconRow(c, true) + linkPills(c) + buttons(c)));
      case 'lightframe':
        return shell(c, '<div style="padding:18px"><div style="background:' + esc(P) + ';color:' + esc(PT) +
          ';border-radius:22px;padding:30px 24px 34px;text-align:center">' + centreLogo(c) +
          photoHtml(c, 'width:120px;height:120px;border-radius:50%;margin:0 auto 18px;border:3px solid ' + esc(A) + ';') +
          nameBlock(c, 'center', PT) + iconRow(c) + linkPills(c) + buttons(c) + '</div></div>');
      case 'centred':
        return shell(c, pad(centreLogo(c, 46) +
          photoHtml(c, 'width:168px;height:168px;border-radius:50%;margin:8px auto 22px;border:5px solid ' + esc(A) + ';') +
          nameBlock(c, 'center') + iconRow(c, true) + linkPills(c, true) + buttons(c)));
      case 'rail':
        return shell(c, '<div style="display:flex;min-height:100dvh"><div style="width:14px;background:' + esc(A) +
          '"></div><div style="flex:1;padding:30px 24px 34px">' + centreLogo(c, 46) +
          photoHtml(c, 'width:118px;height:118px;border-radius:18px;margin-bottom:20px;') +
          nameBlock(c, 'left') + iconRow(c, true) + linkPills(c, true) + buttons(c) + '</div></div>');
      case 'logostrip':
        return shell(c, '<div style="background:#fff;padding:20px 24px;text-align:center">' +
          (logoHtml(c, 'height:64px;max-width:86%;margin:0 auto;') ||
            '<div style="font-family:' + esc(c.fonts.heading) + ';font-size:1.4rem;color:#1d2733">' + esc(c.businessName || '') + '</div>') +
          '</div>' + pad(photoHtml(c, 'width:124px;height:124px;border-radius:50%;margin:4px auto 20px;border:4px solid ' + esc(A) + ';') +
          nameBlock(c, 'center') + iconRow(c) + linkPills(c) + buttons(c)));
      case 'sheet':
        return shell(c, photoHtml(c, 'width:100%;height:340px;') +
          '<div style="background:' + esc(P) + ';color:' + esc(PT) + ';border-radius:28px 28px 0 0;margin-top:-44px;' +
          'position:relative;padding:30px 24px 36px">' + centreLogo(c, 42) + nameBlock(c, 'center', PT) +
          iconRow(c, true) + linkPills(c, true) + buttons(c) + '</div>');
      case 'serif':
        return shell(c, pad('<div style="text-align:center;letter-spacing:.35em;color:' + esc(A) + '">✦ ✦ ✦</div>' +
          '<div style="height:1px;background:' + esc(A) + ';margin:18px 30px"></div>' + centreLogo(c, 50) +
          photoHtml(c, 'width:112px;height:112px;border-radius:50%;margin:0 auto 20px;') +
          nameBlock(c, 'center') + '<div style="height:1px;background:' + esc(A) + ';margin:20px 30px 4px"></div>' +
          iconRow(c) + linkPills(c, true) + buttons(c)));
      case 'blocks':
        return shell(c, '<div style="background:' + esc(A) + ';padding:26px 24px;text-align:center">' + centreLogo(c, 48) +
          photoHtml(c, 'width:120px;height:120px;border-radius:16px;margin:0 auto;') + '</div>' +
          pad(nameBlock(c, 'center') + iconRow(c, true) + linkPills(c) + buttons(c)));
      case 'badge':
        return shell(c, pad('<div style="width:150px;height:150px;border-radius:50%;background:#fff;margin:6px auto 20px;' +
          'display:flex;align-items:center;justify-content:center;overflow:hidden;border:4px solid ' + esc(A) + '">' +
          (logoHtml(c, 'max-width:82%;max-height:82%;') || photoHtml(c, 'width:100%;height:100%;')) + '</div>' +
          nameBlock(c, 'center') + iconRow(c) + linkPills(c) + buttons(c)));
      case 'columns':
        return shell(c, '<div style="display:flex;min-height:100dvh"><div style="width:38%">' +
          photoHtml(c, 'width:100%;height:100%;min-height:100dvh;') + '</div>' +
          '<div style="flex:1;padding:30px 20px 34px">' + centreLogo(c, 42) + nameBlock(c, 'left') +
          iconRow(c, true) + linkPills(c, true) + buttons(c) + '</div></div>');
      case 'gradient':
        return shell(c, '<div style="background:linear-gradient(150deg,' + esc(B) + ',' + esc(A) +
          ');padding:32px 24px 26px;text-align:center;color:#fff">' + centreLogo(c) +
          photoHtml(c, 'width:126px;height:126px;border-radius:50%;margin:0 auto;border:4px solid #fff;') + '</div>' +
          '<div style="background:' + esc(P) + ';color:' + esc(PT) + ';padding:26px 24px 34px;min-height:46dvh">' +
          nameBlock(c, 'center', PT) + iconRow(c, true) + linkPills(c, true) + buttons(c) + '</div>');
      case 'outline':
        return shell(c, pad('<div style="border:1.5px solid ' + esc(A) + ';border-radius:4px;padding:34px 24px">' +
          centreLogo(c, 44) + photoHtml(c, 'width:104px;height:104px;border-radius:50%;margin:0 auto 22px;') +
          nameBlock(c, 'center') + iconRow(c) + linkPills(c, true) + buttons(c) + '</div>'));
      case 'ribbon':
        return shell(c, '<div style="position:relative;overflow:hidden"><div style="position:absolute;top:26px;right:-52px;' +
          'transform:rotate(38deg);background:' + esc(A) + ';color:#fff;padding:7px 60px;font-size:.8rem;letter-spacing:.14em">' +
          esc(c.role || 'CARD') + '</div>' + pad(centreLogo(c) +
          photoHtml(c, 'width:126px;height:126px;border-radius:50%;margin:10px auto 20px;border:4px solid ' + esc(A) + ';') +
          nameBlock(c, 'center') + iconRow(c, true) + linkPills(c) + buttons(c)) + '</div>');
      case 'bands':
        return shell(c, '<div style="background:' + esc(P) + ';padding:26px 24px;text-align:center">' + centreLogo(c, 46) +
          photoHtml(c, 'width:118px;height:118px;border-radius:50%;margin:0 auto;border:4px solid ' + esc(A) + ';') + '</div>' +
          '<div style="height:8px;background:' + esc(A) + '"></div>' +
          pad(nameBlock(c, 'center') + iconRow(c) + linkPills(c) + buttons(c)));
      case 'photoright':
        return shell(c, pad(centreLogo(c, 46) + '<div style="display:flex;gap:18px;align-items:center">' +
          '<div style="flex:1">' + nameBlock(c, 'left') + '</div>' +
          photoHtml(c, 'width:128px;height:128px;border-radius:50%;flex:none;border:4px solid ' + esc(A) + ';') +
          '</div>' + iconRow(c, true) + linkPills(c, true) + buttons(c)));
      case 'footerbar':
        return shell(c, '<div style="display:flex;flex-direction:column;min-height:100dvh"><div style="flex:1;padding:30px 24px 10px">' +
          centreLogo(c) + photoHtml(c, 'width:124px;height:124px;border-radius:50%;margin:0 auto 20px;') +
          nameBlock(c, 'center') + linkPills(c, true) + '</div>' +
          '<div style="background:' + esc(P) + ';color:' + esc(PT) + ';padding:8px 24px 30px">' +
          iconRow(c, true) + buttons(c) + '</div></div>');
      default:
        return null;
    }
  }
  function fallback(card) {
    var c = defaults(card);
    return shell(c, pad(centreLogo(c) +
      photoHtml(c, 'width:120px;height:120px;border-radius:50%;margin:0 auto 18px;') +
      nameBlock(c, 'center') + iconRow(c, true) + linkPills(c) + buttons(c)));
  }
  function render(card) {
    var c = defaults(card);
    var t = T.filter(function (x) { return x.id === Number(c.template); })[0];
    if (!t) return fallback(c);
    try {
      return renderLayout(t.layout, c) || fallback(c);
    } catch (e) {
      return fallback(c);
    }
  }
  return {
    templates: T, render: render, fallback: fallback, defaults: defaults,
    buildSlug: buildSlug, uniqueSlug: uniqueSlug, buildVCard: buildVCard,
    buildPreviewPage: buildPreviewPage, esc: esc, safeUrl: safeUrl
  };
});
