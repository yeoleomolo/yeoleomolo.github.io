// 게시판 공통 스크립트. 사용: Board.init({ el, url, kind: 'notice' | 'note' })
(function () {
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // HTML 이스케이프 후 URL만 링크로. http(s)만 허용한다.
  function linkify(text) {
    return esc(text).replace(/https?:\/\/[^\s<]+/g, function (u) {
      var tail = (u.match(/[.,)!?;:]+$/) || [''])[0];
      var clean = tail ? u.slice(0, -tail.length) : u;
      return '<a href="' + clean + '" target="_blank" rel="noopener noreferrer">' + clean + '</a>' + tail;
    });
  }
  function dparts(date) { var p = date.split('-').map(Number); return { y: p[0], m: p[1], d: p[2], dow: DOW[new Date(p[0], p[1] - 1, p[2]).getDay()] }; }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function isNew(date) { // 7일 이내(KST 기준 오늘)
    var now = new Date(Date.now() + 9 * 3600e3);
    var today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    var p = date.split('-').map(Number);
    var diff = (today - Date.UTC(p[0], p[1] - 1, p[2])) / 864e5;
    return diff >= 0 && diff <= 7;
  }
  // 미리보기: 제목 줄과 해시태그 줄을 뺀 본문
  function preview(p) {
    var skipped = false, out = [];
    p.body.split('\n').forEach(function (l) {
      var t = l.trim();
      if (!t || /^(#\S+\s*)+$/.test(t) || !/[\p{L}\p{N}]/u.test(t)) return; // 빈 줄·태그 줄·구분선 제외
      if (!skipped) { skipped = true; return; }
      out.push(t);
    });
    return out.join(' ');
  }

  function init(opt) {
    var root = document.querySelector(opt.el);
    var posts = null;
    var query = '';

    function listView() {
      var q = query.trim().toLowerCase();
      var shown = posts.filter(function (p) { return !q || (p.title + '\n' + p.body).toLowerCase().indexOf(q) >= 0; });
      var h = '';
      if (!shown.length) h = '<p class="bd-empty">' + (posts.length ? '검색 결과가 없습니다.' : '아직 올라온 글이 없습니다.') + '</p>';
      var years = [];
      shown.forEach(function (p) { var y = dparts(p.date).y; if (years.indexOf(y) < 0) years.push(y); });
      years.forEach(function (y, i) {
        h += '<details class="bd-year"' + (i === 0 || q ? ' open' : '') + '><summary>' + y + '년</summary>';
        shown.filter(function (p) { return dparts(p.date).y === y; }).forEach(function (p) {
          var d = dparts(p.date), pv = preview(p);
          h += '<a class="bd-row" href="#post=' + encodeURIComponent(p.id) + '"><div class="bd-top"><span class="bd-date">' +
            pad(d.m) + '.' + pad(d.d) + ' (' + d.dow + ')</span><span class="bd-title">' + esc(p.title) + '</span>' +
            (isNew(p.date) ? '<span class="bd-new">NEW</span>' : '') + '</div>' +
            (pv ? '<div class="bd-prev">' + esc(pv) + '</div>' : '') + '</a>';
        });
        h += '</details>';
      });
      return h;
    }
    function renderList() {
      root.innerHTML = '<input class="bd-search" type="search" placeholder="🔍 검색 (제목·본문)" value="' + esc(query) + '" aria-label="검색"><div id="bd-list"></div>';
      var box = root.querySelector('#bd-list');
      box.innerHTML = listView();
      root.querySelector('.bd-search').addEventListener('input', function (e) { query = e.target.value; box.innerHTML = listView(); });
    }

    function noteView(n) {
      var ul = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + linkify(x) + '</li>'; }).join('') + '</ul>'; };
      var h = '';
      if (n.keywords && n.keywords.length) h += '<div class="bd-chips">' + n.keywords.map(function (k) { return '<span class="bd-chip">' + esc(k) + '</span>'; }).join('') + '</div>';
      if (n.overview) h += '<div class="bd-sec"><h3>📋 연습 개요</h3><p>' + linkify(n.overview) + '</p></div>';
      if (n.songsPracticed && n.songsPracticed.length) h += '<div class="bd-sec"><h3>🎵 연습곡</h3><p>' + n.songsPracticed.map(esc).join(' · ') + '</p></div>';
      if (n.songs && n.songs.length) h += '<div class="bd-sec"><h3>✍️ 곡별 해설</h3>' + n.songs.map(function (s) {
        return '<details><summary>' + esc(s.song) + (s.tag ? ' <span class="bd-meta">(' + esc(s.tag) + ')</span>' : '') +
          ' <span class="bd-meta">· ' + s.items.length + '개</span></summary>' + ul(s.items.map(function (i) { return i.text; })) + '</details>';
      }).join('') + '</div>';
      if (n.notices && n.notices.length) h += '<div class="bd-sec"><h3>📌 알림사항</h3>' + ul(n.notices) + '</div>';
      if (n.oneLine) h += '<div class="bd-sec"><h3>💬 연습 한줄 요약</h3><p>' + linkify(n.oneLine) + '</p></div>';
      return h;
    }
    function renderPost(p) {
      var d = dparts(p.date);
      var structured = opt.kind === 'note' && p.note;
      var h = '<div class="bd-post"><a class="bd-btn" href="#">← 목록으로</a><h2>' + esc(p.title) + '</h2><div class="bd-meta">' +
        d.y + '.' + pad(d.m) + '.' + pad(d.d) + ' (' + d.dow + ')</div>' +
        (p.tags && p.tags.length ? '<div class="bd-chips">' + p.tags.map(function (t) { return '<span class="bd-chip">#' + esc(t) + '</span>'; }).join('') + '</div>' : '');
      if (structured) h += noteView(p.note) + '<details class="bd-sec"><summary>원문 전체 보기</summary><div class="bd-body" style="margin-top:8px">' + linkify(p.body) + '</div></details>';
      else h += '<div class="bd-body">' + linkify(p.body) + '</div>';
      h += '<div class="bd-bar"><button class="bd-btn" type="button" id="bd-copy">링크 복사</button>' +
        (/^https:\/\/drive\.google\.com\//.test(p.sourceUrl || '') ? '<a class="bd-btn" href="' + esc(p.sourceUrl) + '" target="_blank" rel="noopener noreferrer">원문(드라이브) ↗</a>' : '') +
        '</div><div class="bd-toast" id="bd-toast" role="status"></div></div>';
      root.innerHTML = h;
      root.querySelector('#bd-copy').addEventListener('click', function () {
        var url = location.href.split('#')[0] + '#post=' + encodeURIComponent(p.id), t = root.querySelector('#bd-toast');
        var ok = function () { t.textContent = '링크를 복사했어요.'; };
        var fallback = function () {
          var ta = document.createElement('textarea'); ta.value = url; ta.style.cssText = 'position:fixed;opacity:0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy') ? ok() : (t.textContent = url); } catch (e) { t.textContent = url; }
          document.body.removeChild(ta);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, fallback); else fallback();
      });
    }

    function route() {
      if (!posts) return;
      var m = /#post=([^&]+)/.exec(location.hash);
      var id = m && decodeURIComponent(m[1]);
      var p = id && posts.filter(function (x) { return x.id === id; })[0];
      if (p) { renderPost(p); window.scrollTo(0, 0); }
      else if (id) root.innerHTML = '<p class="bd-empty">글을 찾을 수 없습니다.</p><a class="bd-btn" href="#">← 목록으로</a>';
      else renderList();
    }

    fetch(opt.url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { if (!Array.isArray(j)) throw new Error('형식'); posts = j; route(); })
      .catch(function () { root.innerHTML = '<p class="bd-empty">목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>'; });
    window.addEventListener('hashchange', route);
  }
  window.Board = { init: init };
})();
