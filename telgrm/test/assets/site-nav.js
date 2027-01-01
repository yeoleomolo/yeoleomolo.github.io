// 테스트 환경 공통 메뉴. 사용: <script src="assets/site-nav.js" data-current="notice|notes|letters|ideas|attendance|dues"></script>
(function () {
  var s = document.currentScript;
  var cur = (s && s.getAttribute('data-current')) || '';
  var tabs = [
    ['notice', '공지사항', 'notice.html'],
    ['notes', '연습노트', 'notes.html'],
    ['letters', '편지·영상', 'letters.html'],
    ['ideas', '공연의견', 'ideas.html'],
    ['attendance', '출결조사', 'attendance.html'],
    ['dues', '회비현황 🔒', 'dues.html']
  ];
  var banner = document.createElement('div');
  banner.className = 'sn-test';
  banner.innerHTML = '🧪 테스트 페이지 — 단원 공지는 <a href="../notice.html">여기</a>';
  var nav = document.createElement('nav');
  nav.className = 'sn';
  nav.setAttribute('aria-label', '사이트 메뉴');
  var h = '<div class="sn-in"><a class="sn-brand" href="notice.html" aria-label="여러모로"><img src="../logo.png" alt="여러모로"></a><div class="sn-tabs">';
  tabs.forEach(function (t) {
    h += '<a class="sn-tab" href="' + t[2] + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + t[1] + '</a>';
  });
  nav.innerHTML = h + '</div></div>';
  document.body.insertBefore(nav, document.body.firstChild);
  document.body.insertBefore(banner, document.body.firstChild);
  // 좁은 화면에서 탭이 넘치면 현재 탭이 보이도록 가로 스크롤만 맞춘다(세로 스크롤 없음).
  var active = nav.querySelector('.sn-tab[aria-current="page"]');
  if (active && active.scrollIntoView) {
    try { active.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
  }
})();
