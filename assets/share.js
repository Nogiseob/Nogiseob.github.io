/* 노기섭의 감동진 서재 — 글 나누기(공유 · 링크 복사)
 * 원본: work_editorial/share_web.js → 빌드 때 repos/Nogiseob.github.io/assets/share.js 로 복사된다.
 * 웹 홈페이지 개별 글 전용. 피클 미니앱(오프라인)에는 넣지 않는다.
 * 외부 SDK·CDN 없이 브라우저 기본 API만 쓴다.
 *
 *  - [data-share="native"]: navigator.share 를 지원하면 모바일 기본 공유 시트(카카오톡 포함)를 연다.
 *      지원하지 않으면 링크 복사로 대신한다.
 *  - [data-share="copy"]: 링크 복사. navigator.clipboard.writeText, 안 되면 hidden textarea + execCommand("copy").
 *      성공하면 버튼 글자를 "복사됨"으로 잠깐(2초) 바꿨다가 되돌린다.
 *  - 페이스북·X 버튼은 평범한 <a> 링크(새 창)라 스크립트가 없어도 그대로 동작한다.
 * 공유 URL은 HTML의 data-share-url 에 적혀 있다(짧은 주소가 있으면 짧은 주소, 없으면 canonical URL).
 */
(function (root) {
  "use strict";

  var COPY_MS = 2000;

  function shareUrlOf(el) {
    var u = el && el.getAttribute ? el.getAttribute("data-share-url") : "";
    if (u) return u;
    try {
      var loc = root.location;
      var href = String((loc.origin || (loc.protocol + "//" + loc.host)) + loc.pathname);
      return href.replace(/[?#].*$/, "");
    } catch (e) { return ""; }
  }

  function shareTitleOf(el) {
    var t = el && el.getAttribute ? el.getAttribute("data-share-title") : "";
    if (t) return t;
    try { return document.title || ""; } catch (e) { return ""; }
  }

  function flash(btn, text) {
    if (!btn || !btn.getAttribute) return;
    if (btn.__shareOrig === undefined) btn.__shareOrig = btn.textContent;
    btn.textContent = text;
    if (btn.__shareTimer) { try { clearTimeout(btn.__shareTimer); } catch (e) {} }
    btn.__shareTimer = setTimeout(function () {
      if (btn.__shareOrig !== undefined) btn.textContent = btn.__shareOrig;
      btn.__shareOrig = undefined;
      btn.__shareTimer = null;
      if (btn.className && btn.className.indexOf) {
        btn.className = btn.className.replace(/\s*is-copied/g, "");
      }
    }, COPY_MS);
  }

  // 옛 브라우저·비보안 맥락: 보이지 않는 textarea 를 골라 execCommand("copy")
  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      try { ta.focus(); ta.select(); } catch (e) {}
      try { if (typeof ta.setSelectionRange === "function") ta.setSelectionRange(0, text.length); } catch (e) {}
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function copyText(text, done) {
    try {
      var nav = root.navigator;
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
        nav.clipboard.writeText(text).then(
          function () { done(true); },
          function () { done(legacyCopy(text)); }
        );
        return;
      }
    } catch (e) {}
    done(legacyCopy(text));
  }

  function onClick(e) {
    var target = e && e.target;
    var el = target && typeof target.closest === "function" ? target.closest("[data-share]") : null;
    if (!el) return;
    var kind = el.getAttribute("data-share");
    if (kind !== "native" && kind !== "copy") return;   // 페이스북·X 링크는 그대로 연다
    if (e.preventDefault) e.preventDefault();
    var url = shareUrlOf(el);
    var title = shareTitleOf(el);

    if (kind === "native") {
      var nav = root.navigator;
      if (nav && typeof nav.share === "function") {
        try {
          var p = nav.share({ title: title, url: url });
          if (p && typeof p.then === "function") {
            p.then(null, function () { /* 취소(AbortError) 포함해 조용히 넘어간다 */ });
          }
          return;
        } catch (err) { /* 지원하지 않는 맥락이면 복사로 대체 */ }
      }
    }
    copyText(url, function (ok) {
      if (ok) {
        flash(el, "복사됨");
        if (el.className && el.className.indexOf) {
          if (el.className.indexOf("is-copied") < 0) el.className += " is-copied";
        }
      } else {
        flash(el, "복사 실패");
      }
    });
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", onClick);
  }

  var SejaeShare = {
    COPY_MS: COPY_MS,
    shareUrlOf: shareUrlOf,
    shareTitleOf: shareTitleOf,
    legacyCopy: legacyCopy,
    copyText: copyText,
    flash: flash,
    onClick: onClick
  };
  if (root) root.SejaeShare = SejaeShare;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
