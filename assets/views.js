/* 노기섭의 감동진 서재 — NEW 배지 · 조회수(Abacus)
 * 원본: work_editorial/views_web.js → 빌드 때 repos/Nogiseob.github.io/assets/views.js 로 복사된다.
 * 웹 홈페이지 전용. 피클 미니앱(오프라인)에는 넣지 않는다.
 *
 *  - NEW 배지: 한국시간(Asia/Seoul) 오늘 기준 0 <= (오늘 - 발행일) <= NEW_DAYS(2일)
 *    요소의 data-new-badge="YYYY-MM-DD" 를 읽어 hidden 속성을 붙이거나 뗀다.
 *  - 조회수: Abacus 무료 카운터(https://abacus.jasoncameron.dev), 네임스페이스 nogiseob-seojae
 *    · 홈: site-total (누적 방문)
 *    · 글: <body data-view-key="…"> (개별 글 키, work_editorial/view_keys.json)
 *    같은 탭(sessionStorage)에서는 첫 방문만 /hit, 이후는 /get.
 *    localhost·127.0.0.1·file://·navigator.webdriver===true·?me=1 제외 대상은 /get만 호출한다.
 *    응답이 없거나 실패하면 조용히 숨김 유지(오류 문구·0 깜빡임 없음), 마지막 성공 값은 localStorage 캐시.
 */
(function (root) {
  "use strict";

  var NAMESPACE = "nogiseob-seojae";
  var SITE_KEY = "site-total";
  var BASE = "https://abacus.jasoncameron.dev";
  var NEW_DAYS = 2;
  var TIMEOUT_MS = 4000;
  var KST_MS = 9 * 60 * 60 * 1000;

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function kstDateStr(ms) {
    var d = new Date((typeof ms === "number" ? ms : Date.now()) + KST_MS);
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }

  function dayNumber(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
    if (!m) return null;
    return Math.floor(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)) / 86400000);
  }

  function isNew(dateStr, nowMs) {
    var pub = dayNumber(dateStr);
    if (pub === null) return false;
    var today = dayNumber(kstDateStr(nowMs));
    var diff = today - pub;
    return diff >= 0 && diff <= NEW_DAYS;
  }

  function fmtNum(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function storageGet(kind, key) {
    try { var s = root[kind]; return s ? s.getItem(key) : null; } catch (e) { return null; }
  }
  function storageSet(kind, key, val) {
    try { var s = root[kind]; if (s) s.setItem(key, val); } catch (e) {}
  }
  function storageRemove(kind, key) {
    try { var s = root[kind]; if (s) s.removeItem(key); } catch (e) {}
  }

  // 본인 브라우저 집계 제외 — 주소 끝에 ?me=1 을 붙이면 켜지고 ?me=0 이면 꺼진다(localStorage에 남음).
  function handleMeFlag() {
    try {
      var q = String((root.location && root.location.search) || "");
      if (/(?:^|[?&])me=1(?:&|$)/.test(q)) storageSet("localStorage", "seojae-me", "1");
      else if (/(?:^|[?&])me=0(?:&|$)/.test(q)) storageRemove("localStorage", "seojae-me");
    } catch (e) {}
  }

  function isOptedOut() {
    return storageGet("localStorage", "seojae-me") === "1";
  }

  function isLocalOrAutomated() {
    try {
      var host = String((root.location && root.location.hostname) || "").toLowerCase();
      if (!host || host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") return true;
      if (root.navigator && root.navigator.webdriver === true) return true;
    } catch (e) { return true; }
    return false;
  }

  // 이 탭에서 이미 셌거나 로컬·자동화·제외 대상이면 /get만.
  function shouldHit(key) {
    if (isLocalOrAutomated() || isOptedOut()) return false;
    if (storageGet("sessionStorage", "seojae-hit:" + key) === "1") return false;
    return true;
  }

  function apiUrl(key, hit) {
    return BASE + (hit ? "/hit/" : "/get/") + NAMESPACE + "/" + encodeURIComponent(key);
  }

  function fetchCount(key, hit, done) {
    var finished = false;
    var timer = null;
    function finish(v) {
      if (finished) return;
      finished = true;
      if (timer !== null) { try { clearTimeout(timer); } catch (e) {} }
      done(v);
    }
    try {
      var f = root.fetch;
      if (typeof f !== "function") { finish(null); return; }
      var ctrl = typeof root.AbortController === "function" ? new root.AbortController() : null;
      var opts = { method: "GET", mode: "cors", credentials: "omit", cache: "no-store" };
      if (ctrl) {
        opts.signal = ctrl.signal;
        timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} finish(null); }, TIMEOUT_MS);
      }
      f(apiUrl(key, hit), opts).then(function (res) {
        if (res.status === 404) {
          // 아직 한 번도 세지 않은 카운터(Key not found)는 0회로 읽는다. 그 밖의 오류는 실패.
          res.json().then(function (j) {
            finish(j && j.error === "Key not found" ? 0 : null);
          }, function () { finish(null); });
          return;
        }
        if (!res.ok) { finish(null); return; }
        res.json().then(function (j) {
          if (j && typeof j.value === "number" && j.value >= 0) finish(Math.floor(j.value));
          else finish(null);
        }, function () { finish(null); });
      }, function () { finish(null); });
    } catch (e) { finish(null); }
  }

  function renderArticle(el, n) {
    el.innerHTML = '조회 <span class="num">' + fmtNum(n) + "</span>";
    el.hidden = false;
  }

  function renderSite(el, n) {
    el.innerHTML = "누적 방문 " + '<span class="num">' + fmtNum(n) + "</span>";
    el.hidden = false;
  }

  function loadCount(key, hit, el, render) {
    var cacheKey = "seojae-views:" + key;
    var cachedRaw = storageGet("localStorage", cacheKey);
    if (cachedRaw !== null) {
      var cached = parseInt(cachedRaw, 10);
      if (!isNaN(cached) && cached >= 0) render(el, cached);
    }
    fetchCount(key, hit, function (val) {
      if (val === null) return;                 // 실패: 캐시가 있으면 그대로, 없으면 숨김 유지
      if (hit) storageSet("sessionStorage", "seojae-hit:" + key, "1");
      storageSet("localStorage", cacheKey, String(val));
      render(el, val);
    });
  }

  // NEW 배지: [data-new-badge] 의 data-new-badge(YYYY-MM-DD) 를 읽어 최근 2일이면 보인다.
  function applyNewBadges(scope, nowMs) {
    if (!scope || typeof scope.querySelectorAll !== "function") return 0;
    var list = scope.querySelectorAll("[data-new-badge]");
    var shown = 0;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var on = isNew(el.getAttribute("data-new-badge"), nowMs);
      if (on) { el.hidden = false; shown++; } else { el.hidden = true; }
    }
    return shown;
  }

  function ensureViewEl() {
    var el = document.querySelector ? document.querySelector("[data-view-count]") : null;
    if (el) return el;
    // 예전 형식 글(entry-meta 없음)은 header 끝에 조용히 붙인다.
    var header = document.querySelector ? document.querySelector("header") : null;
    if (!header || typeof document.createElement !== "function") return null;
    el = document.createElement("p");
    el.className = "view-count";
    el.setAttribute("data-view-count", "");
    el.hidden = true;
    if (el.style) {
      el.style.cssText = "margin:.5rem 0 0;font-size:.85rem;letter-spacing:.03em;" +
        "color:var(--muted,#6b7280);font-variant-numeric:tabular-nums";
    }
    header.appendChild(el);
    return el;
  }

  function init() {
    try { handleMeFlag(); } catch (e) {}
    try { applyNewBadges(document); } catch (e) {}

    var siteEl = document.querySelector ? document.querySelector("[data-site-views]") : null;
    if (siteEl) {
      loadCount(SITE_KEY, shouldHit(SITE_KEY), siteEl, renderSite);
      return;
    }

    var body = document.body;
    if (!body || !body.getAttribute) return;
    var key = body.getAttribute("data-view-key");
    if (!key) return;
    var viewEl = ensureViewEl();
    if (viewEl) loadCount(key, shouldHit(key), viewEl, renderArticle);
  }

  function whenReady(fn) {
    if (typeof document === "undefined") return;
    if (document.readyState === "loading" && typeof document.addEventListener === "function") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  var Sejae = {
    NEW_DAYS: NEW_DAYS,
    NAMESPACE: NAMESPACE,
    SITE_KEY: SITE_KEY,
    BASE: BASE,
    isNew: isNew,
    kstDateStr: kstDateStr,
    fmtNum: fmtNum,
    apiUrl: apiUrl,
    isLocalOrAutomated: isLocalOrAutomated,
    isOptedOut: isOptedOut,
    shouldHit: shouldHit,
    applyNewBadges: applyNewBadges,
    fetchCount: fetchCount,
    handleMeFlag: handleMeFlag,
    init: init
  };
  if (root) root.Sejae = Sejae;

  whenReady(init);
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
