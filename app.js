/* app.js — 军事理论题目（题目类型 + 老师课堂原话 + 回放原文答案 + 原视频截图 + 打卡） */
(function () {
  "use strict";

  var PREFIX = "mil.checkin.";
  var app = document.getElementById("app");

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

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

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
    return '<div class="shots">' + items + "</div>";
  }

  function answerHtml(sec) {
    if (!sec.answer || !sec.answer.length) return "";
    var ps = sec.answer.map(function (line) {
      return "<p>" + esc(line) + "</p>";
    }).join("");
    return '<div class="answer"><div class="alabel">答案</div>' + ps + "</div>";
  }

  function qmetaHtml(sec) {
    if (!sec.qtype && !sec.qtypeFull && (!sec.teacherQuotes || !sec.teacherQuotes.length) && !sec.teacherNote) {
      return "";
    }
    var h = '<div class="qmeta">';
    if (sec.qtypeFull || sec.qtype) {
      h += '<div class="qmrow"><span class="qmlabel">题目类型</span><span class="qmtext">' +
        esc(sec.qtypeFull || sec.qtype) + "</span></div>";
    }
    h += '<div class="tqblock"><div class="tqhead">老师怎么说</div>';
    if (sec.teacherQuotes && sec.teacherQuotes.length) {
      h += sec.teacherQuotes.map(function (q) {
        return '<div class="tq"><span class="tqtime">' + esc(q.t) + '</span><span class="tqtext">「' +
          esc(q.text) + "」</span>" +
          (q.ctx ? '<span class="tqctx">' + esc(q.ctx) + "</span>" : "") + "</div>";
      }).join("");
    }
    if (sec.teacherNote) {
      h += '<div class="tnote"><span class="tnote-tag">备注（非原话）</span>' + esc(sec.teacherNote) + "</div>";
    }
    return h + "</div></div>";
  }

  function bodyHtml(sec) {
    return qmetaHtml(sec) + answerHtml(sec) + shotsHtml(sec);
  }

  function render() {
    var html = "";
    MIL.forEach(function (lec) {
      html += '<section class="group" data-lecture="' + lec.dateDir + '">' +
        '<div class="group-head" role="button" tabindex="0" data-toggle="lecture">' +
        '<span class="chev">▶</span>' +
        '<span class="ginfo">' +
        "<h2>" + esc(lec.title) + "</h2>" +
        "</span>" +
        '<span class="gprog"><span class="gprog-text" data-lprog="' + lec.dateDir + '"></span>' +
        '<span class="bar"><i data-lbar="' + lec.dateDir + '" style="width:0%"></i></span></span>' +
        "</div>" +
        '<div class="group-body">';

      lec.questions.forEach(function (sec) {
        sec.dateDir = lec.dateDir;
        html += '<article class="card no-body" data-card="' + sec.id + '">' +
          '<div class="card-head" role="button" tabindex="0" data-toggle="card">' +
          '<span class="arrow">▶</span>' +
          '<span class="cno">' + esc(sec.no) + "</span>" +
          (sec.qtype ? '<span class="qtype qt-' + esc(sec.qtypeKind || "think") + '">' + esc(sec.qtype) + "</span>" : "") +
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
    var lc = document.getElementById("lec-count");
    if (lc) lc.textContent = String(MIL.length);
    updateProgress();
  }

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
      }
      card.classList.add("open");
    }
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

    var head = ev.target.closest("[data-toggle]");
    if (!head) return;
    if (head.getAttribute("data-toggle") === "lecture") {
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

  app.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var head = ev.target.closest && ev.target.closest("[data-toggle]");
    if (!head) return;
    ev.preventDefault();
    head.click();
  });

  render();
})();
