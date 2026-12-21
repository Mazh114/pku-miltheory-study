/* app.js — 军事理论 思考题与知识点（数据在 data.js 的 MIL）
 * 按讲（日期）分组渲染：每讲内只显示 106 道思考题的题目；
 * 点击卡片展开原视频答案截图 + 参考答案要点；「本讲知识点摘录」按钮展开该讲完整笔记。
 * 打卡状态用 localStorage（key: mil.checkin.<题目id>，值为打卡日期）。
 */
(function () {
  "use strict";

  var PREFIX = "mil.checkin.";
  var app = document.getElementById("app");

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

  /* ---------- render ---------- */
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
    document.getElementById("overall-text").textContent = done + " / " + total;
    document.getElementById("overall-bar").style.width = (total ? (done / total) * 100 : 0) + "%";
  }
  function setProg(textSel, barSel, d, t) {
    var tEl = document.querySelector(textSel);
    var bEl = document.querySelector(barSel);
    if (tEl) tEl.innerHTML = "<b>" + d + "</b> / " + t + " 已打卡";
    if (bEl) bEl.style.width = (t ? (d / t) * 100 : 0) + "%";
  }

  /* ---------- events ---------- */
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

    // card toggle (lazy-render body on first expand)
    var card = head.closest(".card");
    if (!card) return;
    if (card.classList.contains("open")) {
      card.classList.remove("open");
      return;
    }
    if (card.classList.contains("no-body")) {
      var sec = findQuestion(card.getAttribute("data-card"));
      if (!sec) return;
      card.querySelector(".card-body").innerHTML = bodyHtml(sec);
      card.classList.remove("no-body");
      typeset(card.querySelector(".card-body"));
    }
    card.classList.add("open");
  });

  // keyboard support for the div "buttons"
  app.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var head = ev.target.closest && ev.target.closest("[data-toggle]");
    if (!head) return;
    ev.preventDefault();
    head.click();
  });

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
})();
