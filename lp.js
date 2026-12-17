// 夜恋 告知LP の動き（デザインツールの Component を素の JavaScript に移したもの）
(function () {
  'use strict';
  var calm = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var hasIO = 'IntersectionObserver' in window;
  var root = document.getElementById('lp-root');
  if (!root) return;

  // ---- メニュー ----
  var navBtn = document.getElementById('nav-btn');
  var navWrap = document.getElementById('nav-wrap');
  function setMenu(open) {
    navWrap.hidden = !open;
    navBtn.classList.toggle('open', open);
    navBtn.setAttribute('aria-expanded', String(open));
    navBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  }
  navBtn.addEventListener('click', function () { setMenu(navWrap.hidden); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !navWrap.hidden) setMenu(false); });

  // 「開催日・お申し込み」の見出しが画面の一番上に来るようにスクロール
  function goEvents(e) {
    setMenu(false);
    var t = root.querySelector('#events .entry-head');
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  }

  // ---- 開催日程のスライダー ----
  var list = document.getElementById('ticket-list');
  var drag = null, moved = false;
  function slide(dir) {
    if (!list) return;
    var max = list.scrollWidth - list.clientWidth;
    var left = list.scrollLeft + dir * 302;
    if (dir > 0 && list.scrollLeft >= max - 4) left = 0;
    if (dir < 0 && list.scrollLeft <= 4) left = max;
    list.scrollTo({ left: left, behavior: calm() ? 'auto' : 'smooth' });
  }
  if (list) {
    var dragEnd = function () {
      if (!drag) return;
      drag = null;
      list.style.scrollSnapType = ''; list.style.userSelect = '';
    };
    list.addEventListener('pointerdown', function (e) {
      moved = false;
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: list.scrollLeft };
    });
    list.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!moved && Math.abs(dx) < 6) return;
      moved = true;
      list.style.scrollSnapType = 'none'; list.style.userSelect = 'none';
      list.scrollLeft = drag.left - dx;
    });
    list.addEventListener('pointerup', dragEnd);
    list.addEventListener('pointerleave', dragEnd);
    // ドラッグがチケットボタンの上で終わってもリンクを開かない
    list.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
    list.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  // data-act のボタン・リンク
  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'slidePrev') slide(-1);
    else if (act === 'slideNext') slide(1);
    else if (act === 'goEvents') goEvents(e);
    else if (act === 'closeMenu') setMenu(false);
  });

  // ---- 動画：画面に入っている間だけ再生。音をオンにしていれば、画面に入るとフェードイン・外れるとフェードアウト ----
  var video = document.getElementById('lp-video');
  var sndBtn = document.getElementById('snd-btn');
  var soundOn = false, inView = false, fadeRaf = 0;
  function setSound(on) {
    soundOn = on;
    if (!sndBtn) return;
    sndBtn.setAttribute('aria-pressed', String(on));
    sndBtn.querySelector('.snd-on').hidden = !on;
    sndBtn.querySelector('.snd-off').hidden = on;
  }
  function fadeTo(target, ms, done) {
    cancelAnimationFrame(fadeRaf);
    var from = video.volume, t0 = performance.now();
    var step = function (now) {
      var k = Math.min(1, (now - t0) / ms);
      try { video.volume = from + (target - from) * k; } catch (err) {}
      if (k < 1) fadeRaf = requestAnimationFrame(step);
      else if (done) done();
    };
    fadeRaf = requestAnimationFrame(step);
  }
  function play() {
    var p = video.play();
    if (p && p.catch) p.catch(function () {
      // タップなしで音付き再生を断られたら、消音で再生する
      video.muted = true; setSound(false); video.play().catch(function () {});
    });
  }
  function showVideo(on) {
    if (on === inView) return;
    inView = on;
    if (on) {
      if (soundOn) { video.volume = 0; video.muted = false; play(); fadeTo(1, 900); }
      else { video.muted = true; play(); }
    } else if (soundOn) {
      fadeTo(0, 700, function () { if (!inView) video.pause(); });
    } else {
      video.pause();
    }
  }
  if (video) {
    video.muted = true; video.volume = 1;
    if (sndBtn) sndBtn.addEventListener('click', function () {
      var on = !soundOn;
      setSound(on);
      if (on) { video.volume = 0; video.muted = false; play(); fadeTo(1, 600); }
      else { fadeTo(0, 400, function () { video.muted = true; video.volume = 1; }); }
    });
    if (!hasIO) showVideo(true);
    else new IntersectionObserver(function (es) {
      es.forEach(function (e) { showVideo(e.isIntersecting && e.intersectionRatio >= 0.5); });
    }, { threshold: [0, 0.5, 1] }).observe(video);
  }

  // ---- 参加者の声：ゆっくり左へ流れる。スクロール・ドラッグ・ホバー中は止まる ----
  var voices = document.getElementById('voices');
  if (voices && !calm()) {
    var vSeen = !hasIO, vHovered = false, vTouching = false, vHoldUntil = 0, vDrag = null, vLast = 0, vPos = voices.scrollLeft;
    var vSeq = Array.prototype.filter.call(voices.children, function (c) { return c.classList.contains('voice'); });
    if (hasIO) new IntersectionObserver(function (es) { es.forEach(function (e) { vSeen = e.isIntersecting; }); }).observe(voices);
    var vApply = function () { vSeq.forEach(function (c, i) { c.style.order = String(i); }); };
    // 左端から完全に出た1枚を（複製せず flex の order で）右端へ回す
    var vLoop = function () {
      if (vSeq.length < 3) return;
      var gap = parseFloat(getComputedStyle(voices).columnGap) || 18;
      var shift = 0, guard = 0;
      while (guard++ < vSeq.length) {
        var w = vSeq[0].offsetWidth + gap;
        if (voices.scrollLeft >= w + 4) { vSeq.push(vSeq.shift()); vApply(); voices.scrollLeft -= w; shift -= w; }
        else break;
      }
      if (shift) { vPos = voices.scrollLeft; if (vDrag) vDrag.left += shift; }
    };
    var SPEED = 22; // px/秒
    var tick = function (now) {
      var dt = vLast ? Math.min(0.05, (now - vLast) / 1000) : 0;
      vLast = now;
      var max = voices.scrollWidth - voices.clientWidth;
      // 閲覧者が動かした（指で動かしている最中・離したあとの慣性スクロール中も含む）。
      // 動いている間は止める時間を延ばし続け、止まってから3秒後に自動スクロールを再開する
      if (Math.abs(voices.scrollLeft - vPos) > 2) { vPos = voices.scrollLeft; vHold(); }
      var busy = vDrag || vHovered || vTouching || now < vHoldUntil;
      if (vSeen && !busy && max > 0) { vPos += SPEED * dt; voices.scrollLeft = vPos; vLoop(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    var vHold = function () { vHoldUntil = performance.now() + 3000; };
    var vUp = function () {
      if (!vDrag) return;
      vDrag = null; voices.classList.remove('dragging'); vHold();
    };
    voices.addEventListener('pointerdown', function (e) {
      vHold();
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      vDrag = { x: e.clientX, left: voices.scrollLeft, moved: false };
    });
    voices.addEventListener('pointermove', function (e) {
      if (!vDrag) return;
      var dx = e.clientX - vDrag.x;
      if (!vDrag.moved && Math.abs(dx) < 5) return;
      vDrag.moved = true;
      voices.classList.add('dragging');
      voices.scrollLeft = vDrag.left - dx;
      vPos = voices.scrollLeft;
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { voices.addEventListener(t, vUp); });
    voices.addEventListener('wheel', vHold, { passive: true });
    // 指が触れている間は自動スクロールも並べ替えもしない
    voices.addEventListener('touchstart', function () { vTouching = true; vHold(); }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (t) {
      voices.addEventListener(t, function () { vTouching = false; vHold(); }, { passive: true });
    });
    voices.addEventListener('mouseenter', function () { vHovered = true; });
    voices.addEventListener('mouseleave', function () { vHovered = false; vHold(); });
    voices.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  // ---- CONTENTS の数字：カードが見えてから2秒後に Ⅰ、以降2秒ごとに点灯 ----
  var nums = root.querySelectorAll('.fw-num');
  var box = root.querySelector('.features');
  if (nums.length && box && !calm() && hasIO) {
    root.classList.add('num-seq');
    var nio = new IntersectionObserver(function (es) {
      if (!es.some(function (e) { return e.isIntersecting; })) return;
      nio.disconnect();
      Array.prototype.forEach.call(nums, function (n, i) { setTimeout(function () { n.classList.add('lit'); }, 2000 + i * 2000); });
    }, { threshold: 0.15 });
    nio.observe(box);
  }

  // ---- スクロールで要素がふわっと現れる ----
  if (hasIO && !calm()) {
    var sel = '.hero .container > *, .entry-head, .about-text, .pillar, .feature, .ticket, .video-slot, .results-logo, .voices, .plan, .page details, .contact-box, .organizer-name, #page4 .entry-head + div, .ticket-slider + .note';
    var els = Array.prototype.slice.call(root.querySelectorAll(sel));
    els.forEach(function (el) {
      // 同じ種類の兄弟は順番に現れる
      var kin = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.matches(sel); });
      el.style.transitionDelay = (Math.min(kin.indexOf(el), 5) * 0.09) + 's';
      el.classList.add('rv');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
    root.classList.add('rv-on');
  }
})();
