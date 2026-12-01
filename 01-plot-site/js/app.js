/* 查理和巧克力工厂 · 剧情时间线 交互逻辑
 * 中英切换 · 横向时间线滚动 · 场景弹窗（剧照+描述） · 人物弹窗
 */
(function () {
  "use strict";

  var DATA = window.CCTF;
  if (!DATA) return;

  var UI = DATA.UI;
  var FILM = DATA.FILM;
  var CHARS = DATA.CHARACTERS;
  var TIMELINE = DATA.TIMELINE;

  var charById = {};
  CHARS.forEach(function (c) { charById[c.id] = c; });

  var LANG_KEY = "cctf-lang";
  var lang = "zh";
  try {
    var saved = window.localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "zh") lang = saved;
  } catch (e) { /* localStorage 不可用则用默认语言 */ }

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function t() { return UI[lang]; }
  function pick(obj, base) {
    var key = base + (lang === "zh" ? "Zh" : "En");
    return obj[key] != null ? obj[key] : obj[base + "Zh"];
  }

  var state = { scene: null, sceneIndex: 0 };

  /* 自动播放：闲置 IDLE_MS 毫秒没人操作就自己开始；
     每一格 plot 展示 PLAY_MS 毫秒，跑完最后一格回到第一格继续。 */
  var IDLE_MS = 5000;      // 多久没操作就开播
  var PLAY_MS = 30000;     // 每个 plot 的展示时长
  var PLAY_LEAD_MS = 500;  // 先滑到该格，过了这段时间再弹剧照
  var PLAY_TICK_MS = 120;  // 心跳间隔（计时、切格都靠它）
  var activeAt = Date.now();
  var play = { on: false, index: 0, startedAt: 0, opened: false };

  /* ============================ 渲染 ============================ */

  function renderHeader() {
    var u = t();
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = lang === "zh"
      ? u.title + " · 剧情时间线"
      : u.title + " · Story Timeline";

    $("#brand").textContent = "2005 · TIM BURTON";
    $("#heroTag").textContent = u.heroTag;
    $("#heroTitle").textContent = u.title;
    $("#heroSub").textContent = u.subtitle;
    $("#hintScroll").textContent = u.hintScroll;
    $("#hintPhoto").textContent = u.hintPhoto;
    $("#hintChar").textContent = u.hintChar;

    var btn = $("#langToggle");
    btn.textContent = u.switchTo;
    btn.setAttribute("aria-label", lang === "zh" ? "Switch to English" : "切换为中文");
  }

  function renderFooter() {
    var u = t();
    $("#footerTitle").textContent = u.footerTitle;
    $("#footerText").textContent = u.footerText;
    var credit = FILM.year + " · " +
      (lang === "zh" ? FILM.directorZh + " 执导 · " + FILM.starsZh + " 主演"
                     : "Directed by " + FILM.directorEn + " · Starring " + FILM.starsEn);
    var disclaimer = lang === "zh"
      ? "本站为影迷向学习作品，与华纳兄弟及相关权利人无关联；影片与角色形象版权归其所有。"
      : "A fan-made educational project, not affiliated with Warner Bros.; all film imagery belongs to its rights holders.";
    $("#footerNote").textContent = credit + " · " + disclaimer;

    var links = $("#footerLinks");
    links.innerHTML = "";
    FILM.sources.forEach(function (s) {
      var a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = s.label + " ↗";
      links.appendChild(a);
    });
  }

  function charChip(c) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "char-chip";
    btn.setAttribute("data-char", c.id);
    btn.setAttribute("aria-label", c["name" + (lang === "zh" ? "Zh" : "En")]);
    var img = document.createElement("img");
    img.src = c.photo;
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", function () {
      img.remove();
      var span = document.createElement("span");
      span.className = "chip-fallback";
      span.textContent = c["name" + (lang === "zh" ? "Zh" : "En")].charAt(0);
      btn.insertBefore(span, btn.firstChild);
    });
    var name = document.createElement("span");
    name.className = "chip-name";
    name.textContent = c["name" + (lang === "zh" ? "Zh" : "En")];
    btn.appendChild(img);
    btn.appendChild(name);
    return btn;
  }

  function ticket(node, prevAct) {
    var u = t();
    var el = document.createElement("article");
    el.className = "ticket";
    el.setAttribute("data-scene", node.id);

    var box = document.createElement("div");
    box.className = "ticket-box";
    el.appendChild(box);

    var top = document.createElement("div");
    top.className = "ticket-top";
    var no = document.createElement("span");
    no.className = "ticket-no";
    no.textContent = node.no;
    var act = document.createElement("span");
    act.className = "ticket-act";
    act.textContent = pick(node, "act");
    top.appendChild(no);
    top.appendChild(act);
    el.appendChild(top);

    var photoBtn = document.createElement("button");
    photoBtn.type = "button";
    photoBtn.className = "photo-btn";
    photoBtn.setAttribute("data-scene-btn", node.id);
    photoBtn.setAttribute("aria-label",
      (lang === "zh" ? "查看「" + pick(node, "title") + "」的情节剧照"
                     : "View stills for “" + pick(node, "title") + "”"));
    var img = document.createElement("img");
    img.src = node.imgs[0].src;
    img.alt = pick(node.imgs[0], "cap");
    img.loading = "lazy";
    img.addEventListener("error", function () { img.src = "assets/img/poster.jpg"; });
    photoBtn.appendChild(img);
    el.appendChild(photoBtn);

    var h3 = document.createElement("h3");
    h3.className = "ticket-title";
    h3.textContent = pick(node, "title");
    el.appendChild(h3);

    var p = document.createElement("p");
    p.className = "ticket-text";
    p.textContent = pick(node, "text");
    el.appendChild(p);

    var cast = document.createElement("div");
    cast.className = "cast";
    var label = document.createElement("span");
    label.className = "cast-label";
    label.textContent = u.cast;
    cast.appendChild(label);
    node.chars.forEach(function (cid) {
      var c = charById[cid];
      if (c) cast.appendChild(charChip(c));
    });
    el.appendChild(cast);

    return el;
  }

  function renderTimeline() {
    var track = $("#tlTrack");
    track.innerHTML = "";
    var prevAct = "";
    TIMELINE.forEach(function (node) {
      var actName = pick(node, "act");
      if (actName !== prevAct) {
        var label = document.createElement("div");
        label.className = "act-label";
        label.textContent = actName;
        track.appendChild(label);
        prevAct = actName;
      }
      track.appendChild(ticket(node, prevAct));
    });
    observeTickets();
    updateProgress();
  }

  function observeTickets() {
    $$(".ticket").forEach(function (el) { el.classList.remove("is-in"); });
    if (!("IntersectionObserver" in window)) {
      $$(".ticket").forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        }
      });
    }, { root: $("#timeline"), threshold: 0.02, rootMargin: "0px 0px 0px 0px" });
    $$(".ticket").forEach(function (el) { io.observe(el); });
  }

  function updateProgress() {
    if (play.on) return; // 播放时进度条由计时器接管
    var tl = $("#timeline");
    var max = tl.scrollWidth - tl.clientWidth;
    var pct = max > 0 ? (tl.scrollLeft / max) * 100 : 100;
    $("#progressBar").style.width = Math.max(4, Math.min(100, pct)) + "%";
  }

  /* ============================ 场景弹窗 ============================ */

  function openScene(nodeId, index) {
    var node = null;
    TIMELINE.forEach(function (n) { if (n.id === nodeId) node = n; });
    if (!node || !node.imgs.length) return;
    state.scene = node;
    state.sceneIndex = index || 0;
    fillScene();
    var d = $("#sceneDialog");
    document.documentElement.classList.add("modal-open");
    if (!d.open) d.showModal();
  }

  function fillScene() {
    var node = state.scene;
    if (!node) return;
    var u = t();
    var imgs = node.imgs;
    var i = Math.max(0, Math.min(state.sceneIndex, imgs.length - 1));
    var cur = imgs[i];

    $("#sceneKicker").textContent = pick(node, "act");
    $("#sceneTitle").textContent = pick(node, "title");
    $("#sceneDesc").textContent = pick(node, "scene");
    $("#sceneSrc").textContent = u.sceneSource;

    var main = $("#sceneMain");
    main.src = cur.src;
    main.alt = pick(cur, "cap");
    main.onerror = function () { main.src = "assets/img/poster.jpg"; };

    var thumbs = $("#sceneThumbs");
    thumbs.innerHTML = "";
    imgs.forEach(function (im, idx) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "scene-thumb" + (idx === i ? " active" : "");
      b.setAttribute("aria-label",
        (lang === "zh" ? "查看第 " + (idx + 1) + " 张照片" : "Show photo " + (idx + 1)));
      var img = document.createElement("img");
      img.src = im.src;
      img.alt = "";
      img.loading = "lazy";
      b.appendChild(img);
      b.addEventListener("click", function () {
        state.sceneIndex = idx;
        fillScene();
      });
      thumbs.appendChild(b);
    });

    $("#sceneCap").textContent = pick(cur, "cap");
  }

  function closeScene() {
    var d = $("#sceneDialog");
    if (d.open) d.close();
    state.scene = null;
  }

  /* ============================ 人物弹窗 ============================ */

  var lastCharFocus = null;

  function openChar(cid) {
    var c = charById[cid];
    if (!c) return;
    var u = t();
    var d = $("#charDialog");

    $("#charKicker").textContent = u.cast + " · " + (lang === "zh" ? "人物介绍" : "Character");
    $("#charName").textContent = c["name" + (lang === "zh" ? "Zh" : "En")];
    $("#charActor").textContent = (lang === "zh" ? "演员： " + c.actorZh : "Played by " + c.actorEn);
    $("#charTag").textContent = pick(c, "tagline");

    var bio = $("#charBio");
    bio.innerHTML = "";
    pick(c, "bio").forEach(function (para) {
      var p = document.createElement("p");
      p.textContent = para;
      bio.appendChild(p);
    });

    var src = $("#charSrc");
    src.innerHTML = "";
    var label = document.createElement("span");
    label.textContent = u.charSource;
    src.appendChild(label);
    c.sources.forEach(function (s) {
      var a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = s.label + " ↗";
      src.appendChild(a);
    });

    var img = $("#charImg");
    img.src = c.photo;
    img.alt = c["name" + (lang === "zh" ? "Zh" : "En")];
    img.onerror = function () {
      img.removeAttribute("src");
      img.style.display = "none";
    };

    lastCharFocus = document.activeElement;
    document.documentElement.classList.add("modal-open");
    if (!d.open) d.showModal();
  }

  /* ============================ 交互绑定 ============================ */

  /* ---------- 带惯性的平滑横向滚动 ---------- */
  var tlScrollTarget = null;
  var tlRaf = null;
  var tlSnapTimer = null;

  function tlStopMomentum() {
    if (tlRaf) { cancelAnimationFrame(tlRaf); tlRaf = null; }
    if (tlSnapTimer) { clearTimeout(tlSnapTimer); tlSnapTimer = null; }
    tlScrollTarget = null;
  }

  function tlTick() {
    var tl = $("#timeline");
    if (tlScrollTarget == null) { tlRaf = null; return; }
    var diff = tlScrollTarget - tl.scrollLeft;
    if (Math.abs(diff) < 0.5) { tl.scrollLeft = tlScrollTarget; tlStopMomentum(); return; }
    tl.scrollLeft += diff * 0.3;
    tlRaf = requestAnimationFrame(tlTick);
  }

  function tlScrollTo(target) {
    var tl = $("#timeline");
    var max = tl.scrollWidth - tl.clientWidth;
    if (max <= 0) return;
    target = Math.max(0, Math.min(max, target));
    tlScrollTarget = target;
    if (!tlRaf) tlRaf = requestAnimationFrame(tlTick);
    // 页面空闲或标签在后台时 rAF 会被节流，惯量动画可能卡在半路；
    // 到点还没滑到位就直接落位，保证自动播放不会越走越偏。
    if (tlSnapTimer) clearTimeout(tlSnapTimer);
    tlSnapTimer = setTimeout(function () {
      tlSnapTimer = null;
      if (tlScrollTarget == null) return;
      tlStopMomentum();
      tl.scrollLeft = target;
    }, 1400);
  }

  function tlScrollBy(delta) {
    var base = tlScrollTarget == null ? $("#timeline").scrollLeft : tlScrollTarget;
    tlScrollTo(base + delta);
  }

  function bindTimeline() {
    var tl = $("#timeline");
    var track = $("#tlTrack");

    // 上/下一张
    function step(dir) {
      var first = $(".ticket");
      var w = first ? first.getBoundingClientRect().width + 26 : 360;
      tlScrollBy(dir * w);
    }
    $("#prevBtn").addEventListener("click", function () { step(-1); });
    $("#nextBtn").addEventListener("click", function () { step(1); });

    // 滚轮：只有横向手势（触控板两指左右滑）或按住 Shift 滚动才转给时间线；
    // 普通竖向滚轮一律还给页面，否则整页都没法上下翻。
    tl.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.metaKey) return;
      var horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horizontal && !e.shiftKey) return;
      var d = horizontal ? e.deltaX : e.deltaY;
      if (!d) return;
      if (e.deltaMode === 1) d *= 20;
      else if (e.deltaMode === 2) d *= tl.clientWidth;
      var max = tl.scrollWidth - tl.clientWidth;
      if (max <= 0) return;
      var atEdge = (d < 0 && tl.scrollLeft <= 0) || (d > 0 && tl.scrollLeft >= max - 1);
      if (atEdge && tlScrollTarget == null) return;
      e.preventDefault();
      tlScrollBy(d * 2.4);
    }, { passive: false });

    // 指针拖动（拖动时取消惯性，直接跟手）
    var dragging = false, startX = 0, startLeft = 0, moved = false;
    tl.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      if (e.target.closest("button")) return; // 让按钮自己处理点击
      dragging = true; moved = false;
      tlStopMomentum();
      startX = e.clientX; startLeft = tl.scrollLeft;
      tl.classList.add("dragging");
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      tlScrollTarget = null;
      tl.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", function () {
      dragging = false;
      tl.classList.remove("dragging");
      if (moved) setTimeout(function () { moved = false; }, 80);
    });
    // 拖动后抑制误触点击
    track.addEventListener("click", function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);

    // 键盘 ←/→
    tl.setAttribute("tabindex", "0");
    tl.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    });

    tl.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);

    // 卡片内交互（事件委托）
    track.addEventListener("click", function (e) {
      var photo = e.target.closest("[data-scene-btn]");
      if (photo) { openScene(photo.getAttribute("data-scene-btn"), 0); return; }
      var chip = e.target.closest("[data-char]");
      if (chip) { openChar(chip.getAttribute("data-char")); return; }
    });

    // 场景弹窗：键盘左右切换图片
    document.addEventListener("keydown", function (e) {
      var sd = $("#sceneDialog");
      if (!sd.open || !state.scene) return;
      if (e.key === "ArrowRight") {
        state.sceneIndex = (state.sceneIndex + 1) % state.scene.imgs.length;
        fillScene();
        e.preventDefault();
      } else if (e.key === "ArrowLeft") {
        state.sceneIndex = (state.sceneIndex - 1 + state.scene.imgs.length) % state.scene.imgs.length;
        fillScene();
        e.preventDefault();
      }
    });
  }

  function bindDialogs() {
    var sd = $("#sceneDialog");
    var cd = $("#charDialog");

    [sd, cd].forEach(function (d) {
      $$("[data-close]", d).forEach(function (b) {
        b.addEventListener("click", function () { d.close(); });
      });
      // 点击遮罩关闭
      d.addEventListener("click", function (e) {
        if (e.target === d) d.close();
      });
      d.addEventListener("close", function () {
        if (d === sd) state.scene = null;
        document.documentElement.classList.remove("modal-open");
      });
    });
  }

  function bindLang() {
    $("#langToggle").addEventListener("click", function () {
      lang = lang === "zh" ? "en" : "zh";
      try { window.localStorage.setItem(LANG_KEY, lang); } catch (e) { /* 无法持久化时忽略 */ }
      var tl = $("#timeline");
      var keepScroll = tl ? tl.scrollLeft : 0;
      renderAll();
      if (tl) tl.scrollLeft = keepScroll;
      if ($("#sceneDialog").open) fillScene();
      if ($("#charDialog").open) {
        var cid = $("#charDialog").getAttribute("data-cid");
        if (cid) openChar(cid);
      }
    });
  }

  /* ============================ 自动播放 ============================ */

  // 把某一格滑到视口正中
  function centerTicket(i) {
    var tl = $("#timeline");
    var el = $$(".ticket")[i];
    if (!el) return;
    tlScrollTo(el.offsetLeft - (tl.clientWidth - el.offsetWidth) / 2);
  }

  function markPlaying(i) {
    $$(".ticket").forEach(function (el, idx) {
      el.classList.toggle("is-playing", idx === i);
    });
  }

  // 有人动过页面：暂存时间，正在播的话先停下把控制权交回去
  function markActive() {
    activeAt = Date.now();
    if (play.on) stopPlay();
  }

  // 从离视口中心最近的一格开播，而不是每次都倒回第 1 格
  function nearestIndex() {
    var tl = $("#timeline");
    var els = $$(".ticket");
    if (!els.length) return 0;
    if (tl.scrollLeft <= 2) return 0; // 还在最左端：从第 1 格开始
    var mid = tl.scrollLeft + tl.clientWidth / 2;
    var best = 0, bestD = Infinity;
    for (var i = 0; i < els.length; i++) {
      var d = Math.abs(els[i].offsetLeft + els[i].offsetWidth / 2 - mid);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function hasStills(node) {
    return !!(node && node.imgs && node.imgs.length);
  }

  function gotoPlot(i) {
    play.index = i;
    play.startedAt = Date.now();
    play.opened = false;
    markPlaying(i);
    centerTicket(i);
  }

  function playTick() {
    if (!play.on) return;
    // 标签页在后台时计时会被浏览器节流，先别推进，回来重新计满这一格
    if (document.hidden) { play.startedAt = Date.now(); return; }
    var elapsed = Date.now() - play.startedAt;
    var leftMs = PLAY_MS - elapsed;

    $("#progressBar").style.width =
      Math.min(100, ((play.index + Math.min(1, elapsed / PLAY_MS)) / TIMELINE.length) * 100) + "%";

    if (!play.opened && elapsed >= PLAY_LEAD_MS) {
      play.opened = true;
      var node = TIMELINE[play.index];
      if (hasStills(node)) openScene(node.id, 0);
    }
    // 这一格若有多张剧照，把 30 秒平分给它们，按时间轮着放（不另设计时器，直接由已过时长推）
    if (play.opened && state.scene && state.scene.imgs.length > 1) {
      var n = state.scene.imgs.length;
      var at = Math.min(n - 1, Math.floor((elapsed / PLAY_MS) * n));
      if (at !== state.sceneIndex) {
        state.sceneIndex = at;
        fillScene();
      }
    }
    if (leftMs <= 0) {
      closeScene(); // 换成下一格的剧照
      gotoPlot((play.index + 1) % TIMELINE.length);
    }
  }

  function startPlay() {
    if (play.on || !TIMELINE.length) return;
    play.on = true;
    gotoPlot(nearestIndex());
  }

  function stopPlay() {
    if (!play.on) return;
    play.on = false;
    markPlaying(-1);
    updateProgress();
  }

  // 一次心跳干两件事：在播就推进，没在播就看闲置够不够久
  function heartbeat() {
    if (play.on) { playTick(); return; }
    if (Date.now() - activeAt >= IDLE_MS) startPlay();
  }

  // 任何输入都算「有人在用」：停下自动播放，并重新开始算闲置时间
  ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"].forEach(function (ev) {
    window.addEventListener(ev, markActive, { passive: true });
  });

  window.setInterval(heartbeat, PLAY_TICK_MS);

  /* ============================ 启动 ============================ */

  function renderAll() {
    renderHeader();
    renderTimeline();
    renderFooter();
  }

  document.addEventListener("DOMContentLoaded", function () {
    renderAll();
    bindTimeline();
    bindDialogs();
    bindLang();
    var track = $("#tlTrack");
    track.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-char]");
      if (chip) $("#charDialog").setAttribute("data-cid", chip.getAttribute("data-char"));
    }, true);
  });
})();
