/* app.js — 军事理论 思考题与期末背诵纲要
 * 数据：data.js 的 MIL（14 讲 106 道思考题+截图索引）、outline.js 的 MIL_OUTLINE（背诵纲要）。
 * 视图 1「思考题」：按讲分组，只显示题目；点击卡片展开原视频答案截图 + 参考答案要点；每讲可展开知识点摘录；打卡存 localStorage（key: mil.checkin.<题目id>）。
 * 视图 2「期末背诵纲要」：按 PDF 专题渲染 ★必背/补/订 + 附录速记；条目上的 ▸ 按钮跳转到对应思考题卡片并展开。
 */
(function () {
  "use strict";

  var PREFIX = "mil.checkin.";
  var app = document.getElementById("app");
  var outlineRoot = document.getElementById("outline");
  var O = (typeof MIL_OUTLINE !== "undefined") ? MIL_OUTLINE : null;

  /* ---------- localStorage helpers ---------- */
  function getCheckin(id) {
    try { return localStorage.getItem(PREFIX + id); } catch (e) { return null; }
  }
  function setCheckin(id, val) {
    try {
      if (val) localStorage.setItem(PREFIX + id, val);
      else localStorage.removeItem(PREFIX + id);
    } catch (e) { /* ignore */ }
  }
  function todayStr() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  /* ---------- MathJax ---------- */
  function typeset(el) {
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetPromise(el ? [el] : undefined).catch(function () {});
    }
  }

  /* ---------- markdown -> html ---------- */
  function renderMd(src) {
    if (!window.marked) return "<p>" + String(src).replace(/\n/g, "<br>") + "</p>";
    return window.marked.parse(src, { gfm: true, breaks: false });
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* ---------- ★必背 映射：题目 id -> true ---------- */
  var STARRED = {};
  if (O) {
    O.sections.forEach(function (sec) {
      sec.items.forEach(function (it) {
        if (it.q && it.star) STARRED[it.q] = true;
      });
    });
  }

  /* ---------- HTML builders ---------- */
  function checkBtnHtml(id) {
    var done = getCheckin(id);
    if (done) {
      return '<button class="check done" type="button" data-check="' + id +
        '" title="点击取消打卡">✅ ' + done + '</button>';
    }
    return '<button class="check" type="button" data-check="' + id + '" title="标记为已打卡">打卡</button>';
  }

  function shotsHtml(sec) {
    if (!sec.shots || !sec.shots.length) return "";
    var items = sec.shots.map(function (f) {
      var src = "images/" + sec.dateDir + "/" + f.file;
      return '<figure class="shot">' +
        '<a href="' + src + '" target="_blank" rel="noopener">' +
        '<img src="' + src + '" alt="' + esc(f.alt || "") + '" loading="lazy"></a>' +
        "</figure>";
    }).join("");
    return '<h3 class="sec-title">原视频答案截图（点击看图放大）</h3>' +
      '<div class="shots">' + items + "</div>" +
      '<p class="frame-caption">' + esc(sec.caption || "") + "</p>";
  }

  function bodyHtml(sec) {
    return '<div class="meta">🕐 视频时间 ' + esc(sec.time || "—") + "</div>" +
      shotsHtml(sec) +
      '<h3 class="sec-title">参考答案要点</h3>' +
      '<div class="sec md">' + renderMd(sec.answer || "") + "</div>";
  }

  /* ---------- render: 思考题视图 ---------- */
  function render() {
    var html = "";
    MIL.forEach(function (lec) {
      html += '<section class="group" data-lecture="' + lec.dateDir + '">' +
        '<div class="group-head" role="button" tabindex="0" data-toggle="lecture">' +
        '<span class="chev">▶</span>' +
        '<span class="ginfo">' +
        "<h2>" + esc(lec.title) + "</h2>" +
        '<p class="gnote">' + esc(lec.note) + "</p>" +
        "</span>" +
        '<span class="gprog"><span class="gprog-text" data-lprog="' + lec.dateDir + '"></span>' +
        '<span class="bar"><i data-lbar="' + lec.dateDir + '" style="width:0%"></i></span></span>' +
        "</div>" +
        '<div class="group-body">' +
        '<div class="lec-tools"><button class="kb-btn" type="button" data-kb="' + lec.dateDir + '">📖 本讲知识点摘录 ▾</button></div>' +
        '<div class="kb-panel" data-kbpanel="' + lec.dateDir + '" hidden></div>';

      lec.questions.forEach(function (sec) {
        sec.dateDir = lec.dateDir;
        html += '<article class="card no-body" data-card="' + sec.id + '">' +
          '<div class="card-head" role="button" tabindex="0" data-toggle="card">' +
          '<span class="arrow">▶</span>' +
          '<span class="cno">' + esc(sec.no) + "</span>" +
          '<span class="ctitle">' + esc(sec.title) + "</span>" +
          (STARRED[sec.id] ? '<span class="star-badge" title="期末背诵纲要 ★必背 原题">★ 必背</span>' : "") +
          '<span class="ctime">' + esc(sec.timeShort || "") + "</span>" +
          checkBtnHtml(sec.id) +
          "</div>" +
          '<div class="card-body"></div>' +
          "</article>";
      });

      html += "</div></section>";
    });
    app.innerHTML = html;
    updateProgress();
  }

  /* ---------- render: 期末背诵纲要视图 ---------- */
  function tagsHtml(it) {
    var tags = [];
    if (it.tag) tags = tags.concat([].concat(it.tag));
    if (it.tags) tags = tags.concat(it.tags);
    var out = "";
    if (it.star) out += '<span class="obadge star">★ 必背</span>';
    tags.forEach(function (tg) {
      out += '<span class="obadge ' + (tg === "补" ? "bu" : (tg === "订" ? "ding" : "plain")) + '">' + esc(tg) + "</span>";
    });
    return out;
  }

  function outlineItemHtml(it, n) {
    var num = (it.isHead || it.nolabel) ? "" : (n + ". ");
    var q = it.q ? findQuestion(it.q) : null;
    var qbtn = it.q
      ? '<button class="ol-q-btn" type="button" data-goto-q="' + it.q + '">' + (q ? esc(q.no) : "题") + ' · 原视频截图 ▸</button>'
      : "";
    var body = it.body ? '<div class="sec md ol-body">' + renderMd(it.body) + "</div>" : "";
    var note = it.note ? '<p class="ol-note">' + esc(it.note) + "</p>" : "";
    var subs = "";
    (it.subs || []).forEach(function (sb) {
      subs += '<div class="ol-subitem">' +
        '<div class="ol-subt">' + tagsHtml(sb) + esc(sb.t || "") + "</div>" +
        (sb.body ? '<div class="sec md ol-body">' + renderMd(sb.body) + "</div>" : "") +
        (sb.src ? '<p class="ol-src">' + esc(sb.src) + "</p>" : "") +
        "</div>";
    });
    var src = it.src ? '<p class="ol-src">' + esc(it.src) + "</p>" : "";
    return '<div class="ol-item' + (it.star ? " is-star" : "") + (it.isHead ? " is-head" : "") + '">' +
      '<div class="ol-head">' +
      '<span class="ol-title">' + tagsHtml(it) + num + esc(it.t) + "</span>" +
      qbtn +
      "</div>" + body + note + subs + src + "</div>";
  }

  function renderOutline() {
    if (!O || !outlineRoot) return;
    var html = '<div class="ol-intro">' +
      "<h2>" + esc(O.meta.title) + "</h2>" +
      '<p class="ol-sub">' + esc(O.meta.subtitle) + "</p>" +
      '<p class="tip">' + esc(O.meta.usage) + "</p>" +
      '<div class="ol-tools"><button class="kb-btn" type="button" data-ol-all="open">展开全部</button> ' +
      '<button class="kb-btn" type="button" data-ol-all="close">收起全部</button></div>' +
      "</div>";

    O.sections.forEach(function (sec, si) {
      var lec = sec.lecture ? findLecture(sec.lecture) : null;
      var lecLabel = lec ? lec.title.replace(/^.*?（/, "").replace(/）$/, "") : "";
      var nStar = sec.items.filter(function (it) { return it.star; }).length;
      var noteParts = [];
      if (lecLabel) noteParts.push("对应课堂：" + lecLabel);
      noteParts.push(sec.items.length + " 条" + (nStar ? "，★必背 " + nStar + " 条" : ""));
      var tools = lec
        ? '<div class="lec-tools"><button class="kb-btn" type="button" data-goto-lecture="' + sec.lecture + '">📝 看本讲思考题原视频截图 ▸</button></div>'
        : "";
      var itemsHtml = "";
      var n = 0;
      sec.items.forEach(function (it) {
        if (!it.isHead && !it.nolabel) n += 1;
        itemsHtml += outlineItemHtml(it, n);
      });
      html += '<section class="group ol-sec open" data-olsec="s' + si + '">' +
        '<div class="group-head" role="button" tabindex="0" data-toggle="outline">' +
        '<span class="chev">▶</span>' +
        '<span class="ginfo"><h2>' + esc(sec.no ? sec.no + "、" + sec.title : sec.title) + "</h2>" +
        '<p class="gnote">' + esc(noteParts.join(" · ")) + "</p></span>" +
        "</div>" +
        '<div class="group-body">' + tools + itemsHtml + "</div>" +
        "</section>";
    });

    if (O.appendix && O.appendix.length) {
      html += '<h2 class="ol-appx-title">附录 · 数字与时间速记</h2>';
      O.appendix.forEach(function (a) {
        html += '<div class="group ol-appx-card">' +
          '<div class="ol-appx-head">' + esc(a.title) + "</div>" +
          '<div class="sec md ol-body ol-appx-body">' + renderMd(a.body) + "</div>" +
          "</div>";
      });
    }
    outlineRoot.innerHTML = html;
  }

  /* ---------- progress ---------- */
  function updateProgress() {
    var total = 0, done = 0;
    MIL.forEach(function (lec) {
      var lt = 0, ld = 0;
      lec.questions.forEach(function (q) {
        lt += 1;
        if (getCheckin(q.id)) ld += 1;
      });
      total += lt; done += ld;
      setProg('[data-lprog="' + lec.dateDir + '"]', '[data-lbar="' + lec.dateDir + '"]', ld, lt);
    });
    var ot = document.getElementById("overall-text");
    var ob = document.getElementById("overall-bar");
    if (ot) ot.textContent = done + " / " + total;
    if (ob) ob.style.width = (total ? (done / total) * 100 : 0) + "%";
  }
  function setProg(textSel, barSel, d, t) {
    var tEl = document.querySelector(textSel);
    var bEl = document.querySelector(barSel);
    if (tEl) tEl.innerHTML = "<b>" + d + "</b> / " + t + " 已打卡";
    if (bEl) bEl.style.width = (t ? (d / t) * 100 : 0) + "%";
  }

  /* ---------- view switching & navigation ---------- */
  function switchTab(name) {
    document.querySelectorAll(".tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === name);
    });
    app.hidden = name !== "questions";
    outlineRoot.hidden = name !== "outline";
  }

  function flash(el) {
    if (!el) return;
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
    setTimeout(function () { el.classList.remove("flash"); }, 1800);
  }

  function openCard(card) {
    if (!card) return;
    var grp = card.closest(".group");
    if (grp) grp.classList.add("open");
    if (!card.classList.contains("open")) {
      if (card.classList.contains("no-body")) {
        var sec = findQuestion(card.getAttribute("data-card"));
        if (!sec) return;
        card.querySelector(".card-body").innerHTML = bodyHtml(sec);
        card.classList.remove("no-body");
        typeset(card.querySelector(".card-body"));
      }
      card.classList.add("open");
    }
  }

  function gotoQuestion(id) {
    switchTab("questions");
    var card = app.querySelector('[data-card="' + id + '"]');
    if (!card) return;
    openCard(card);
    setTimeout(function () {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      flash(card);
    }, 60);
  }

  function gotoLecture(dir) {
    switchTab("questions");
    var grp = app.querySelector('[data-lecture="' + dir + '"]');
    if (!grp) return;
    grp.classList.add("open");
    setTimeout(function () {
      grp.scrollIntoView({ behavior: "smooth", block: "start" });
      flash(grp);
    }, 60);
  }

  /* ---------- events (思考题视图) ---------- */
  app.addEventListener("click", function (ev) {
    var checkBtn = ev.target.closest("[data-check]");
    if (checkBtn) {
      ev.stopPropagation();
      var cid = checkBtn.getAttribute("data-check");
      if (getCheckin(cid)) {
        setCheckin(cid, null);
      } else {
        setCheckin(cid, todayStr());
      }
      var done = getCheckin(cid);
      if (done) {
        checkBtn.classList.add("done");
        checkBtn.textContent = "✅ " + done;
        checkBtn.title = "点击取消打卡";
      } else {
        checkBtn.classList.remove("done");
        checkBtn.textContent = "打卡";
        checkBtn.title = "标记为已打卡";
      }
      updateProgress();
      return;
    }

    var kbBtn = ev.target.closest("[data-kb]");
    if (kbBtn) {
      ev.stopPropagation();
      var dir = kbBtn.getAttribute("data-kb");
      var panel = app.querySelector('[data-kbpanel="' + dir + '"]');
      if (!panel) return;
      if (panel.hidden) {
        if (!panel.dataset.rendered) {
          var lec = findLecture(dir);
          panel.innerHTML = '<div class="sec md">' + renderMd(lec ? lec.knowledge : "") + "</div>";
          panel.dataset.rendered = "1";
          typeset(panel);
        }
        panel.hidden = false;
        kbBtn.textContent = "📖 收起本讲知识点摘录 ▴";
      } else {
        panel.hidden = true;
        kbBtn.textContent = "📖 本讲知识点摘录 ▾";
      }
      return;
    }

    var head = ev.target.closest("[data-toggle]");
    if (!head) return;

    var kind = head.getAttribute("data-toggle");
    if (kind === "lecture") {
      head.parentElement.classList.toggle("open");
      return;
    }
    if (kind === "outline") {
      head.parentElement.classList.toggle("open");
      return;
    }

    var card = head.closest(".card");
    if (!card) return;
    if (card.classList.contains("open")) {
      card.classList.remove("open");
      return;
    }
    openCard(card);
  });

  // keyboard support for the div "buttons"
  app.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var head = ev.target.closest && ev.target.closest("[data-toggle]");
    if (!head) return;
    ev.preventDefault();
    head.click();
  });

  /* ---------- events (背诵纲要视图) ---------- */
  if (outlineRoot) {
    outlineRoot.addEventListener("click", function (ev) {
      var gq = ev.target.closest("[data-goto-q]");
      if (gq) {
        ev.stopPropagation();
        gotoQuestion(gq.getAttribute("data-goto-q"));
        return;
      }
      var gl = ev.target.closest("[data-goto-lecture]");
      if (gl) {
        ev.stopPropagation();
        gotoLecture(gl.getAttribute("data-goto-lecture"));
        return;
      }
      var oa = ev.target.closest("[data-ol-all]");
      if (oa) {
        var open = oa.getAttribute("data-ol-all") === "open";
        outlineRoot.querySelectorAll(".ol-sec").forEach(function (s) {
          s.classList.toggle("open", open);
        });
        return;
      }
      var head = ev.target.closest("[data-toggle='outline']");
      if (head) {
        head.parentElement.classList.toggle("open");
      }
    });
    outlineRoot.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      var head = ev.target.closest && ev.target.closest("[data-toggle='outline']");
      if (!head) return;
      ev.preventDefault();
      head.click();
    });
  }

  document.querySelectorAll(".tab").forEach(function (b) {
    b.addEventListener("click", function () {
      switchTab(b.getAttribute("data-tab"));
    });
  });

  /* ---------- helpers ---------- */
  function findLecture(dir) {
    for (var i = 0; i < MIL.length; i++) {
      if (MIL[i].dateDir === dir) return MIL[i];
    }
    return null;
  }

  function findQuestion(id) {
    for (var i = 0; i < MIL.length; i++) {
      var lec = MIL[i];
      for (var k = 0; k < lec.questions.length; k++) {
        if (lec.questions[k].id === id) return lec.questions[k];
      }
    }
    return null;
  }

  render();
  renderOutline();
})();
