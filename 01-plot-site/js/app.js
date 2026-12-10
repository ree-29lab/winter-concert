/* 查理和巧克力工厂 · 剧情时间线 交互逻辑
 * 中英切换 · 横向时间线滚动 · 场景弹窗（剧照+描述）
 */
(function () {
  "use strict";

  var DATA = window.CCTF;
  if (!DATA) return;

  var UI = DATA.UI;
  var FILM = DATA.FILM;
  var TIMELINE = DATA.TIMELINE;
  var PARTS = DATA.PARTS || [];

  /* 站点默认中文（打开即是中文版）；页头按钮可切英文，切换只在本页有效，
     刷新后仍回到中文——来看演出的多是中文读者，第一屏先说中文。 */
  var lang = "zh";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function t() { return UI[lang]; }
  function pick(obj, base) {
    var key = base + (lang === "zh" ? "Zh" : "En");
    return obj[key] != null ? obj[key] : obj[base + "Zh"];
  }

  /* 段名在数据里是「第四部分 · 工厂之旅」这种整串，卡片上只挂前半截，
     整串留给弹窗顶部——不然一整排卡片右侧都是同一行长字，太吵。 */
  function shortAct(node) {
    var full = pick(node, "act") || "";
    return full.split("·")[0].trim();
  }

  var state = { scene: null, sceneIndex: 0 };

  /* 自动播放：人是来看内容的，不是来看轮播的——闲置 25 秒才自己开播；
     每张卡停多久按它有几张剧照算——26 秒起步，每多一张加 6 秒
     （光读那段说明就要二十来秒，照片还得一张张看过去）。 */
  var IDLE_MS = 25000;
  var PLAY_BASE_MS = 26000;
  var PLAY_PER_PHOTO_MS = 6000;
  var PLAY_LEAD_MS = 500;  // 先滑到该格，过了这段时间再弹剧照
  var PLAY_TICK_MS = 120;  // 心跳间隔（计时、切格都靠它）
  var activeAt = Date.now();
  var play = { on: false, index: 0, startedAt: 0, opened: false, duration: PLAY_BASE_MS };

  function playMs(node) {
    var n = node && node.imgs ? node.imgs.length : 0;
    return PLAY_BASE_MS + PLAY_PER_PHOTO_MS * n;
  }

  /* ============================ 渲染 ============================ */

  function renderHeader() {
    var u = t();
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = lang === "zh"
      ? u.title + " · 演出剧情导览"
      : u.title + " · Scene Guide";

    $("#brand").textContent = "2026 · ARTS & DESIGN";
    $("#heroTag").textContent = u.heroTag;
    $("#heroTitle").textContent = u.title;
    $("#heroSub").textContent = u.subtitle;
    /* 两条提示留空就整块收起来，不留一块空白在标题下面 */
    $("#hintScroll").textContent = u.hintScroll;
    $("#hintPhoto").textContent = u.hintPhoto;
    var hints = $(".hero-hints");
    if (hints) hints.hidden = !(u.hintScroll || u.hintPhoto);

    var btn = $("#langToggle");
    btn.textContent = u.switchTo;
    btn.setAttribute("aria-label", lang === "zh" ? "Switch to English" : "切换为中文");
  }

  function renderFooter() {
    var u = t();
    $("#footerTitle").textContent = u.footerTitle;
    $("#footerText").textContent = u.footerText;
    /* 页脚那半句「年份 · 导演 · 主演」按内容拼：留空的项不参与，
       免得文案清空后页面上挂着「· Directed by · Starring」这种半截话。
       结构不动，只是空的不显示。 */
    var credit = [];
    if (FILM.year) credit.push(String(FILM.year));
    if (lang === "zh") {
      if (FILM.directorZh) credit.push(FILM.directorZh + " 执导");
      if (FILM.starsZh) credit.push(FILM.starsZh + " 主演");
    } else {
      if (FILM.directorEn) credit.push("Directed by " + FILM.directorEn);
      if (FILM.starsEn) credit.push("Starring " + FILM.starsEn);
    }
    var disclaimer = lang === "zh"
      ? "剧照摄于 2026-12-09 连排 · 剧本 CCF Official Script V2 · 导演 Mr. Matt · 音乐 Ms. Allen & Ms. Katie · 舞蹈 Mr. Matt & Mr. Toddy · 总策划 Ms. Sierra"
      : "Rehearsal stills, 9 December 2026 · Script: CCF Official Script V2 · Directed by Mr. Matt · Music: Ms. Allen & Ms. Katie · Dance: Mr. Matt & Mr. Toddy · Chief Planner: Ms. Sierra";
    $("#footerNote").textContent = credit.concat(disclaimer).join(" · ");

    var links = $("#footerLinks");
    links.innerHTML = "";
    (FILM.sources || []).forEach(function (s) {
      var a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = s.label + " ↗";
      links.appendChild(a);
    });
  }

  function ticket(node) {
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
    top.appendChild(no);
    /* 演出分五部分，编号右边挂一枚小字定位；完整段名放在弹窗里，卡片上不重复长串 */
    var part = document.createElement("span");
    part.className = "ticket-part";
    part.textContent = shortAct(node);
    top.appendChild(part);
    el.appendChild(top);

    /* 有的场次连排没拍到（第 18、19 场），没有照片就只出文字，不留空按钮 */
    var first = node.imgs && node.imgs[0];
    if (first) {
      var photoBtn = document.createElement("button");
      photoBtn.type = "button";
      photoBtn.className = "photo-btn";
      photoBtn.setAttribute("data-scene-btn", node.id);
      photoBtn.setAttribute("aria-label",
        (lang === "zh" ? "查看「" + pick(node, "title") + "」的情节剧照"
                       : "View stills for “" + pick(node, "title") + "”"));
      var img = document.createElement("img");
      img.src = first.src;
      img.alt = pick(first, "cap");
      img.loading = "lazy";
      img.addEventListener("error", function () { img.src = "assets/img/poster.jpg"; });
      photoBtn.appendChild(img);
      el.appendChild(photoBtn);
    } else {
      el.classList.add("ticket-nophoto");
      var voidBox = document.createElement("div");
      voidBox.className = "photo-void";
      voidBox.textContent = lang === "zh"
        ? "这一场连排没拍到 · 待补"
        : "No rehearsal stills for this scene yet";
      el.appendChild(voidBox);
    }

    var h3 = document.createElement("h3");
    h3.className = "ticket-title";
    h3.textContent = pick(node, "title");
    el.appendChild(h3);

    var p = document.createElement("p");
    p.className = "ticket-text";
    p.textContent = pick(node, "text");
    el.appendChild(p);

    return el;
  }

  /* 每个部分开头的说明卡：节目单上的段名 + 这一段讲了什么 + 共几场 */
  function partCard(node, count) {
    var el = document.createElement("article");
    el.className = "part-card";

    var no = document.createElement("span");
    no.className = "part-card-no";
    no.textContent = shortAct(node);
    el.appendChild(no);

    var h = document.createElement("h2");
    h.className = "part-card-title";
    h.textContent = pick(node, "act");
    el.appendChild(h);

    var info = null;
    PARTS.forEach(function (p) { if (p.actZh === node.actZh) info = p; });
    var p = document.createElement("p");
    p.className = "part-card-desc";
    p.textContent = info ? pick(info, "desc") : "";
    el.appendChild(p);

    var meta = document.createElement("span");
    meta.className = "part-card-meta";
    meta.textContent = lang === "zh" ? "本部分 " + count + " 场" : count + " scenes in this part";
    el.appendChild(meta);

    return el;
  }

  function renderTimeline() {
    var track = $("#tlTrack");
    track.innerHTML = "";
    var counts = {};
    TIMELINE.forEach(function (n) { counts[n.actZh] = (counts[n.actZh] || 0) + 1; });
    var lastAct = null;
    TIMELINE.forEach(function (node) {
      if (node.actZh !== lastAct) {
        track.appendChild(partCard(node, counts[node.actZh] || 0));
        lastAct = node.actZh;
      }
      track.appendChild(ticket(node));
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

    $("#sceneTitle").textContent = pick(node, "title");
    $("#sceneAct").textContent = pick(node, "act");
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

    [sd].forEach(function (d) {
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
      var tl = $("#timeline");
      var keepScroll = tl ? tl.scrollLeft : 0;
      renderAll();
      if (tl) tl.scrollLeft = keepScroll;
      if ($("#sceneDialog").open) fillScene();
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
    play.duration = playMs(TIMELINE[i]);
    play.opened = false;
    markPlaying(i);
    centerTicket(i);
  }

  function playTick() {
    if (!play.on) return;
    // 标签页在后台时计时会被浏览器节流，先别推进，回来重新计满这一格
    if (document.hidden) { play.startedAt = Date.now(); return; }
    var elapsed = Date.now() - play.startedAt;
    var leftMs = play.duration - elapsed;

    $("#progressBar").style.width =
      Math.min(100, ((play.index + Math.min(1, elapsed / play.duration)) / TIMELINE.length) * 100) + "%";

    if (!play.opened && elapsed >= PLAY_LEAD_MS) {
      play.opened = true;
      var node = TIMELINE[play.index];
      if (hasStills(node)) openScene(node.id, 0);
    }
    // 这一格若有多张剧照，把 30 秒平分给它们，按时间轮着放（不另设计时器，直接由已过时长推）
    if (play.opened && state.scene && state.scene.imgs.length > 1) {
      var n = state.scene.imgs.length;
      var at = Math.min(n - 1, Math.floor((elapsed / play.duration) * n));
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
  });
})();
