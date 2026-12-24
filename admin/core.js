'use strict';
/* Shared admin core. One door for token, loading and saving.
   - Token lives in sessionStorage only (gone when the tab closes), never in code.
   - Each slice merge-saves ONLY its own top-level slice of data.json, fetched
     fresh from GitHub first, so one card cannot wipe another card's changes.
   - Repository owner/name come from Business Details, so saving works on a
     custom domain too, not only on a github.io address.
   - Images upload as files into the repository; replacing deletes the old file. */
window.AdminCore = (function () {
  var TOKEN_KEY = 'wc_admin_token';
  function token() { return sessionStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(value) {
    if (value) sessionStorage.setItem(TOKEN_KEY, value);
    else sessionStorage.removeItem(TOKEN_KEY);
  }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function greeting(date) {
    var h = (date || new Date()).getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }
  function api(path, options) {
    options = options || {};
    options.headers = Object.assign({
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + token()
    }, options.headers || {});
    return fetch('https://api.github.com' + path, options).then(function (r) {
      return r.text().then(function (text) {
        var body = null;
        try { body = text ? JSON.parse(text) : null; } catch (e) { body = null; }
        if (!r.ok) {
          var msg = (body && body.message) || ('GitHub said ' + r.status);
          throw new Error(msg);
        }
        return body;
      });
    });
  }
  function repoPath(data) {
    var b = (data && data.business) || {};
    if (!b.repoOwner || !b.repoName) return '';
    return '/repos/' + encodeURIComponent(b.repoOwner) + '/' + encodeURIComponent(b.repoName);
  }
  function branch(data) { return ((data && data.business) || {}).branch || 'main'; }
  function b64encodeUtf8(text) {
    return btoa(unescape(encodeURIComponent(text)));
  }
  function b64decodeUtf8(b64) {
    return decodeURIComponent(escape(atob(String(b64).replace(/\s/g, ''))));
  }
  /* Check the token is real. If the repository is configured, also check
     this token can see it. Returns the GitHub login name. */
  function unlock(candidate, data) {
    setToken(candidate);
    return api('/user').then(function (user) {
      var repo = repoPath(data);
      if (!repo) return user.login;
      return api(repo).then(function () { return user.login; });
    }).catch(function (err) { setToken(''); throw err; });
  }
  function lock() { setToken(''); }
  function isUnlocked() { return !!token(); }
  /* Load the live data.json next to the admin folder. Works before the
     repository fields are filled in, and on any domain. */
  function loadData() {
    return fetch('../data.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Could not load data.json (' + r.status + ')');
      return r.json();
    });
  }
  function fetchRemoteData(data) {
    var repo = repoPath(data);
    if (!repo) {
      return Promise.reject(new Error(
        'Set the GitHub owner and repository name in Business Details first, so Save knows where to publish.'));
    }
    return api(repo + '/contents/data.json?ref=' + encodeURIComponent(branch(data)))
      .then(function (file) {
        return { data: JSON.parse(b64decodeUtf8(file.content)), sha: file.sha };
      });
  }
  /* Merge-save one slice: fetch the newest data.json, replace only the
     named top-level keys, commit it back. Other slices stay untouched. */
  function saveSlice(currentData, sliceKeys, sliceValues, message, attempt) {
    attempt = attempt || 0;
    return fetchRemoteData(currentData).then(function (remote) {
      var merged = remote.data;
      sliceKeys.forEach(function (key) { merged[key] = sliceValues[key]; });
      return api(repoPath(currentData) + '/contents/data.json', {
        method: 'PUT',
        body: JSON.stringify({
          message: message || ('Update ' + sliceKeys.join(', ') + ' from admin'),
          content: b64encodeUtf8(JSON.stringify(merged, null, 2) + '\n'),
          sha: remote.sha,
          branch: branch(currentData)
        })
      }).then(function () { return merged; });
    }).catch(function (err) {
      /* GitHub can answer "does not match" when a just-made commit (for
         example deleting a card file seconds earlier) has not settled.
         Fetch the newest file and try again a few times before failing. */
      if (attempt < 7 && /does not match|409|sha/i.test(String(err && err.message))) {
        var waits=[2000,3000,5000,8000,12000,15000,15000];
        return new Promise(function (resolve) { setTimeout(resolve, waits[attempt]||15000); })
          .then(function () {
            return saveSlice(currentData, sliceKeys, sliceValues, message, attempt + 1);
          });
      }
      throw err;
    });
  }
  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result).split(',')[1] || '');
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  function safeName(name) {
    return String(name || 'image').toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
  }
  /* Upload an image as a repository file. If oldPath is a repository file,
     delete it afterwards so replaced images do not pile up. Note: the
     upload goes live immediately, separately from Save — abandoning a
     draft does not undo an upload (the old file is already deleted). */
  /* Fix 11: shrink photos before upload so pages load fast.
     Max 1600px wide/tall, JPEG quality 0.82. Small files and
     non-photo formats (PNG logos with transparency, SVG) pass through. */
  function compressImage(file) {
    if (!/^image\/(jpeg|webp)$/i.test(file.type || '') || file.size < 250000) {
      return Promise.resolve(file);
    }
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        if (scale === 1 && file.size < 600000) { resolve(file); return; }
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          resolve(blob && blob.size < file.size ? blob : file);
        }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }
  function uploadImage(data, file, oldPath) {
    var repo = repoPath(data);
    if (!repo) {
      return Promise.reject(new Error(
        'Set the GitHub owner and repository name in Business Details before uploading images.'));
    }
    var path = 'assets/uploads/' + Date.now() + '-' + safeName(file.name);
    return compressImage(file).then(function (ready) {
      if (ready !== file) path = path.replace(/\.[a-z0-9]+$/i, '.jpg');
      return fileToBase64(ready);
    }).then(function (content) {
      return api(repo + '/contents/' + path, {
        method: 'PUT',
        body: JSON.stringify({
          message: 'Upload image ' + path + ' from admin',
          content: content,
          branch: branch(data)
        })
      });
    }).then(function () {
      if (oldPath && oldPath.indexOf('assets/uploads/') === 0 && oldPath !== path) {
        return deleteFile(data, oldPath).then(function () { return path; }, function () { return path; });
      }
      return path;
    });
  }
  /* Fix 5: upload a homepage background video (MP4/WebM) as a repository
     file under assets/video/. Same behaviour as image upload: it goes live
     immediately, separately from Save, and replacing deletes the old file
     so videos do not pile up. Size guidance/limits live in the Homepage
     card; this only refuses files GitHub's Contents API cannot take. */
  var VIDEO_HARD_LIMIT = 25 * 1024 * 1024;
  function uploadVideo(data, file, oldPath) {
    var repo = repoPath(data);
    if (!repo) {
      return Promise.reject(new Error(
        'Set the GitHub owner and repository name in Business Details before uploading a video.'));
    }
    if (file.size > VIDEO_HARD_LIMIT) {
      return Promise.reject(new Error(
        'That video is bigger than 25MB, which is too big to upload this way. ' +
        'Please use a shorter or more compressed clip — under about 15MB is best.'));
    }
    var path = 'assets/video/' + Date.now() + '-' + safeName(file.name);
    return fileToBase64(file).then(function (content) {
      return api(repo + '/contents/' + path, {
        method: 'PUT',
        body: JSON.stringify({
          message: 'Upload homepage video ' + path + ' from admin',
          content: content,
          branch: branch(data)
        })
      });
    }).then(function () {
      if (oldPath && oldPath.indexOf('assets/video/') === 0 && oldPath !== path) {
        return deleteFile(data, oldPath).then(function () { return path; }, function () { return path; });
      }
      return path;
    });
  }
  function deleteFile(data, path) {
    var repo = repoPath(data);
    return api(repo + '/contents/' + path + '?ref=' + encodeURIComponent(branch(data)))
      .then(function (file) {
        return api(repo + '/contents/' + path, {
          method: 'DELETE',
          body: JSON.stringify({
            message: 'Delete ' + path + ' from admin',
            sha: file.sha,
            branch: branch(data)
          })
        });
      });
  }
  /* Preview: hand the unsaved draft to the page being edited, in this
     tab only. Defaults to the homepage for the Home Landing Page card. */
  function preview(draftData, pageFile) {
    sessionStorage.setItem('wc_preview_data', JSON.stringify(draftData));
    window.open('../' + (pageFile || 'index.html') + '?preview=1', '_blank');
  }
  /* Sitemap (plan item 21): visible pages only, hidden pages excluded,
     built from the site domain the owner typed in the SEO card. Pure
     function so it can be tested without a browser or a token. */
  function normaliseDomain(domain) {
    var d = String(domain || '').trim().replace(/\/+$/, '');
    if (!d) return '';
    if (!/^https?:\/\//i.test(d)) d = 'https://' + d;
    return d;
  }
  function xmlEsc(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function buildSitemap(data) {
    var domain = normaliseDomain(data && data.seo && data.seo.siteDomain);
    if (!domain) throw new Error('Type your website address (domain) in the SEO card first, so the sitemap knows where your pages live.');
    var urls = (data.pages || []).filter(function (p) { return p.visible !== false && p.file; })
      .map(function (p) {
        var path = p.file === 'index.html' ? '/' : '/' + p.file;
        return '  <url><loc>' + xmlEsc(domain + path) + '</loc></url>';
      });
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.join('\n') + '\n</urlset>\n';
  }
  /* Save a plain-text file (sitemap.xml) into the repository, creating it
     the first time and replacing it after that. */
  function saveTextFile(data, path, content, message) {
    var repo = repoPath(data);
    if (!repo) {
      return Promise.reject(new Error(
        'Set the GitHub owner and repository name in Business Details first, so Save knows where to publish.'));
    }
    function put(sha) {
      var body = {
        message: message || ('Update ' + path + ' from admin'),
        content: b64encodeUtf8(content),
        branch: branch(data)
      };
      if (sha) body.sha = sha;
      return api(repo + '/contents/' + path, { method: 'PUT', body: JSON.stringify(body) });
    }
    function attempt(n) {
      return api(repo + '/contents/' + path + '?ref=' + encodeURIComponent(branch(data)) + '&t=' + Date.now())
        .then(function (file) { return put(file.sha); }, function () { return put(null); })
        .catch(function (err) {
          if (n < 6 && /does not match|409|422/.test(String(err && err.message))) {
            return new Promise(function (r) { setTimeout(r, 2000 * (n + 1)); })
              .then(function () { return attempt(n + 1); });
          }
          throw err;
        });
    }
    return attempt(0);
  }
  /* Pack D: save/delete arbitrary repository files (per-card JSON and its
     share-preview page). deleteFile above already erases any repo file. */
  function saveJsonFile(data, path, value, message) {
    return saveTextFile(data, path, JSON.stringify(value, null, 2) + '\n', message);
  }

  function writeShareTags(data) {
    var b=data.business||{}; var img=b.favicon||b.logoDesktop||b.logo||'';
    var root=location.href.replace(/\/admin\/.*$/,'/');
    var url=img ? new URL(img,root).href : '';
    var files=(data.pages||[]).map(function(p){return p.file;});
    var chain=Promise.resolve();
    files.forEach(function(file){
      chain=chain.then(function(){
        return fetch('../'+file+'?t='+Date.now()).then(function(r){return r.text();}).then(function(html){
          html=html.replace(/<meta property="og:image"[^>]*>/,'<meta property="og:image" content="'+url+'">');
          html=html.replace(/<meta name="twitter:image"[^>]*>/,'');
          html=html.replace(/<link rel="icon"[^>]*>/,'');
          html=html.replace(/<link rel="apple-touch-icon"[^>]*>/,'');
          if(url) html=html.replace('</head>','<meta name="twitter:image" content="'+url+'"><link rel="icon" href="'+url+'"><link rel="apple-touch-icon" href="'+url+'"></head>');
          return saveTextFile(data,file,html,'Update share logo tags from admin');
        });
      });
    });
    return chain;
  }
  function saveSitemap(data) {
    return saveTextFile(data, 'sitemap.xml', buildSitemap(data),
      'Create SEO sitemap from admin');
  }
  /* Fix 2: Hide/Show toggle at the top of every page slice. It edits the
     SAME pages-registry "visible" flag the SEO card edits, so the two can
     never disagree. The slice's Save merge-saves "pages" together with its
     own section. Nothing publishes until Save is pressed. */
  function mountPageVisibility(data, pageId) {
    var page = ((data && data.pages) || []).filter(function (p) {
      return p.id === pageId;
    })[0];
    var main = document.querySelector('main');
    if (!page || !main) return;
    var old = document.getElementById('pageVisibility');
    if (old) old.remove();
    var savedVisible = page.visible !== false;
    var box = document.createElement('section');
    box.className = 'visibility-toggle';
    box.id = 'pageVisibility';
    function render() {
      var hidden = page.visible === false;
      var unsaved = (page.visible !== false) !== savedVisible;
      box.innerHTML =
        '<h2>' + (hidden ? 'Page is hidden' : 'Page is showing') +
        (unsaved ? ' — tap Save below to publish' : '') + '</h2>' +
        '<p class="field-help">A hidden page disappears from the menu, from ' +
        'the homepage buttons and from the sitemap Google reads. Nothing is ' +
        'deleted: everything you typed here is kept, and you can show the ' +
        'page again any time. This is the same switch as in the SEO card.</p>' +
        '<button type="button" class="secondary" id="pageVisibilityButton">' +
        (hidden ? 'Show this page' : 'Hide this page') + '</button>';
      box.querySelector('#pageVisibilityButton').addEventListener('click', function () {
        page.visible = hidden;
        render();
      });
    }
    render();
    var help = main.querySelector('p.help');
    var heading = main.querySelector('h1');
    var anchor = help || heading;
    if (anchor && anchor.parentNode === main) {
      main.insertBefore(box, anchor.nextSibling);
    } else {
      main.insertBefore(box, main.firstChild);
    }
  }
  function status(el, message, isError) {
    if (!el) return;
    el.textContent = message;
    el.style.color = isError ? '#b00020' : '#146c2e';
  }
  return {
    esc: esc, greeting: greeting, unlock: unlock, lock: lock,
    isUnlocked: isUnlocked, loadData: loadData, saveSlice: saveSlice,
    uploadImage: uploadImage, uploadVideo: uploadVideo,
    deleteFile: deleteFile, preview: preview,
    buildSitemap: buildSitemap, saveSitemap: saveSitemap,
    saveTextFile: saveTextFile, saveJsonFile: saveJsonFile, writeShareTags: writeShareTags,
    normaliseDomain: normaliseDomain,
    mountPageVisibility: mountPageVisibility,
    status: status
  };
})();
