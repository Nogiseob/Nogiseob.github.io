/* 노기섭의 감동진 서재 — 오디오 첫 터치 자동 재생 + 떠다니는 정지/재생 버튼
 * 원본: work_editorial/audio_web.js → 빌드 때 repos/Nogiseob.github.io/assets/audio.js 로 복사된다.
 * 웹 홈페이지의 「오디오로 듣기」 글이 있는 페이지에만 넣는다(audio.py). 피클 미니앱에는 넣지 않는다.
 *
 *  1) 페이지가 열리면 <audio class="audio-player"> 에 play() 를 먼저 시도한다.
 *     브라우저가 자동 재생을 허용하면 그대로 재생한다.
 *  2) 막히면(모바일 사파리·크롬·삼성 인터넷 등) 문서의 첫 사용자 상호작용
 *     (click · touchend · keydown)에서 한 번만 play() 를 다시 시도한다.
 *     <audio> 컨트롤 자체, 떠다니는 버튼(.audio-fab), 링크(외부 링크 포함) 클릭은 제외한다.
 *     재생이 실패하면 조용히 무시한다(오류 표시 없음).
 *  3) 오른쪽 아래 고정 알약 버튼 — 재생 중 '❚❚ 오디오 정지', 멈춤·대기 '▶ 오디오 듣기'.
 *  4) 사용자가 직접 멈추면(떠다니는 버튼 또는 기본 오디오 컨트롤의 일시정지) localStorage
 *     seojae-audio-off = "1" 로 기록해, 같은 브라우저에서 다른 글로 넘어가도 다시 자동 재생하지 않는다.
 *     직접 재생하면(떠다니는 버튼 또는 기본 재생 버튼) 기록을 지운다.
 */
(function (root) {
  "use strict";

  var OFF_KEY = "seojae-audio-off";
  var GESTURE_EVENTS = ["click", "touchend", "keydown"];
  var OPTS = { capture: true, passive: true };

  var doc = root && root.document;
  if (!doc || !doc.querySelector || !doc.createElement) return;
  var audio = doc.querySelector("audio.audio-player");
  if (!audio) return;

  function readOff() {
    try { return root.localStorage.getItem(OFF_KEY) === "1"; } catch (e) { return false; }
  }

  function writeOff(off) {
    try {
      if (off) root.localStorage.setItem(OFF_KEY, "1");
      else root.localStorage.removeItem(OFF_KEY);
    } catch (e) {}
  }

  // ── 떠다니는 정지/재생 버튼 ─────────────────────────────
  var fab = doc.createElement("button");
  fab.className = "audio-fab";
  fab.setAttribute("type", "button");
  fab.setAttribute("aria-pressed", "false");
  fab.setAttribute("aria-label", "오디오 듣기");
  var ico = doc.createElement("span");
  ico.className = "audio-fab-ico";
  ico.setAttribute("aria-hidden", "true");
  ico.textContent = "▶";
  var lab = doc.createElement("span");
  lab.className = "audio-fab-txt";
  lab.textContent = "오디오 듣기";
  fab.appendChild(ico);
  fab.appendChild(lab);
  if (doc.body && doc.body.appendChild) doc.body.appendChild(fab);

  var hint = doc.querySelector(".audio-hint");

  function isPlaying() {
    return !audio.paused && !audio.ended;
  }

  function render() {
    var playing = isPlaying();
    fab.className = playing ? "audio-fab is-playing" : "audio-fab";
    fab.setAttribute("aria-pressed", playing ? "true" : "false");
    fab.setAttribute("aria-label", playing ? "오디오 정지" : "오디오 듣기");
    ico.textContent = playing ? "❚❚" : "▶";
    lab.textContent = playing ? "오디오 정지" : "오디오 듣기";
    if (hint && hint.style) hint.style.display = readOff() ? "none" : "";
  }

  function playNow(onFail) {
    var p;
    try { p = audio.play(); }
    catch (e) { if (onFail) onFail(); return; }
    if (p && typeof p.then === "function") {
      p.then(function () { render(); }, function () { if (onFail) onFail(); });
    } else {
      render();
    }
  }

  // ── 첫 사용자 상호작용(막혔을 때 한 번만) ───────────────
  var armed = false;
  var handled = false;
  var started = false;

  function isExcluded(target) {
    if (!target || typeof target.closest !== "function") return false;
    if (target.closest("audio")) return true;        // 기본 오디오 컨트롤
    if (target.closest(".audio-fab")) return true;   // 떠다니는 정지/재생 버튼
    if (target.closest("a[href]")) return true;      // 링크(외부 링크 포함)·다른 글로 이동
    return false;
  }

  function arm() {
    if (armed || handled) return;
    armed = true;
    for (var i = 0; i < GESTURE_EVENTS.length; i++) {
      doc.addEventListener(GESTURE_EVENTS[i], onGesture, OPTS);
    }
  }

  function disarm() {
    if (!armed) return;
    armed = false;
    for (var i = 0; i < GESTURE_EVENTS.length; i++) {
      doc.removeEventListener(GESTURE_EVENTS[i], onGesture, OPTS);
    }
  }

  function onGesture(e) {
    if (handled) return;
    if (isExcluded(e && e.target)) return;
    handled = true;
    disarm();
    if (isPlaying() || readOff()) return;
    playNow(null);                                   // 실패하면 조용히 무시
  }

  // ── 오디오 상태가 바뀔 때 ───────────────────────────────
  audio.addEventListener("play", function () {
    started = true;
    writeOff(false);          // 기본 재생 버튼을 눌러도 여기로 온다 — 꺼 둔 상태 해제
    disarm();
    render();
  });
  audio.addEventListener("pause", function () {
    render();
    if (started && !audio.ended && !doc.hidden) {
      // 자연스럽게 끝났을 때(pause 다음 ended)는 '꺼 둠'으로 기록하지 않는다.
      setTimeout(function () {
        if (started && audio.paused && !audio.ended) {
          writeOff(true);
          render();
        }
      }, 0);
    }
  });
  audio.addEventListener("ended", function () {
    started = false;
    render();
  });

  // ── 떠다니는 버튼 ──────────────────────────────────────
  fab.addEventListener("click", function (e) {
    if (e && e.preventDefault) e.preventDefault();
    if (isPlaying()) {
      writeOff(true);
      try { audio.pause(); } catch (err) {}
      render();
      return;
    }
    writeOff(false);
    playNow(render);
  });

  // ── 시작 ───────────────────────────────────────────────
  function init() {
    render();
    if (readOff()) return;        // 사용자가 꺼 둔 상태 — 자동 재생도, 첫 터치 대기도 하지 않는다
    arm();                        // 막혔을 때를 대비해 첫 상호작용을 기다린다
    playNow(null);                // 먼저 시도: 브라우저가 허용하면 바로 재생
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
