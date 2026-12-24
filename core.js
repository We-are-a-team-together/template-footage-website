'use strict';
/* Website_creator core: renders header, menu and homepage from data.json.
   Branding comes from data only — nothing about a specific business is
   hard-coded here. Preview drafts arrive via sessionStorage from admin. */
(function () {
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function youtubeId(url) {
    var m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
  }

  /* Fix 17: enquiry queue. Visitor sees "sent" straight away; the
     enquiry is stored in their browser and every page of this site
     keeps retrying in the background until the sending service
     accepts it (7-day expiry). */
  var QUEUE_KEY = 'websiteCreatorEnquiryQueue';
  function readQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function writeQueue(q) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch (e) {}
  }
  function processQueue() {
    var now = Date.now();
    var q = readQueue().filter(function (item) {
      return item && item.url && now - item.created < 7 * 24 * 3600 * 1000;
    });
    writeQueue(q);
    q.filter(function (item) { return !item.next || item.next <= now; })
      .forEach(function (item) {
        var controller = window.AbortController ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
        fetch(item.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(item.payload),
          signal: controller ? controller.signal : undefined
        }).then(function (r) {
          if (!r.ok) throw new Error('send ' + r.status);
          writeQueue(readQueue().filter(function (x) { return x.id !== item.id; }));
        }).catch(function () {
          var delays = [30, 120, 300, 900, 3600];
          var current = readQueue();
          current.forEach(function (x) {
            if (x.id === item.id) {
              x.attempts = (x.attempts || 0) + 1;
              x.next = Date.now() + delays[Math.min(x.attempts - 1, delays.length - 1)] * 1000;
            }
          });
          writeQueue(current);
          setTimeout(processQueue, 31000);
        }).then(function () { if (timer) clearTimeout(timer); });
      });
  }
  function queueEnquiry(url, payload) {
    var q = readQueue();
    q.push({
      id: 'enq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      url: url, payload: payload, created: Date.now(), next: 0, attempts: 0
    });
    writeQueue(q);
    processQueue();
  }
  function applyBranding(data) {
    var b = data.business || {}, c = b.colours || {}, f = b.fonts || {};
    var root = document.documentElement.style;
    if (c.headerBackground) root.setProperty('--header-bg', c.headerBackground);
    if (c.headerText) root.setProperty('--header-text', c.headerText);
    if (c.pageBackground) root.setProperty('--page-bg', c.pageBackground);
    if (c.bodyText) root.setProperty('--body-text', c.bodyText);
    if (f.heading) root.setProperty('--heading-font', f.heading);
    if (f.body) root.setProperty('--body-font', f.body);
    document.body.classList.toggle('mobile-logo', b.mobileHeaderStyle === 'logo' && !!b.logo);
    var name = document.getElementById('businessName');
    if (name) name.textContent = b.name || '';
    var circle = document.getElementById('logoCircle');
    var desktopLogo = b.logoDesktop || b.logo;
    if (circle) circle.innerHTML = desktopLogo ? '<img src="' + esc(desktopLogo) + '" alt="">' : '';
    var rect = document.getElementById('logoRect');
    if (rect) { rect.src = b.logo || ''; rect.alt = b.name || ''; }
  }
  function visiblePages(data) {
    return (data.pages || []).filter(function (p) { return p.visible !== false; });
  }
  function renderMenu(data) {
    var menu = document.getElementById('siteMenu');
    if (!menu) return;
    menu.innerHTML = visiblePages(data).map(function (p) {
      var label = (p.labelLines && p.labelLines.length)
        ? p.labelLines.map(esc).join('<br>') : esc(p.label);
      return '<a href="' + esc(p.file) + '">' + label + '</a>';
    }).join('');
    var btn = document.getElementById('menuButton');
    if (btn) btn.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  function renderSeo(data, pageId) {
    var page = (data.pages || []).filter(function (p) { return p.id === pageId; })[0];
    if (!page || !page.seo) return;
    document.title = page.seo.title || document.title;
    var set = function (sel, val) { var el = document.querySelector(sel); if (el && val) el.setAttribute('content', val); };
    set('meta[name="description"]', page.seo.description);
    set('meta[property="og:title"]', page.seo.title);
    set('meta[property="og:description"]', page.seo.description);
    var img = page.seo.sharePicture || (data.business && (data.business.favicon || data.business.logoDesktop || data.business.logo)) || '';
    if (img && !/^https?:/i.test(img)) img = location.origin + location.pathname.replace(/[^/]*$/, '') + img;
    set('meta[property="og:image"]', img);
    set('meta[name="twitter:image"]', img);
    if (img) ['icon','apple-touch-icon'].forEach(function(rel){
      var l=document.querySelector('link[rel="'+rel+'"]');
      if(!l){l=document.createElement('link');l.rel=rel;document.head.appendChild(l);}
      l.href=img;
    });
  }
  function renderHomepage(data) {
    var home = data.homepage || {}, o = home.overlay || {};
    var media = document.getElementById('heroMedia');
    if (media) {
      /* Fix 5: uploaded video file (recommended — native player, no
         YouTube buttons or branding) or a YouTube link. Old data with no
         videoSource/videoFile keeps behaving exactly as before. */
      var id = youtubeId(home.videoUrl);
      var source = home.videoSource ||
        (home.videoFile ? 'file' : 'youtube');
      var nativeVideo = function (src) {
        media.innerHTML = '<video autoplay muted loop playsinline preload="auto" ' +
          'disablepictureinpicture src="' + esc(src) + '"></video>';
      };
      var youtubeVideo = function () {
        media.innerHTML = '<iframe title="Background video" allow="autoplay; encrypted-media" ' +
          'src="https://www.youtube.com/embed/' + esc(id) +
          '?autoplay=1&mute=1&loop=1&playlist=' + esc(id) +
          '&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0"></iframe>';
      };
      if (source === 'file' && home.videoFile) {
        nativeVideo(home.videoFile);
      } else if (id) {
        /* YouTube chosen, or chosen file missing/empty: fall back to it. */
        youtubeVideo();
      } else if (source !== 'file' && home.videoUrl) {
        nativeVideo(home.videoUrl); /* direct video link, as before */
      } else {
        media.innerHTML = ''; /* placeholder gradient shows until a video is set in admin */
      }
    }
    var overlay = document.getElementById('heroOverlay');
    if (overlay) {
      overlay.className = 'hero-overlay pos-' + (['top', 'centre', 'bottom'].indexOf(o.position) >= 0 ? o.position : 'centre');
      overlay.style.color = o.colour || '';
      overlay.style.fontFamily = o.font || '';
    }
    var setText = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val || ''; };
    setText('overlayEyebrow', o.eyebrow);
    setText('overlayHeadline', o.headline);
    setText('overlaySubtext', o.subtext);
    [['overlayEyebrow', o.eyebrowColour], ['overlayHeadline', o.headlineColour],
     ['overlaySubtext', o.subtextColour]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el && pair[1]) el.style.color = pair[1];
    });
    /* Fix 16: px sizes are a MAXIMUM. Eyebrow/headline shrink to fit
       one line on narrow screens (floor, then wrap); sentence/buttons
       use the px size capped by screen width. */
    var px = function (v, fallback) { var n = parseFloat(v); return isFinite(n) && n > 0 ? n : fallback; };
    var legacyPx = { '1.8rem': 29, '2.2rem': 35, '2.6rem': 42, '3.2rem': 51 };
    var fitOneLine = function (el, maxPx, floorPx) {
      if (!el || !el.textContent) return;
      el.style.whiteSpace = 'nowrap';
      var avail = Math.min(window.innerWidth - 32,
        (el.parentElement ? el.parentElement.clientWidth : window.innerWidth) - 8);
      var size = maxPx;
      el.style.fontSize = size + 'px';
      var range = document.createRange();
      range.selectNodeContents(el);
      while (size > floorPx && range.getBoundingClientRect().width > avail) {
        size -= 1;
        el.style.fontSize = size + 'px';
      }
      if (range.getBoundingClientRect().width > avail) el.style.whiteSpace = 'normal';
    };
    var applySizes = function () {
      fitOneLine(document.getElementById('overlayEyebrow'), px(o.eyebrowSizePx, 14), 10);
      fitOneLine(document.getElementById('overlayHeadline'),
        px(o.headlineSizePx, legacyPx[o.size] || 42), 20);
      var sub = document.getElementById('overlaySubtext');
      if (sub) sub.style.fontSize = Math.min(px(o.subtextSizePx, 17),
        Math.max(14, window.innerWidth / 22)) + 'px';
      var btnPx = Math.min(px(o.buttonSizePx, 16), Math.max(12, window.innerWidth / 24));
      document.querySelectorAll('#homeButtons a').forEach(function (a) {
        a.style.fontSize = btnPx + 'px';
      });
    };
    applySizes();
    if (!window.__homeSizeFit) {
      window.__homeSizeFit = true;
      window.addEventListener('resize', function () { applySizes(); });
    }
    var byId = {};
    visiblePages(data).forEach(function (p) { byId[p.id] = p; });
    var buttons = document.getElementById('homeButtons');
    if (buttons) {
      buttons.innerHTML = (home.buttons || []).filter(function (id) {
          return id && id !== 'hidden' && byId[id];
        })
        .map(function (id) {
          var p = byId[id];
          return '<a href="' + esc(p.file) + '">' + esc(p.label) + '</a>';
        }).join('');
    }
    applySizes();
  }
  /* Footer: same business details on every inner page, never the homepage
     (plan item 12). Empty fields show nothing — no blanks (item 17). */
  function renderFooter(data) {
    var footer = document.getElementById('siteFooter');
    if (!footer) return;
    var b = data.business || {};
    var pageLinks = visiblePages(data).map(function (pg) {
      var label = (pg.labelLines && pg.labelLines.length)
        ? pg.labelLines.join(' ') : pg.label;
      return '<a href="' + esc(pg.file) + '">' + esc(label) + '</a>';
    }).join('');
    var contact = [];
    if (b.phone) contact.push('<a href="tel:' + esc(b.phone.replace(/[^+0-9]/g, '')) + '">' + esc(b.phone) + '</a>');
    if (b.email) contact.push('<a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a>');
    if (b.address) contact.push('<span>' + esc(b.address) + '</span>');
    if (b.openingHours) contact.push('<span>' + esc(b.openingHours) + '</span>');
    footer.innerHTML =
      '<div class="footer-inner">' +
      '<div class="footer-col">' +
        (b.name ? '<div class="footer-name">' + esc(b.name) + '</div>' : '') +
        (b.tagline ? '<div>' + esc(b.tagline) + '</div>' : '') +
        (b.companyNumber ? '<div>Company No. ' + esc(b.companyNumber) + '</div>' : '') +
        '<button type="button" class="share-button" id="sharePageButton">Share this page</button>' +
        '<div class="share-fallback" id="shareFallback" hidden></div>' +
      '</div>' +
      '<nav class="footer-col" aria-label="Pages"><div class="footer-heading">Pages</div>' + pageLinks + '</nav>' +
      '<div class="footer-col"><div class="footer-heading">Contact</div>' + contact.join('') + '</div>' +
      '</div>' +
      '<div class="footer-legal">\u00a9 ' + new Date().getFullYear() + ' ' +
        esc(b.name || '') + '. All rights reserved.' +
        (b.footerCredit ? '<div>' + esc(b.footerCredit) + '</div>' : '') + '</div>';
    var shareBtn = document.getElementById('sharePageButton');
    if (shareBtn) shareBtn.addEventListener('click', function () {
      var shareData = { title: document.title, text: document.title, url: location.href };
      if (navigator.share) {
        navigator.share(shareData).catch(function () {});
        return;
      }
      var box = document.getElementById('shareFallback');
      var u = encodeURIComponent(location.href), t = encodeURIComponent(document.title);
      box.innerHTML =
        '<a target="_blank" rel="noopener" href="https://wa.me/?text=' + t + '%20' + u + '">WhatsApp</a>' +
        '<a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + u + '">Facebook</a>' +
        '<a target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=' + u + '">LinkedIn</a>' +
        '<a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + t + '&url=' + u + '">X</a>' +
        '<a href="mailto:?subject=' + t + '&body=' + u + '">Email</a>' +
        '<button type="button" id="copyLinkButton">Copy link</button>';
      box.hidden = false;
      var copyBtn = document.getElementById('copyLinkButton');
      if (copyBtn) copyBtn.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(location.href);
        copyBtn.textContent = 'Link copied';
      });
    });
  }
  function pageHead(section) {
    var heading = document.getElementById('pageHeading');
    var intro = document.getElementById('pageIntro');
    var main = document.getElementById('pageMain');
    if (main) {
      if (section.font) main.style.fontFamily = section.font;
      if (section.textColour) main.style.color = section.textColour;
    }
    if (heading) {
      heading.textContent = section.heading || '';
      if (section.headingColour) heading.style.color = section.headingColour;
      if (section.headingSize) heading.style.fontSize = section.headingSize;
    }
    if (intro) intro.textContent = section.intro || '';
  }
  /* Projects: photos only, one at a time, swipe/scroll left-right,
     title + full story, no date label, no videos (items 3 and 15). */
  function renderProjects(data) {
    var section = data.projects || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var items = section.items || [];
    if (!items.length) {
      wrap.innerHTML = '<div class="empty-message">' + esc(section.emptyMessage || '') + '</div>';
      return;
    }
    wrap.innerHTML = items.map(function (item, index) {
      var photos = item.photos || [], media;
      if (photos.length) {
        media = '<div class="carousel"><div class="carousel-track" id="track-' + index + '">' +
          photos.map(function (src, photoIndex) {
            var first = index === 0 && photoIndex === 0;
            return '<figure><img src="' + esc(src) + '" alt="' + esc(item.title || '') + '"' +
              (first ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"') +
              ' decoding="async"></figure>';
          }).join('') + '</div>' +
          (photos.length > 1
            ? '<button class="carousel-btn prev" type="button" data-track="track-' + index + '" data-dir="-1" aria-label="Previous photo">&#8249;</button>' +
              '<button class="carousel-btn next" type="button" data-track="track-' + index + '" data-dir="1" aria-label="Next photo">&#8250;</button>' +
              '<span class="carousel-count">1 / ' + photos.length + '</span>'
            : '') + '</div>';
      } else {
        media = '<div class="photo-placeholder">' + esc(section.photoPlaceholder || '') + '</div>';
      }
      return '<article class="project"><h2>' + esc(item.title || '') + '</h2>' + media +
        '<div class="project-story">' + esc(item.story || '') + '</div></article>';
    }).join('');
    wrap.querySelectorAll('.carousel-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var track = document.getElementById(btn.getAttribute('data-track'));
        if (track) track.scrollBy({ left: Number(btn.getAttribute('data-dir')) * track.clientWidth, behavior: 'smooth' });
      });
    });
    wrap.querySelectorAll('.carousel-track').forEach(function (track) {
      track.addEventListener('scroll', function () {
        var count = track.parentElement.querySelector('.carousel-count');
        if (!count || !track.clientWidth) return;
        var total = track.children.length;
        var current = Math.min(total, Math.round(track.scrollLeft / track.clientWidth) + 1);
        count.textContent = current + ' / ' + total;
      }, { passive: true });
    });
  }
  /* Just Feedback: literally just feedback. Optional business logo on top;
     no logo means no blank box (items 2 and 17). */
  function renderFeedback(data) {
    var section = data.feedback || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var items = section.items || [];
    if (!items.length) {
      wrap.innerHTML = '<div class="empty-message">' + esc(section.emptyMessage || '') + '</div>';
      return;
    }
    wrap.innerHTML = '<div class="feedback-list">' + items.map(function (item) {
      return '<article class="feedback-entry">' +
        (item.logo ? '<img class="business-logo" src="' + esc(item.logo) + '" alt="' + esc(item.business || '') + '">' : '') +
        '<p class="feedback-words">' + esc(item.words || '') + '</p>' +
        (item.name ? '<p class="feedback-who">' + esc(item.name) + '</p>' : '') +
        (item.business ? '<p class="feedback-business">' + esc(item.business) + '</p>' : '') +
        '</article>';
    }).join('') + '</div>';
  }
  /* Gallery: videos only, auto-pulled from YouTube with the owner's own
     channel + key from admin. Empty key/channel (blank template) shows a
     friendly placeholder, never an error (items 3 and 18). */
  function renderGallery(data) {
    var section = data.gallery || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var channel = String(section.youtubeChannelId || '').trim();
    var key = String(section.youtubeApiKey || '').trim();
    if (!channel || !key) {
      wrap.innerHTML = '<div class="empty-message">' + esc(section.emptyMessage || '') + '</div>';
      return;
    }
    wrap.innerHTML = '<div class="empty-message">' + esc(section.loadingMessage || 'Loading…') + '</div>';
    var api = 'https://www.googleapis.com/youtube/v3/';
    var channelQuery = channel.charAt(0) === '@'
      ? 'channels?part=contentDetails&forHandle=' + encodeURIComponent(channel)
      : 'channels?part=contentDetails&id=' + encodeURIComponent(channel);
    fetch(api + channelQuery + '&key=' + encodeURIComponent(key))
      .then(function (r) { if (!r.ok) throw new Error('YouTube ' + r.status); return r.json(); })
      .then(function (res) {
        var uploads = res.items && res.items[0] && res.items[0].contentDetails &&
          res.items[0].contentDetails.relatedPlaylists &&
          res.items[0].contentDetails.relatedPlaylists.uploads;
        if (!uploads) throw new Error('No uploads playlist');
        return fetch(api + 'playlistItems?part=snippet&maxResults=50&playlistId=' +
          encodeURIComponent(uploads) + '&key=' + encodeURIComponent(key));
      })
      .then(function (r) { if (!r.ok) throw new Error('YouTube ' + r.status); return r.json(); })
      .then(function (res) {
        var videos = (res.items || []).filter(function (item) {
          return item.snippet && item.snippet.resourceId && item.snippet.resourceId.videoId;
        });
        if (!videos.length) {
          wrap.innerHTML = '<div class="empty-message">' + esc(section.emptyMessage || '') + '</div>';
          return;
        }
        /* Fix 13: videos autoplay muted on loop when scrolled into
           view, no play button (Dumitru 2026-12-23). Only the visible
           video loads; leaving the screen unloads it again. */
        wrap.innerHTML = '<div class="video-grid">' + videos.map(function (item) {
          var s = item.snippet, id = s.resourceId.videoId;
          var thumb = (s.thumbnails && (s.thumbnails.high || s.thumbnails.medium || s.thumbnails.default) || {}).url || '';
          return '<div class="video-card" data-video="' + esc(id) + '">' +
            '<span class="video-thumb">' +
            (thumb ? '<img src="' + esc(thumb) + '" alt="" loading="lazy">' : '') +
            '</span>' +
            '<span class="video-title">' + esc(s.title || '') + '</span></div>';
        }).join('') + '</div>';
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            var box = entry.target.querySelector('.video-thumb');
            if (entry.isIntersecting) {
              if (!box.querySelector('iframe')) {
                var id = entry.target.getAttribute('data-video');
                box.innerHTML =
                  '<iframe title="Video" allow="autoplay; encrypted-media; fullscreen" allowfullscreen ' +
                  'src="https://www.youtube.com/embed/' + esc(id) +
                  '?autoplay=1&mute=1&loop=1&playlist=' + esc(id) +
                  '&controls=0&playsinline=1&rel=0&modestbranding=1"></iframe>';
              }
            }
            /* Once loaded, keep it: unloading/reloading made some
               videos fall back to YouTube's play button. */
          });
        }, { threshold: 0.2, rootMargin: '200px 0px' });
        wrap.querySelectorAll('.video-card').forEach(function (card) { observer.observe(card); });
      })
      .catch(function (err) {
        if (window.console) console.error(err);
        wrap.innerHTML = '<div class="empty-message">' + esc(section.errorMessage || '') + '</div>';
      });
  }
  /* Get in Touch: Project & Tender Enquiry / Careers & Subcontractors
     switch on one form; careers adds Position / Trade Role and can send
     to a separate careers email (items 10 and 19). How enquiries are
     sent is the owner's admin choice (Fix 6): FormSubmit sends straight
     to the inbox (visitor needs no email app); mailto composes an email
     in the visitor's own mail app. Old data with no sendMethod keeps
     the original mailto behaviour. */
  function renderContact(data) {
    var section = data.contact || {}, business = data.business || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    wrap.innerHTML =
      '<div class="mode-switch" role="group">' +
      '<button type="button" id="modeProject" class="active">' + esc(section.projectButton || '') + '</button>' +
      '<button type="button" id="modeCareers">' + esc(section.careersButton || '') + '</button></div>' +
      '<form class="contact-form" id="contactForm">' +
      '<label for="cf-name">' + esc(section.nameLabel || '') + '</label>' +
      '<input id="cf-name" name="name" type="text" autocomplete="name" required>' +
      '<span id="projectFields">' +
      '<label for="cf-company">' + esc(section.companyLabel || 'Company you work for') + '</label>' +
      '<input id="cf-company" name="company" type="text" autocomplete="organization">' +
      '<label for="cf-role">' + esc(section.roleLabel || 'Your role') + '</label>' +
      '<input id="cf-role" name="role" type="text" autocomplete="organization-title" placeholder="For example: QS, contracts manager, director">' +
      '<label for="cf-location">' + esc(section.locationLabel || 'Project location') + '</label>' +
      '<input id="cf-location" name="location" type="text"></span>' +
      '<label for="cf-email">' + esc(section.emailLabel || '') + '</label>' +
      '<input id="cf-email" name="email" type="email" autocomplete="email" required>' +
      '<label for="cf-phone">' + esc(section.phoneLabel || '') + '</label>' +
      '<input id="cf-phone" name="phone" type="tel" autocomplete="tel">' +
      '<span id="positionField" hidden>' +
      '<label for="cf-position">' + esc(section.positionLabel || '') + '</label>' +
      '<input id="cf-position" name="position" type="text"></span>' +
      '<label for="cf-message">' + esc(section.messageLabel || '') + '</label>' +
      '<textarea id="cf-message" name="message" rows="6" required placeholder="' +
        esc(section.projectMessagePlaceholder || '') + '"></textarea>' +
      /* Honeypot: invisible to people, catches spam bots (FormSubmit). */
      '<input type="text" id="cf-honey" name="_honey" tabindex="-1" autocomplete="off" ' +
      'aria-hidden="true" style="display:none">' +
      '<button type="submit" id="cf-send">' + esc(section.sendButton || 'Send') + '</button>' +
      '<p class="form-note" id="formNote" role="status"></p></form>';
    var mode = 'project';
    var projectBtn = document.getElementById('modeProject');
    var careersBtn = document.getElementById('modeCareers');
    var positionField = document.getElementById('positionField');
    var projectFields = document.getElementById('projectFields');
    var message = document.getElementById('cf-message');
    function setMode(next) {
      mode = next;
      projectBtn.classList.toggle('active', mode === 'project');
      careersBtn.classList.toggle('active', mode === 'careers');
      positionField.hidden = mode !== 'careers';
      projectFields.hidden = mode !== 'project';
      message.placeholder = mode === 'careers'
        ? (section.careersMessagePlaceholder || '') : (section.projectMessagePlaceholder || '');
    }
    projectBtn.addEventListener('click', function () { setMode('project'); });
    careersBtn.addEventListener('click', function () { setMode('careers'); });
    document.getElementById('contactForm').addEventListener('submit', function (event) {
      event.preventDefault();
      var to = mode === 'careers'
        ? (section.careersEmail || section.projectEmail || business.email || '')
        : (section.projectEmail || business.email || '');
      var note = document.getElementById('formNote');
      if (!to) {
        /* Never show visitors admin instructions. They see the normal
           sent message; setting a contact email is the owner's job
           (warned about in the admin card). */
        note.textContent = section.successMessage ||
          'Thank you — your enquiry has been sent.';
        document.getElementById('contactForm').reset();
        return;
      }
      var val = function (id) { return document.getElementById(id).value.trim(); };
      var subject = (section.subjectPrefix || 'Website enquiry') + ' — ' +
        (mode === 'careers' ? (section.careersButton || '') : (section.projectButton || ''));
      var lines = [
        (section.nameLabel || 'Name') + ': ' + val('cf-name'),
        (section.emailLabel || 'Email') + ': ' + val('cf-email')
      ];
      if (val('cf-phone')) lines.push((section.phoneLabel || 'Phone') + ': ' + val('cf-phone'));
      if (mode === 'project') {
        if (val('cf-company')) lines.push((section.companyLabel || 'Company you work for') + ': ' + val('cf-company'));
        if (val('cf-role')) lines.push((section.roleLabel || 'Your role') + ': ' + val('cf-role'));
        if (val('cf-location')) lines.push((section.locationLabel || 'Project location') + ': ' + val('cf-location'));
      }
      if (mode === 'careers' && val('cf-position')) {
        lines.push((section.positionLabel || 'Position / Trade Role') + ': ' + val('cf-position'));
      }
      lines.push('', val('cf-message'));
      var mailtoUrl = 'mailto:' + encodeURIComponent(to) +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(lines.join('\n'));
      if (section.sendMethod !== 'formsubmit' && section.sendMethod !== 'formspree') {
        location.href = mailtoUrl;
        return;
      }
      var payload = {
        name: val('cf-name'),
        email: val('cf-email'),
        message: val('cf-message'),
        _subject: subject,
        subject: subject,
        _template: 'table',
        _honey: val('cf-honey'),
        _gotcha: val('cf-honey'),
        enquiry_reference: 'enq-' + Date.now()
      };
      if (val('cf-phone')) payload.phone = val('cf-phone');
      if (mode === 'project') {
        if (val('cf-company')) payload.company = val('cf-company');
        if (val('cf-role')) payload.role = val('cf-role');
        if (val('cf-location')) payload.project_location = val('cf-location');
      }
      if (mode === 'careers' && val('cf-position')) payload.position = val('cf-position');
      var url = '';
      if (section.sendMethod === 'formspree') {
        var endpoint = mode === 'careers'
          ? (section.careersFormspree || section.projectFormspree || '')
          : (section.projectFormspree || '');
        endpoint = String(endpoint).trim();
        if (endpoint && endpoint.indexOf('http') !== 0) {
          endpoint = 'https://formspree.io/f/' + endpoint.replace(/^\/+|\/+$/g, '');
        }
        url = endpoint;
      } else {
        url = 'https://formsubmit.co/ajax/' + encodeURIComponent(to);
      }
      if (url) queueEnquiry(url, payload);
      note.textContent = section.successMessage ||
        'Thank you — your enquiry has been sent. We will reply to the email address you gave.';
      document.getElementById('contactForm').reset();
    });
  }
  function emptyBox(section) {
    return '<div class="empty-message">' + esc(section.emptyMessage || '') + '</div>';
  }
  /* Our Craft (Services for Google): services list, optional image per
     service, no image means no blank box (items 6, 16, 17). */
  function renderCraft(data) {
    var section = data.craft || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var items = section.items || [];
    if (!items.length) { wrap.innerHTML = section.emptyMessage ? emptyBox(section) : ''; return; }
    wrap.innerHTML = '<div class="card-grid">' + items.map(function (item) {
      return '<article class="info-card">' +
        (item.image ? '<img class="info-card-img" src="' + esc(item.image) + '" alt="' + esc(item.title || '') + '" loading="lazy">' : '') +
        (item.title ? '<h2>' + esc(item.title) + '</h2>' : '') +
        (item.description ? '<p>' + esc(item.description) + '</p>' : '') +
        '</article>';
    }).join('') + '</div>';
  }
  /* Behind the Tools (About for Google): story, optional photo, optional
     team list. No photo/team means nothing extra shows (items 7, 16). */
  function renderAbout(data) {
    var section = data.about || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var html = '';
    /* Fix 19: image slices. Owner photo first; otherwise borrow the
       first project photos so the page is never dry text only. */
    var slices = [];
    if (section.photo) slices.push(section.photo);
    ((data.projects && data.projects.items) || []).forEach(function (item) {
      if (slices.length < 3 && item.photos && item.photos[0]) slices.push(item.photos[0]);
    });
    if (slices.length && section.slicesStyle !== 'hidden') {
      html += '<div class="about-slices" aria-hidden="true">' + slices.map(function (src) {
        return '<img src="' + esc(src) + '" alt="" loading="lazy">';
      }).join('') + '</div>';
    }
    /* Story: first paragraph is the lead, bullet lines become
       gold-tick cards, a line ending in ? becomes a heading. */
    var paragraphs = String(section.story || '').split(/\n\s*\n/);
    paragraphs.forEach(function (para, index) {
      var lines = para.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      var bullets = lines.filter(function (l) { return /^[\u2022\-]\s*/.test(l); });
      if (bullets.length && bullets.length >= lines.length - 1) {
        var heading = lines.filter(function (l) { return !/^[\u2022\-]\s*/.test(l); })[0];
        if (heading) html += '<h2 class="section-heading">' + esc(heading) + '</h2>';
        if (section.bulletStyle === 'plain') {
          html += '<ul class="why-plain">' + bullets.map(function (l) {
            return '<li>' + esc(l.replace(/^[\u2022\-]\s*/, '')) + '</li>';
          }).join('') + '</ul>';
        } else {
          html += '<div class="why-grid">' + bullets.map(function (l, i) {
            var mark = section.bulletStyle === 'numbered' ? String(i + 1) :
              section.bulletStyle === 'star' ? '\u2605' : '\u2713';
            return '<div class="why-card"><span class="why-tick">' + mark + '</span><span>' +
              esc(l.replace(/^[\u2022\-]\s*/, '')) + '</span></div>';
          }).join('') + '</div>';
        }
      } else if (/\d+\+/.test(para) && para.length < 120 && section.statStyle !== 'off') {
        html += '<div class="stat-band stat-' + esc(section.statStyle || 'navy') + '">' + esc(para) + '</div>';
      } else {
        html += '<p class="' + (index === 0 && section.leadStyle !== 'plain' ? 'story-lead' : 'story-text') + '">' +
          esc(lines.join(' ')) + '</p>';
      }
    });
    var team = section.team || [];
    if (team.length) {
      if (section.teamHeading) html += '<h2 class="section-heading">' + esc(section.teamHeading) + '</h2>';
      html += '<div class="card-grid">' + team.map(function (person) {
        return '<article class="info-card">' +
          (person.photo ? '<img class="person-photo" src="' + esc(person.photo) + '" alt="' + esc(person.name || '') + '" loading="lazy">' : '') +
          (person.name ? '<h3>' + esc(person.name) + '</h3>' : '') +
          (person.role ? '<p class="person-role">' + esc(person.role) + '</p>' : '') +
          (person.bio ? '<p>' + esc(person.bio) + '</p>' : '') +
          '</article>';
      }).join('') + '</div>';
    }
    wrap.innerHTML = html || emptyBox(section);
  }
  /* Accreditations: name, number, expiry, optional logo. Empty fields and
     missing logos show nothing — no blanks (items 8, 16, 17). */
  function renderAccreditations(data) {
    var section = data.accreditations || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var items = section.items || [];
    if (!items.length) { wrap.innerHTML = section.emptyMessage ? emptyBox(section) : ''; return; }
    wrap.innerHTML = '<div class="card-grid">' + items.map(function (item) {
      return '<article class="info-card">' +
        (item.logo ? '<img class="accreditation-logo" src="' + esc(item.logo) + '" alt="' + esc(item.name || '') + '" loading="lazy">' : '') +
        (item.name ? '<h2>' + esc(item.name) + '</h2>' : '') +
        (item.number ? '<p class="detail-line">Number: ' + esc(item.number) + '</p>' : '') +
        (item.expiry ? '<p class="detail-line">Expires: ' + esc(item.expiry) + '</p>' : '') +
        (item.description ? '<p>' + esc(item.description) + '</p>' : '') +
        '</article>';
    }).join('') + '</div>';
  }
  /* Legal: proper Terms + Privacy sections; only the menu label is
     playful (item 9). Blank lines in the text become paragraphs. */
  function legalParagraphs(text) {
    return String(text || '').split(/\n\s*\n/).filter(function (p) { return p.trim(); })
      .map(function (p) { return '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join('');
  }
  function renderLegal(data) {
    var section = data.legal || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var html = '';
    if (section.termsHeading) html += '<h2 class="section-heading">' + esc(section.termsHeading) + '</h2>';
    html += '<div class="legal-text">' + legalParagraphs(section.termsText) + '</div>';
    if (section.privacyHeading) html += '<h2 class="section-heading">' + esc(section.privacyHeading) + '</h2>';
    html += '<div class="legal-text">' + legalParagraphs(section.privacyText) + '</div>';
    wrap.innerHTML = html;
  }
  /* Questions People Ask: question/answer list (item 10). */
  function renderQuestions(data) {
    var section = data.questions || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var items = section.items || [];
    if (!items.length) { wrap.innerHTML = section.emptyMessage ? emptyBox(section) : ''; return; }
    wrap.innerHTML = items.map(function (item) {
      return '<article class="faq-entry">' +
        (item.question ? '<h2>' + esc(item.question) + '</h2>' : '') +
        (item.answer ? '<p>' + esc(item.answer) + '</p>' : '') +
        '</article>';
    }).join('');
  }
  /* Areas We Cover: town/postcode list for local search (item 10). */
  function renderAreas(data) {
    var section = data.areas || {};
    pageHead(section);
    var wrap = document.getElementById('pageContent');
    if (!wrap) return;
    var items = section.items || [];
    if (!items.length) { wrap.innerHTML = section.emptyMessage ? emptyBox(section) : ''; return; }
    wrap.innerHTML = '<ul class="areas-list">' + items.map(function (item) {
      var label = [item.name, item.postcode].filter(function (v) { return v; }).join(' — ');
      return label ? '<li>' + esc(label) + '</li>' : '';
    }).join('') + '</ul>';
  }
  function render(data) {
    applyBranding(data);
    renderMenu(data);
    var pageId = document.body.getAttribute('data-page') || 'home';
    renderSeo(data, pageId);
    if (document.getElementById('heroOverlay')) renderHomepage(data);
    if (pageId !== 'home') renderFooter(data);
    if (pageId === 'projects') renderProjects(data);
    if (pageId === 'just-feedback') renderFeedback(data);
    if (pageId === 'gallery') renderGallery(data);
    if (pageId === 'get-in-touch') renderContact(data);
    if (pageId === 'our-craft') renderCraft(data);
    if (pageId === 'behind-the-tools') renderAbout(data);
    if (pageId === 'accreditations') renderAccreditations(data);
    if (pageId === 'legal') renderLegal(data);
    if (pageId === 'questions') renderQuestions(data);
    if (pageId === 'areas') renderAreas(data);
  }
  var preview = null;
  try {
    if (/[?&]preview=1/.test(location.search)) {
      preview = JSON.parse(sessionStorage.getItem('wc_preview_data') || 'null');
    }
  } catch (e) { preview = null; }
  if (preview) { render(preview); return; }
  processQueue();
  fetch('data.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('data.json ' + r.status); return r.json(); })
    .then(render)
    .catch(function (err) {
      var el = document.getElementById('overlaySubtext') || document.getElementById('pageIntro');
      if (el) el.textContent = 'This page could not load its settings (data.json).';
      if (window.console) console.error(err);
    });
})();
