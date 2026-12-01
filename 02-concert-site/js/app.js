/* Wonka's Winter Factory Concert — bilingual page + one-click ticket download.
 * No dependencies. Every ticket pixel is drawn with canvas 2D. */

(function () {
  "use strict";

  var C = window.CONCERT;
  var $ = function (id) { return document.getElementById(id); };
  var LANG_KEY = "concert-lang";

  // ---------------------------------------------------------------- language
  var lang = (function () {
    var forced = /[?&]lang=(zh|en)/.exec(location.search);
    if (forced) return forced[1];
    try {
      var saved = localStorage.getItem(LANG_KEY);
      if (saved === "zh" || saved === "en") return saved;
    } catch (e) {
      /* 隐私模式下读不到，用默认英文 */
    }
    return "en";
  })();

  function t() {
    return C.ui[lang];
  }

  // 取字段：中文模式下优先用 `名字Zh`，没有就退回英文原文
  function pick(obj, name) {
    if (!obj) return "";
    if (lang === "zh" && obj[name + "Zh"] != null) return obj[name + "Zh"];
    return obj[name] != null ? obj[name] : "";
  }

  function setLang(next) {
    lang = next === "zh" ? "zh" : "en";
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch (e) {
      /* 存不了也不影响本次使用 */
    }
    renderPage();
    drawTicket($("guestName").value);
    $("previewCap").textContent = downloaded ? t().downloadedCap : t().previewCap;
  }

  // ---------------------------------------------------------------- helpers
  function hash(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function seatFor(name) {
    var h = hash(name.toLowerCase().trim());
    var rows = "ABCDEF";
    return {
      row: rows[h % rows.length],
      seat: (h % 24) + 1,
      code: "WONKA-" + (h % 9000 + 1000) + "-" + String(h % 7919 + 1).padStart(3, "0"),
    };
  }

  function prettyDate(iso) {
    var d = new Date(iso + "T00:00:00");
    if (isNaN(d)) return iso;
    var days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var months = ["January", "February", "March", "April", "May", "June",
                  "July", "August", "September", "October", "November", "December"];
    if (lang === "zh") {
      return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日";
    }
    return days[d.getDay()] + ", " + d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear();
  }

  function dateText() {
    return lang === "zh" ? pick(C, "dateLabelZh") : pick(C, "dateLabel");
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }

  // ---------------------------------------------------------------- page
  var downloaded = false;

  function renderPage() {
    var u = t();
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    $("pageTitle").textContent = pick(C, "titleEn") ? (lang === "zh" ? C.titleZh : C.titleEn) : C.titleEn;

    $("langToggle").textContent = u.langBtn;
    $("langToggle").setAttribute("aria-label", u.langLabel);

    $("kicker").textContent = pick(C, "kicker");
    $("title").textContent = lang === "zh" ? C.titleZh : C.titleEn;
    $("tagline").textContent = pick(C, "tagline");

    var chips = [
      [u.chipDate, dateText()],
      [u.chipTime, pick(C, "timeLabel")],
      [u.chipVenue, pick(C, "venue")],
      [u.chipTickets, pick(C, "priceStudent") + " / " + pick(C, "priceGeneral")],
    ];
    $("chips").innerHTML = chips
      .map(function (pair) {
        return '<span class="chip"><b>' + esc(pair[0]) + "</b>" + esc(pair[1]) + "</span>";
      })
      .join("");

    $("claimCta").textContent = u.claimCta;
    $("programmeCta").textContent = u.programmeCta;

    $("programmeHeading").textContent = u.programmeHeading;
    $("programmeLede").textContent = u.programmeLede;
    $("acts").innerHTML = C.programme
      .map(function (a) {
        return (
          '<li class="act">' +
          '<span class="act-no">' + esc(pick(a, "act")) + "</span>" +
          '<span><span class="act-title">' + esc(pick(a, "title")) + "</span>" +
          '<span class="act-note">' + esc(pick(a, "note")) + "</span></span>" +
          '<span class="act-who">' + esc(pick(a, "performer")) + "</span>" +
          "</li>"
        );
      })
      .join("");

    $("ticketHeading").textContent = u.ticketHeading;
    $("ticketLede").textContent = u.ticketLede;
    $("nameLabel").textContent = u.nameLabel;
    $("guestName").setAttribute("placeholder", u.namePlaceholder);
    $("claimBtn").textContent = u.downloadBtn;
    $("againBtn").textContent = u.againBtn;
    $("makerHint").textContent = u.hint;
    $("previewCap").textContent = downloaded ? u.downloadedCap : u.previewCap;

    $("faqHeading").textContent = u.faqHeading;
    $("faqList").innerHTML = C.faq
      .map(function (item, i) {
        return (
          "<details" + (i === 0 ? " open" : "") + "><summary>" + esc(pick(item, "q")) + "</summary>" +
          "<p>" + esc(pick(item, "a")) + "</p></details>"
        );
      })
      .join("");

    $("runNote").textContent = u.runNote;
    $("credits").innerHTML = (lang === "zh" ? C.creditsZh : C.credits)
      .map(function (line) { return "<li>" + esc(line) + "</li>"; })
      .join("");

    renderFacts();
  }

  function renderFacts() {
    var u = t();
    var seat = seatFor($("guestName").value);
    $("facts").innerHTML =
      "<li><span>" + esc(u.factDate) + "</span><span>" + esc(dateText()) + "</span></li>" +
      "<li><span>" + esc(u.factVenue) + "</span><span>" + esc(pick(C, "venue")) + "</span></li>" +
      "<li><span>" + esc(u.factPrice) + "</span><span>" + esc(pick(C, "priceStudent") + " / " + pick(C, "priceGeneral")) + "</span></li>" +
      "<li><span>" + esc(u.factRowSeat) + "</span><span>" + esc(seatText(seat)) + "</span></li>" +
      "<li><span>" + esc(u.factCode) + "</span><span>" + seat.code + "</span></li>";
  }

  function seatText(seat) {
    var tl = t().ticket;
    return lang === "zh"
      ? tl.row + " " + seat.row + " 排 · " + seat.seat + " " + tl.seat
      : tl.row + " " + seat.row + " · " + tl.seat + " " + seat.seat;
  }

  // ---------------------------------------------------------------- ticket
  var canvas = $("ticketCanvas");
  var ctx = canvas.getContext("2d");
  var W = canvas.width;
  var H = canvas.height;

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function swirl(g, cx, cy, radius, turns, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = "#e9b949";
    g.lineWidth = 3;
    g.beginPath();
    for (var a = 0; a <= Math.PI * 2 * turns; a += 0.08) {
      var r = radius * (a / (Math.PI * 2 * turns));
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r * 0.62;
      if (a === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
  }

  function fitText(g, text, maxWidth, startSize, family, weight) {
    var size = startSize;
    do {
      g.font = (weight || 700) + " " + size + "px " + family;
      if (g.measureText(text).width <= maxWidth) return size;
      size -= 2;
    } while (size > 12);
    return 12;
  }

  var SANS = 'Helvetica, Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
  var SERIF = 'Georgia, "Songti SC", "SimSun", serif';

  function drawTicket(name) {
    var tl = t().ticket;
    var guest = (name || "").trim() || (lang === "zh" ? "来宾" : "Guest");
    var seat = seatFor((name || "").trim() || "Guest");
    var g = ctx;

    g.clearRect(0, 0, W, H);

    var bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#2a1207");
    bg.addColorStop(0.45, "#180b07");
    bg.addColorStop(1, "#3a1c33");
    g.fillStyle = bg;
    roundRect(g, 0, 0, W, H, 26);
    g.fill();

    var glow = g.createRadialGradient(W * 0.22, H * 0.18, 40, W * 0.22, H * 0.18, W * 0.72);
    glow.addColorStop(0, "rgba(233,185,73,0.22)");
    glow.addColorStop(1, "rgba(233,185,73,0)");
    g.fillStyle = glow;
    roundRect(g, 0, 0, W, H, 26);
    g.fill();

    swirl(g, W * 0.86, H * 0.26, 200, 2.6, 0.22);
    swirl(g, W * 0.9, H * 0.74, 150, 2.2, 0.16);
    swirl(g, W * 0.08, H * 0.82, 130, 2, 0.14);

    g.save();
    g.strokeStyle = "rgba(233,185,73,0.85)";
    g.lineWidth = 3;
    g.setLineDash([16, 11]);
    roundRect(g, 26, 26, W - 52, H - 52, 18);
    g.stroke();
    g.restore();

    [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]].forEach(function (p) {
      g.beginPath();
      g.arc(p[0], p[1], 5, 0, Math.PI * 2);
      g.fillStyle = "#e9b949";
      g.fill();
    });

    // header
    g.textAlign = "center";
    g.fillStyle = "rgba(243,231,211,0.72)";
    g.font = "600 19px " + SANS;
    g.fillText(tl.admit, W / 2, 104);

    var titleSize = fitText(g, tl.title, W - 200, 92, SERIF, 700);
    g.fillStyle = "#e9b949";
    g.font = "700 " + titleSize + "px " + SERIF;
    g.fillText(tl.title, W / 2, 196);

    var sub = (lang === "zh" ? C.titleZh : C.titleEn).toUpperCase();
    var subSize = fitText(g, sub, W - 260, 26, SANS, 600);
    g.fillStyle = "rgba(243,231,211,0.88)";
    g.font = "600 " + subSize + "px " + SANS;
    g.fillText(sub, W / 2, 238);

    // divider
    g.strokeStyle = "rgba(233,185,73,0.4)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(W * 0.2, 268);
    g.lineTo(W * 0.44, 268);
    g.moveTo(W * 0.56, 268);
    g.lineTo(W * 0.8, 268);
    g.stroke();
    g.beginPath();
    g.arc(W / 2, 268, 7, 0, Math.PI * 2);
    g.fillStyle = "#e9b949";
    g.fill();

    // guest
    g.textAlign = "left";
    g.fillStyle = "rgba(183,156,134,0.95)";
    g.font = "600 15px " + SANS;
    g.fillText(tl.guest, 110, 348);

    var nameSize = fitText(g, guest, W - 420, 56, SERIF, 700);
    g.fillStyle = "#f3e7d3";
    g.font = "700 " + nameSize + "px " + SERIF;
    g.fillText(guest, 110, 404);

    var fields = [
      [tl.date, dateText(), 110, 500],
      [tl.doors, pick(C, "timeLabel"), 110, 596],
      [tl.venue, pick(C, "venue"), 110, 692],
      [tl.rowSeat, seatText(seat), 720, 500],
      [tl.code, seat.code, 720, 596],
      [tl.address, pick(C, "address"), 720, 692],
    ];

    fields.forEach(function (f) {
      g.fillStyle = "rgba(183,156,134,0.95)";
      g.font = "600 14px " + SANS;
      g.fillText(f[0], f[2], f[3] - 30);
      var size = fitText(g, f[1], 540, 25, SANS, 600);
      g.fillStyle = "#f3e7d3";
      g.font = "600 " + size + "px " + SANS;
      g.fillText(f[1], f[2], f[3]);
    });

    g.textAlign = "center";
    g.fillStyle = "rgba(183,156,134,0.8)";
    g.font = "500 15px " + SANS;
    var foot =
      pick(C, "priceStudent") + " " + tl.footer + " · " +
      pick(C, "priceGeneral") + " " + tl.footer2 + " · " +
      pick(C, "currencyNote");
    g.fillText(foot, W / 2, H - 54);

    return seat;
  }

  // ---------------------------------------------------------------- download
  function fileName(name) {
    var slug = (name || "guest").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return "wonka-ticket-" + (slug || "guest") + ".png";
  }

  function afterDownload() {
    downloaded = true;
    $("againBtn").hidden = false;
    $("previewCap").textContent = t().downloadedCap;
    renderFacts();
  }

  function downloadTicket() {
    var name = $("guestName").value;
    drawTicket(name);

    var fallback = function () {
      var a0 = document.createElement("a");
      a0.href = canvas.toDataURL("image/png");
      a0.download = fileName(name);
      a0.click();
      afterDownload();
    };

    if (!canvas.toBlob) {
      fallback();
      return;
    }

    canvas.toBlob(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = fileName(name);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
      afterDownload();
    }, "image/png");
  }

  // ---------------------------------------------------------------- wiring
  function init() {
    renderPage();
    drawTicket("");

    $("langToggle").addEventListener("click", function () {
      setLang(lang === "zh" ? "en" : "zh");
    });
    $("guestName").addEventListener("input", function () {
      drawTicket(this.value);
      renderFacts();
      $("previewCap").textContent = downloaded ? t().downloadedCap : t().previewCap;
    });
    $("guestName").addEventListener("keydown", function (e) {
      if (e.key === "Enter") downloadTicket();
    });
    $("claimBtn").addEventListener("click", downloadTicket);
    $("againBtn").addEventListener("click", downloadTicket);

    // 自检（无头测试用）：?selftest=1
    if (/[?&]selftest=1/.test(location.search)) {
      if (/[?&]toggle=1/.test(location.search)) $("langToggle").click();
      drawTicket("Test Guest");
      var px = ctx.getImageData(0, 0, 40, 40).data;
      var ink = 0;
      for (var i = 3; i < px.length; i += 4) if (px[i] > 0) ink++;
      canvas.toBlob(function (blob) {
        document.title =
          "SELFTEST lang=" + lang +
          " size=" + W + "x" + H +
          " ink=" + ink +
          " blob=" + (blob ? blob.size : 0) +
          " acts=" + document.querySelectorAll(".act").length +
          " faq=" + document.querySelectorAll(".faq details").length +
          " h1=" + (document.getElementById("title").textContent || "").slice(0, 24) +
          " stored=" + (function () {
            try { return localStorage.getItem(LANG_KEY) || "none"; } catch (e) { return "blocked"; }
          })() +
          " btn=" + document.getElementById("langToggle").textContent;
      }, "image/png");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
