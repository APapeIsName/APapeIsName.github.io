/* 계획서 데이터(_data/quests.csv)와 제출한 리포트로 진도, 일정, 출석부, 배지를 계산해 화면에 그려요. */
(function () {
  "use strict";

  /* ── 테마 전환 ─────────────────────────────────── */
  var root = document.documentElement;
  var toggle = document.getElementById("theme-toggle");
  function effectiveTheme() {
    var t = root.getAttribute("data-theme");
    if (t) return t;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function syncToggle() {
    if (!toggle) return;
    var dark = effectiveTheme() === "dark";
    toggle.querySelector(".theme-label").textContent = dark ? "라이트 모드" : "다크 모드";
    toggle.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
  }
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = effectiveTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
      syncToggle();
      drawBadges();
    });
    syncToggle();
  }

  /* ── 픽셀 배지 ─────────────────────────────────── */
  // 시즌마다 8x8 글리프. 1이 칠할 칸이에요.
  var GLYPHS = {
    S0: ["11111...", "1111111.", "11111...", "1.......", "1.......", "1.......", "1.......", "11......"],
    S1: [".11.....", "...1....", "...1....", "...11...", "..1.1...", "..1..1..", ".1...1..", "1.....11"],
    S2: [".1.11.1.", "11111111", ".1....1.", "11.11.11", "11.11.11", ".1....1.", "11111111", ".1.11.1."],
    S3: ["...11...", ".1.11.1.", "..1111..", "111..111", "111..111", "..1111..", ".1.11.1.", "...11..."],
    S4: ["11111111", "11......", ".11.....", "..11....", "..11....", ".11.....", "11......", "11111111"],
    S5: ["11....11", "11....11", "..1..1..", "...11...", "...11...", "..1..1..", "11....11", "11....11"],
    S6: [".111111.", "1......1", "..1111..", ".1....1.", "...11...", "..1..1..", "...11...", "...11..."],
    S7: [".111111.", "1......1", ".111111.", "1......1", "1......1", ".111111.", "1......1", ".111111."],
    S8: ["..1..1..", ".1....1.", ".1....1.", "1......1", ".1....1.", ".1....1.", "..1..1..", "........"],
    S9: ["...11...", "...11...", "..1..1..", "..1..1..", ".1....1.", "11....11", "11111111", "........"]
  };
  var COLORS = { S0: "#4fb3d9", S1: "#8a63d2", S2: "#3f8fe0", S3: "#25ad9e", S4: "#48b058", S5: "#e2a52c", S6: "#f0843a", S7: "#e0483e", S8: "#d457a8", S9: "#4a5bd6" };
  // 14x14 팔각형 바탕
  var BASE = [
    "....111111....", "...11111111...", "..1111111111..", ".111111111111.",
    "11111111111111", "11111111111111", "11111111111111", "11111111111111",
    "11111111111111", "11111111111111", ".111111111111.", "..1111111111..",
    "...11111111...", "....111111...."
  ];
  function cssVar(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function badgeSVG(code, unlocked) {
    var line = cssVar("--line") || "#33415c";
    var fill = unlocked ? (COLORS[code] || "#7d93ad") : (cssVar("--lock-fill") || "#c9d2dd");
    var glyphColor = unlocked ? "#ffffff" : (cssVar("--lock-glyph") || "#a3afbf");
    var rects = [];
    var y, x;
    for (y = 0; y < 14; y++) for (x = 0; x < 14; x++) {
      if (BASE[y][x] !== "1") continue;
      var edge = y === 0 || y === 13 || x === 0 || x === 13 || BASE[y - 1][x] !== "1" || BASE[y + 1][x] !== "1" || BASE[y][x - 1] !== "1" || BASE[y][x + 1] !== "1";
      rects.push('<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + (edge ? line : fill) + '"/>');
    }
    // 밝은 하이라이트 한 줄
    if (unlocked) for (x = 4; x < 8; x++) rects.push('<rect x="' + x + '" y="2" width="1" height="1" fill="#ffffff" fill-opacity="0.45"/>');
    var g = GLYPHS[code] || GLYPHS.S0;
    for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) {
      if (g[y][x] === "1") rects.push('<rect x="' + (x + 3) + '" y="' + (y + 3) + '" width="1" height="1" fill="' + glyphColor + '"/>');
    }
    return '<svg viewBox="0 0 14 14" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">' + rects.join("") + "</svg>";
  }

  var C = window.COURSE;
  var unlockedBySeason = {};

  function drawBadges() {
    document.querySelectorAll("[data-badge]").forEach(function (el) {
      var code = el.getAttribute("data-badge");
      var unlocked = el.hasAttribute("data-unlocked") ? true : el.hasAttribute("data-locked") ? false : (code in unlockedBySeason ? unlockedBySeason[code] : true);
      el.innerHTML = badgeSVG(code, unlocked);
    });
  }

  if (!C) { drawBadges(); return; }
  C.drawBadges = drawBadges;
  var cfg = C.config;
  var DAY = 86400000;

  function bool(v) { return v === true || String(v).trim().toUpperCase() === "TRUE"; }
  function pad(n) { n = String(parseInt(n, 10)); return n.length < 2 ? "0" + n : n; }
  function ymd(v) {
    var m = String(v || "").match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    return m ? m[1] + "-" + pad(m[2]) + "-" + pad(m[3]) : "";
  }
  function toDate(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function key(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + Math.round(n)); return x; }
  function fmtFull(d) { return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일"; }
  function fmtMonth(d) { return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월"; }
  /** 엮을 거리 "분야: 주제 | 분야: 주제"를 칩 목록으로 바꿔요. */
  /** 엮을 거리 칩. srcId(과제 id)를 주면 칩마다 그 주제가 방으로 들어 있는 히든 던전으로 이어져요. */
  function branchesHtml(text, srcId) {
    var items = String(text || "").split(" | ").filter(Boolean);
    if (!items.length) return "";
    var cls = { "서버": "is-server", "프론트": "is-front", "AI": "is-ai" };
    return '<ul class="branches"' + (srcId ? ' data-src="' + esc(srcId) + '"' : "") + ">" + items.map(function (it) {
      var k = it.indexOf(": ");
      var f = k > 0 ? it.slice(0, k) : "", t = k > 0 ? it.slice(k + 2) : it;
      return '<li data-topic="' + esc(t) + '" class="branch ' + (cls[f] || "") + '">' + (f ? "<b>" + esc(f) + "</b> " : "") + esc(t) + "</li>";
    }).join("") + "</ul>";
  }
  C.branchesHtml = branchesHtml;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function sumHours(list) { return list.reduce(function (a, q) { return a + q.hours; }, 0); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function splitIds(v) { return String(v || "").split(/\s+/).filter(Boolean); }
  function codeOf(seasonId) { return String(seasonId || "").split(" ")[0]; }

  /* ── 데이터 정리 ───────────────────────────────── */
  function reportComplete(r) { return r.complete && !(r.missing || []).filter(Boolean).length; }
  var reportsByQuest = {};
  (C.reports || []).forEach(function (r) {
    (reportsByQuest[r.quest] = reportsByQuest[r.quest] || []).push(r);
  });

  var quests = (C.quests || []).map(function (q) {
    var rs = reportsByQuest[q.id] || [];
    // 리포트는 "과제 클리어"를 찍고 필수 칸까지 채워야 완성으로 쳐요.
    var doneByReport = rs.filter(reportComplete).map(function (r) { return r.date; }).sort()[0];
    return {
      id: q.id, season: q.season, type: q.type, quest: q.quest, practice: q.practice, branches: q.branches || "",
      hours: parseFloat(q.hours) || 0,
      done: bool(q.done) || !!doneByReport,
      recalled: bool(q.recalled) || rs.some(function (r) { return r.recalled && r.recallFilled !== false; }),
      doneDate: ymd(q.date) || doneByReport || "",
      requires: splitIds(q.requires),
      main: q.type !== "사이드"
    };
  });

  /* 히든 던전: 분야(서버, 프론트, AI)마다 CS 과제를 깨면 열리는 숨은 과제예요. 주차에는 넣지 않아요. */
  var dungeons = (C.dungeons || []).map(function (d) {
    var rs = reportsByQuest[d.id] || [];
    var doneByReport = rs.filter(reportComplete).map(function (r) { return r.date; }).sort()[0];
    return {
      id: d.id, field: d.field, type: d.type, quest: d.name, name: d.name, season: "히든 " + d.field,
      practice: d.practice, resource: d.resource, branches: "", hours: parseFloat(d.hours) || 0,
      rooms: String(d.rooms || "").split("|").map(function (x) {
        x = x.trim(); var i = x.indexOf(":");
        return i > 0 ? { src: x.slice(0, i), topic: x.slice(i + 1) } : null;
      }).filter(Boolean),
      requires: splitIds(d.requires), done: !!doneByReport, doneDate: doneByReport || "",
      recalled: false, hidden: true, optional: true, main: false
    };
  });
  // 선행 과제를 모두 끝내면 열려요. 끝낸 과제는 늘 열린 걸로 쳐요.
  var nodeById = {};
  quests.concat(dungeons).forEach(function (n) { nodeById[n.id] = n; });
  quests.concat(dungeons).forEach(function (n) {
    n.missing = n.requires.filter(function (id) { return !(nodeById[id] && nodeById[id].done); });
    n.open = n.done || !n.missing.length;
  });
  // 엮을 거리 칩 하나 = 어느 히든 던전의 방 하나. "과제id|주제" → 던전
  var roomIndex = {};
  dungeons.forEach(function (d) { d.rooms.forEach(function (r) { roomIndex[r.src + "|" + r.topic] = d; }); });
  C.dungeonOfRoom = function (src, topic) { return roomIndex[src + "|" + topic] || null; };

  var seasons = (C.seasons || []).map(function (meta) {
    var qs = quests.filter(function (q) { return q.season === meta.id; });
    var mains = qs.filter(function (q) { return q.main; });
    var mainsDone = mains.filter(function (q) { return q.done; });
    return {
      meta: meta, quests: qs,
      mainCount: mains.length, mainDone: mainsDone.length,
      mainHours: sumHours(mains), mainDoneHours: sumHours(mainsDone),
      boss: qs.filter(function (q) { return q.type === "보스"; })[0] || null
    };
  });
  seasons.forEach(function (s) {
    s.ratio = s.mainCount ? s.mainDone / s.mainCount : 0;
    s.cleared = s.mainCount > 0 && s.mainDone === s.mainCount;
    s.bossBeaten = !!(s.boss && s.boss.done);
  });

  var currentIndex = seasons.findIndex(function (s) { return !s.cleared; });
  var allDone = currentIndex === -1;
  var current = allDone ? null : seasons[currentIndex];

  // 배지는 보스를 깨면 켜져요. S0는 보스가 없으니 시즌을 끝내면 켜져요.
  seasons.forEach(function (s, i) {
    unlockedBySeason[s.meta.code] = s.boss ? s.bossBeaten : (s.cleared || i <= currentIndex || allDone);
  });

  var today = new Date(); today.setHours(0, 0, 0, 0);
  var start = cfg.start ? toDate(cfg.start) : null;
  var weekly = cfg.weeklyHours || 7;

  /* 주차 배정: 시트의 '주차' 열과 같은 계산이에요.
     메인·보스·복습 과제를 주당 공부 시간으로 채워 나가고, 시즌은 항상 새 주차에서 시작해요. 사이드는 '선택'.
     밀리면 뒤로 밀어요: 리포트를 안 낸 과제는 이번 주차부터 다시 채워요. 끝낸 과제는 끝낸 주차에 남아요.
     원래 계획(planStart, planEnd)도 따로 계산해 둬서, 얼마나 밀렸는지 보여 줘요. */
  var EPS = 1e-6;
  var currentWeekRaw = start ? Math.floor((today - start) / DAY / 7) + 1 : 1;
  function layout(rolling) {
    var cum = rolling ? Math.max(0, currentWeekRaw - 1) * weekly : 0, prevSeason = null;
    quests.forEach(function (q) {
      if (prevSeason !== null && q.season !== prevSeason) cum = Math.ceil(cum / weekly - EPS) * weekly;
      prevSeason = q.season;
      if (!q.main) { q.optional = true; return; }
      if (rolling && q.done) {
        // 끝낸 과제는 끝낸 날의 주차에 남아요
        var w = start && q.doneDate ? Math.max(1, Math.floor((toDate(q.doneDate) - start) / DAY / 7) + 1) : 1;
        q.weekStart = q.weekEnd = w;
        return;
      }
      var from = cum, to = cum + q.hours;
      cum = to;
      var ws = Math.floor(from / weekly + EPS) + 1, we = Math.max(ws, Math.ceil(to / weekly - EPS));
      if (rolling) { q.weekStart = ws; q.weekEnd = we; } else { q.planStart = ws; q.planEnd = we; }
    });
    return cum;
  }
  var planWeeks = Math.max(1, Math.ceil(layout(false) / weekly - EPS));
  var cum = layout(true);
  var lastDoneWeek = quests.reduce(function (a, q) { return !q.optional && q.done ? Math.max(a, q.weekEnd) : a; }, 1);
  var totalWeeks = Math.max(1, lastDoneWeek, Math.ceil(cum / weekly - EPS));
  var slipWeeks = Math.max(0, totalWeeks - planWeeks);
  function weekLabel(q) { return q.optional ? "선택" : q.weekStart === q.weekEnd ? q.weekStart + "주차" : q.weekStart + "~" + q.weekEnd + "주차"; }
  function weekStartDate(w) { return addDays(start, (w - 1) * 7); }
  function fmtShort(d) { return (d.getMonth() + 1) + "월 " + d.getDate() + "일"; }
  function weekDates(w) { return start ? fmtShort(weekStartDate(w)) + " ~ " + fmtShort(addDays(weekStartDate(w), 6)) : ""; }

  var totalMain = 0;
  seasons.forEach(function (s) {
    totalMain += s.mainHours;
    var mains = s.quests.filter(function (q) { return !q.optional; });
    s.weekFrom = Math.min.apply(null, mains.map(function (q) { return q.weekStart; }));
    s.weekTo = Math.max.apply(null, mains.map(function (q) { return q.weekEnd; }));
    if (start && mains.length) {
      s.planStart = weekStartDate(s.weekFrom);
      s.planEnd = addDays(weekStartDate(s.weekTo), 6);
    }
  });
  var currentWeek = currentWeekRaw;
  var viewWeek = Math.max(1, Math.min(currentWeek, totalWeeks));
  var courseEnd = start ? addDays(weekStartDate(totalWeeks), 6) : null;
  var overdue = quests.filter(function (q) { return !q.optional && !q.done && q.weekEnd < currentWeek; });
  var ahead = quests.filter(function (q) { return !q.optional && q.done && q.weekStart > currentWeek; });
  // 글쓰기 화면(write.js)도 같은 주차 계산을 써요.
  C.computed = { quests: quests, dungeons: dungeons, nodeById: nodeById, currentWeek: currentWeek, totalWeeks: totalWeeks, planWeeks: planWeeks, slipWeeks: slipWeeks, overdue: overdue, weekLabel: weekLabel, weekDates: weekDates };
  var doneMain = seasons.reduce(function (a, s) { return a + s.mainDoneHours; }, 0);
  var mainCount = seasons.reduce(function (a, s) { return a + s.mainCount; }, 0);
  var mainDoneCount = seasons.reduce(function (a, s) { return a + s.mainDone; }, 0);
  var overallPct = mainCount ? Math.round(mainDoneCount / mainCount * 100) : 0;

  var xp = Math.round(sumHours(quests.concat(dungeons).filter(function (q) { return q.done; })) * cfg.xpPerHour +
    quests.filter(function (q) { return q.recalled; }).length * cfg.xpPerRecall);
  var level = Math.floor(xp / cfg.xpPerLevel) + 1;
  var xpInLevel = xp % cfg.xpPerLevel;

  var activity = {};
  (C.reports || []).forEach(function (r) { if (r.date) activity[r.date] = (activity[r.date] || 0) + 1; });
  quests.forEach(function (q) { if (q.doneDate) activity[q.doneDate] = (activity[q.doneDate] || 0) + 1; });
  (C.notes || []).forEach(function (n) { if (n.date) activity[n.date] = (activity[n.date] || 0) + 1; });
  (C.checkins || []).forEach(function (c) { var d = String(c.date || c.start || "").slice(0, 10); if (d) activity[d] = (activity[d] || 0) + 1; });

  function mondayOf(d) { var x = new Date(d.getTime()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
  function weekHasActivity(monday) {
    for (var i = 0; i < 7; i++) if (activity[key(addDays(monday, i))]) return true;
    return false;
  }
  var streak = 0;
  var wk = mondayOf(today);
  if (!weekHasActivity(wk)) wk = addDays(wk, -7);
  while (weekHasActivity(wk)) { streak++; wk = addDays(wk, -7); }

  /* 발자국: 출석부에 적은 공부 시간과 이번 주 기록. 마감이나 밀림 대신 지나온 길을 보여 줘요. */
  function hmMin(v) { var p = String(v).split(":"); return Number(p[0]) * 60 + Number(p[1]); }
  function dayMinutes(c) {
    if (c.sessions && c.sessions.length) return c.sessions.reduce(function (a, x) { var d = hmMin(x.to) - hmMin(x.from); return a + (d > 0 ? d : d + 1440); }, 0);
    if (c.minutes != null) return Number(c.minutes) || 0;
    if (c.start && c.end) { var m = Math.round((new Date(c.end) - new Date(c.start)) / 60000); return m > 0 && m <= 720 ? m : 0; }
    return 0;
  }
  function durText(m) { return m < 60 ? m + "분" : Math.floor(m / 60) + "시간" + (m % 60 ? " " + (m % 60) + "분" : ""); }
  var checkinDays = {};
  (C.checkins || []).forEach(function (c) { var d = String(c.date || c.start || "").slice(0, 10); if (d) checkinDays[d] = (checkinDays[d] || 0) + dayMinutes(c); });
  var studyMinutes = Object.keys(checkinDays).reduce(function (a, d) { return a + checkinDays[d]; }, 0);
  var monday = key(mondayOf(today));
  function inThisWeek(d) { return d && d >= monday && d <= key(today); }
  var week = {
    days: Object.keys(checkinDays).filter(inThisWeek).length,
    minutes: Object.keys(checkinDays).filter(inThisWeek).reduce(function (a, d) { return a + checkinDays[d]; }, 0),
    notes: (C.notes || []).filter(function (n) { return inThisWeek(n.date); }).length,
    reports: (C.reports || []).filter(function (r) { return inThisWeek(r.date); }).length
  };
  var nextQuests = quests.filter(function (q) { return !q.optional && !q.done; });
  var lastCleared = quests.filter(function (q) { return !q.optional && q.done; }).sort(function (a, b) { return a.doneDate < b.doneDate ? -1 : 1; }).pop();

  function $(id) { return document.getElementById(id); }

  /* ── 대시보드 ──────────────────────────────────── */
  var statusEl = $("status-line");
  if (statusEl) {
    var text;
    if (start && today < start) {
      text = "개강까지 " + Math.round((start - today) / DAY) + "일 남았어요. 첫 시즌은 " + seasons[0].meta.code + " " + seasons[0].meta.title + "이에요.";
    } else if (allDone) {
      text = "아홉 시즌을 모두 마쳤어요. 1년 동안 수고했어요!";
    } else {
      text = "지금 여기는 " + current.meta.code + " " + current.meta.title + (nextQuests[0] ? "의 “" + nextQuests[0].quest + "”" : "") + "예요. " +
        "지금까지 과제 " + mainDoneCount + "개를 깼어요(전체의 " + overallPct + "%).";
    }
    statusEl.textContent = text;
  }

  var noteEl = $("schedule-note");
  if (noteEl && start) {
    var note;
    if (today < start) note = (start.getMonth() + 1) + "월 " + start.getDate() + "일에 개강해요. 첫 과제부터 천천히 가봐요.";
    else if (allDone) note = "모든 배지를 모았어요.";
    else {
      var bits = [];
      if (week.days) bits.push("출석 " + week.days + "일");
      if (week.minutes) bits.push("공부 " + durText(week.minutes));
      if (week.notes) bits.push("노트 " + week.notes + "편");
      if (week.reports) bits.push("리포트 " + week.reports + "편");
      note = bits.length ? "이번 주 발자국: " + bits.join(", ") + "." : "이번 주 발자국은 아직 없어요. 마음 내킬 때 지금 과제부터 이어가면 돼요.";
    }
    noteEl.textContent = note;
  }

  var trackEl = $("track");
  if (trackEl) {
    trackEl.innerHTML = seasons.map(function (s, i) {
      var state = s.cleared ? "is-done" : (i === currentIndex ? "is-current" : "is-upcoming");
      var lockedAttr = state === "is-upcoming" ? " data-locked" : " data-unlocked";
      return '<li class="stop ' + state + '">' +
        (s.bossBeaten ? '<span class="clear-mark">격파!</span>' : "") +
        '<a href="' + esc(cfg.syllabusUrl) + "#" + esc(s.meta.slug) + '">' +
        '<span class="badge" data-badge="' + esc(s.meta.code) + '"' + lockedAttr + ' aria-hidden="true"></span>' +
        '<span class="stop-code">' + esc(s.meta.code) + "</span>" +
        '<span class="stop-name">' + esc(s.meta.title) + "</span>" +
        '<span class="stop-count">' + s.mainDone + "/" + s.mainCount + "</span>" +
        '<span class="sr">' + (state === "is-done" ? "완료" : state === "is-current" ? "수강 중" : "예정") + "</span>" +
        "</a></li>";
    }).join("");
  }

  /* 다음 과제: 마감 없이 순서대로. 맨 위는 방금 깬 과제, 그다음이 '지금 여기' */
  var nextEl = $("next-quests");
  if (nextEl) {
    var titleEl = $("todo-title"), datesEl = $("week-dates");
    if (titleEl) titleEl.textContent = "다음 과제";
    if (datesEl) datesEl.textContent = "순서대로 이어가요. 마감은 없어요.";
    function item(q, extraTag) {
      var tags = (extraTag ? '<span class="tag tag-now">' + extraTag + "</span> " : "") +
        (q.type !== "메인" ? '<span class="tag tag-' + esc(q.type) + '">' + esc(q.type) + "</span> " : "");
      return '<li class="' + (q.done ? "is-done" : "") + '"><span class="todo-title">' + tags + esc(q.quest) + "</span>" +
        '<span class="todo-meta">' + esc(q.season) + ", 약 " + q.hours + "시간" + (q.done ? ", " + esc(q.doneDate) + "에 깸" : "") + "</span>" +
        (q.practice && !q.done ? '<span class="todo-practice">실습 거리: ' + esc(q.practice) + "</span>" : "") +
        (!q.done ? branchesHtml(q.branches, q.id) : "") +
        (!q.done ? '<a class="owner-only todo-write" hidden href="' + esc(cfg.writeUrl) + "?quest=" + encodeURIComponent(q.id) + '">리포트 쓰기</a>' : "") + "</li>";
    }
    var html = (lastCleared ? item(lastCleared) : "") +
      nextQuests.slice(0, 3).map(function (q, i) { return item(q, i === 0 ? "지금 여기" : ""); }).join("");
    nextEl.innerHTML = html || '<li class="empty">남은 과제가 없어요.</li>';
    var first = nextEl.querySelector("li:not(.is-done)");
    if (first) first.classList.add("is-cursor");
  }

  var cardEl = $("student-card");
  if (cardEl) {
    var photoCode = current ? current.meta.code : seasons[seasons.length - 1].meta.code;
    var last = seasons[seasons.length - 1];
    var badges = seasons.filter(function (s) { return s.meta.code !== "S0"; }).map(function (s) {
      return '<span class="badge" data-badge="' + esc(s.meta.code) + '"' + (s.bossBeaten ? "" : " data-locked") + ' title="' + esc(s.meta.code + " " + s.meta.title + (s.bossBeaten ? " 배지" : " 배지 (보스를 깨면 켜져요)")) + '"></span>';
    }).join("");
    var stats = [
      ["연속 출석", streak + "주"],
      ["인출", quests.filter(function (q) { return q.recalled; }).length + "회"],
      ["제출 리포트", (C.reports || []).length + "편"],
      ["공부한 시간", durText(studyMinutes)]
    ];
    cardEl.innerHTML =
      '<div class="card-top">' +
        '<div class="card-photo" data-badge="' + esc(photoCode) + '" data-unlocked aria-hidden="true"></div>' +
        '<dl class="card-id"><dt>이름</dt><dd>' + esc(cfg.student) + "</dd><dt>소속</dt><dd>" + (current ? esc(current.meta.code + " " + current.meta.title) : "졸업") + "</dd><dt>레벨</dt><dd>Lv. " + level + "</dd></dl>" +
      "</div>" +
      '<div class="bar-row"><span class="bar-label">진도</span><span class="bar bar-hp"><span style="width:' + overallPct + '%"></span></span><span class="bar-num">' + mainDoneCount + "/" + mainCount + "</span></div>" +
      '<div class="bar-row"><span class="bar-label">XP</span><span class="bar bar-xp"><span style="width:' + Math.round(xpInLevel / cfg.xpPerLevel * 100) + '%"></span></span><span class="bar-num">' + xpInLevel + "/" + cfg.xpPerLevel + "</span></div>" +
      '<div class="badge-case" aria-label="배지 케이스, ' + seasons.filter(function (s) { return s.bossBeaten; }).length + '개 획득">' + badges + "</div>" +
      '<dl class="card-stats">' + stats.map(function (r) { return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl>";
  }

  /* ── 홈의 과정 카드 ─────────────────────────────── */
  // 홈과 프로젝트 목록의 CS 과정 카드(data-course-card)를 같은 내용으로 채워요.
  var courseCards = document.querySelectorAll("[data-course-card]");
  C.courseSummary = { pct: overallPct, level: level, done: mainDoneCount, total: mainCount };
  document.querySelectorAll("[data-course-pct] > span").forEach(function (el) { el.style.width = overallPct + "%"; });
  if (courseCards.length) {
    var line;
    if (start && today < start) line = "개강까지 " + Math.round((start - today) / DAY) + "일 남았어요.";
    else if (allDone) line = "아홉 시즌을 모두 마쳤어요.";
    else line = current.meta.code + " " + current.meta.title + " 수강 중";
    var todo = "과제 " + mainDoneCount + "개 깼어요" + (studyMinutes ? ", 공부 " + durText(studyMinutes) : "");
    var nextQ = nextQuests[0];
    C.courseSummary.line = line;
    var html =
      '<div class="home-course-top"><span class="season-badge" data-badge="' + esc(current ? current.meta.code : "S9") + '" data-unlocked aria-hidden="true"></span>' +
      '<div><p class="home-course-line">' + esc(line) + '</p><p class="home-course-todo">' + esc(todo) + "</p></div></div>" +
      '<div class="bar-row"><span class="bar-label">진도</span><span class="bar bar-hp"><span style="width:' + overallPct + '%"></span></span><span class="bar-num">' + overallPct + "%</span></div>" +
      '<div class="bar-row"><span class="bar-label">Lv.' + level + '</span><span class="bar bar-xp"><span style="width:' + Math.round(xpInLevel / cfg.xpPerLevel * 100) + '%"></span></span><span class="bar-num">' + xpInLevel + "/" + cfg.xpPerLevel + "</span></div>" +
      (nextQ ? '<p class="home-course-next"><span>지금 여기</span> ' + esc(nextQ.quest) + "</p>" : "");
    courseCards.forEach(function (el) { el.innerHTML = html; });
    drawBadges();
  }

  var heatEl = $("heatmap");
  if (heatEl) {
    var weeks = 26;
    var first = addDays(mondayOf(today), -7 * (weeks - 1));
    var cells = [];
    for (var w = 0; w < weeks; w++) {
      for (var d = 0; d < 7; d++) {
        var day = addDays(first, w * 7 + d);
        var k = key(day), n = activity[k] || 0;
        var lv = n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3;
        cells.push('<span class="cell l' + lv + (day > today ? " future" : "") + (k === key(today) ? " today" : "") + '" title="' + k + (n ? ", 기록 " + n + "개" : "") + '"></span>');
      }
    }
    heatEl.innerHTML = '<div class="cells">' + cells.join("") + '</div><div class="heat-axis"><span>26주 전</span><span>이번 주</span></div>';
  }

  /* ── 히든 던전 목록 ──────────────────────────────── */
  function nodeName(id) {
    var n = nodeById[id];
    if (!n) return id;
    if (n.hidden && !n.open) return "??? (" + n.field + " 히든 던전)";
    return (n.hidden ? "" : "[" + codeOf(n.season) + "] ") + n.quest;
  }
  C.nodeName = nodeName;
  /** 엮을 거리 칩을 그 주제가 들어 있는 히든 던전으로 이어요. 안 열린 던전은 ???로 보여요. */
  function linkBranches(root) {
    (root || document).querySelectorAll("li.branch[data-topic]:not([data-linked])").forEach(function (li) {
      li.setAttribute("data-linked", "");
      var holder = li.closest("[data-src]") || li.closest("[data-quest]");
      var src = holder && (holder.getAttribute("data-src") || holder.getAttribute("data-quest"));
      var d = src && roomIndex[src + "|" + li.getAttribute("data-topic")];
      if (!d) return;
      var short = String(d.name).split(":")[0];
      var a = document.createElement("a");
      a.className = "branch-link" + (d.open ? " is-open" : " is-locked") + (d.done ? " is-done" : "");
      a.href = (cfg.treeUrl || "/tree/") + "#" + encodeURIComponent(d.id);
      a.title = d.open ? short + "의 방이에요" + (d.done ? " (깬 던전)" : "") : d.field + " 히든 던전의 방이에요. 열리려면: " + hintFor(d).replace(/<[^>]+>/g, "");
      while (li.firstChild) a.appendChild(li.firstChild);
      var tag = document.createElement("span");
      tag.className = "branch-dun";
      tag.textContent = d.open ? short + (d.done ? " ✓" : "") : "??? 던전";
      a.appendChild(tag);
      li.appendChild(a);
    });
  }
  C.linkBranches = linkBranches;

  /** 잠긴 던전의 여는 조건. 히든 보스는 던전 이름을 늘어놓지 않고 개수로 말해요. */
  function hintFor(d) {
    var dun = d.requires.filter(function (id) { return nodeById[id] && nodeById[id].hidden; });
    var rest = d.missing.filter(function (id) { return !(nodeById[id] && nodeById[id].hidden); });
    var parts = rest.map(function (id) { return esc(nodeName(id)); });
    if (dun.length) {
      var cleared = dun.filter(function (id) { return nodeById[id].done; }).length;
      parts.unshift(esc(d.field) + " 히든 던전 " + dun.length + "개 모두 깨기 (지금 " + cleared + "개)");
    }
    return parts.join(", ");
  }
  C.hiddenHint = hintFor;
  function drawHidden() {
    var box = document.querySelector("[data-hidden-dungeons]");
    if (!box) return;
    var linkOf = function (d) {
      var rs = reportsByQuest[d.id] || [];
      return rs.map(function (r, i) { return '<a href="' + esc(r.url) + '">제출 ' + (i + 1) + "</a>"; }).join(" ");
    };
    var html = [];
    ["서버", "프론트", "AI"].forEach(function (field) {
      var list = dungeons.filter(function (d) { return d.field === field; });
      if (!list.length) return;
      var opened = list.filter(function (d) { return d.open; }).length;
      html.push('<section class="hidden-field window field-' + (field === "서버" ? "server" : field === "프론트" ? "front" : "ai") + '">');
      html.push('<h3>' + esc(field) + ' <span class="hidden-count">' + opened + "/" + list.length + " 열림</span></h3><ul class=\"dungeon-list\">");
      list.forEach(function (d) {
        var cls = "dungeon" + (d.type === "히든 보스" ? " is-boss" : "") + (d.done ? " is-done" : d.open ? " is-open" : " is-locked");
        html.push('<li class="' + cls + '" data-dungeon="' + esc(d.id) + '">');
        if (!d.open) {
          html.push('<p class="dungeon-name">' + (d.type === "히든 보스" ? "??? 히든 보스" : "??? 히든 던전") + "</p>");
          html.push('<p class="dungeon-hint">열리려면: ' + hintFor(d) + "</p>");
        } else {
          html.push('<p class="dungeon-name"><span class="tag tag-' + esc(d.type.replace(" ", "-")) + '">' + esc(d.type) + "</span> " + esc(d.name) + (d.done ? " ✓" : "") + "</p>");
          html.push('<p class="dungeon-practice">' + esc(d.practice) + ' <span class="dungeon-meta">약 ' + d.hours + "시간, " + esc(d.resource) + "</span></p>");
          if (d.rooms.length) {
            html.push('<details class="dungeon-rooms"><summary>방 ' + d.rooms.length + "개</summary><ul>" + d.rooms.map(function (r) {
              return "<li>" + esc(r.topic) + ' <span class="room-src">' + esc(nodeName(r.src)) + "</span></li>";
            }).join("") + "</ul></details>");
          }
          html.push('<p class="dungeon-act">' + (linkOf(d) || '<a href="' + esc(cfg.writeUrl) + "?quest=" + esc(d.id) + '">리포트 쓰기</a>') + "</p>");
        }
        html.push("</li>");
      });
      html.push("</ul></section>");
    });
    box.innerHTML = html.join("");
  }

  /* ── 계획서 ────────────────────────────────────── */
  var byId = {};
  quests.forEach(function (q) { byId[q.id] = q; });
  document.querySelectorAll("tr[data-quest]").forEach(function (tr) {
    var q = byId[tr.getAttribute("data-quest")];
    if (q && q.done) {
      tr.classList.add("is-done");
      var c = tr.querySelector(".check");
      if (c) c.setAttribute("aria-label", "완료");
    } else if (q && !q.open) {
      tr.classList.add("is-locked");
    }
    // 선행 과제 칩: 끝낸 건 채워서 보여 줘요.
    tr.querySelectorAll(".req[data-req]").forEach(function (el) {
      var r = nodeById[el.getAttribute("data-req")];
      if (r && r.done) el.classList.add("is-met");
    });
  });
  drawHidden();
  linkBranches(document);
  function sel(attr, id) { return document.querySelectorAll("[" + attr + '="' + id.replace(/"/g, '\\"') + '"]'); }
  seasons.forEach(function (s, i) {
    var sec = document.querySelector('.season[data-season="' + s.meta.id.replace(/"/g, '\\"') + '"]');
    if (sec) {
      if (i === currentIndex) sec.classList.add("is-current");
      var b = sec.querySelector(".season-badge");
      if (b) b.setAttribute(allDone || i <= currentIndex ? "data-unlocked" : "data-locked", "");
    }
    sel("data-season-dates", s.meta.id).forEach(function (el) {
      var hrs = quests.filter(function (q) { return q.season === s.meta.id && !q.optional; }).reduce(function (a, q) { return a + q.hours; }, 0);
      el.textContent = "메인 과제 " + s.mainCount + "개, 약 " + hrs + "시간";
    });
    sel("data-season-progress", s.meta.id).forEach(function (el) {
      el.textContent = s.mainDone + "/" + s.mainCount + (s.bossBeaten ? ", 보스 격파" : "");
    });
    sel("data-season-fill", s.meta.id).forEach(function (el) {
      el.style.width = Math.round(s.ratio * 100) + "%";
    });
  });

  document.querySelectorAll(".season tbody").forEach(function (tbody) {
    var rows = Array.prototype.slice.call(tbody.querySelectorAll("tr[data-quest]"));
    if (!rows.length) return;
    var cols = rows[0].children.length;
    function headRow(label, sub, cls) {
      var tr = document.createElement("tr");
      tr.className = "week-row" + (cls ? " " + cls : "");
      tr.innerHTML = '<th scope="rowgroup" colspan="' + cols + '">' + esc(label) + (sub ? ' <span class="week-sub">' + esc(sub) + "</span>" : "") +
        (cls === "is-now" ? ' <span class="now-tag">이번 주</span>' : "") + "</th>";
      return tr;
    }
    var main = [], side = [];
    rows.forEach(function (r) { var q = byId[r.getAttribute("data-quest")]; (q && q.optional ? side : main).push(r); });
    var frag = document.createDocumentFragment();
    main.forEach(function (r) {
      // 주차 대신 '지금 여기'만 표시해요
      if (nextQuests[0] && r.getAttribute("data-quest") === nextQuests[0].id) {
        r.classList.add("is-here");
        var cell = r.querySelector(".c-quest");
        if (cell) cell.insertAdjacentHTML("afterbegin", '<span class="tag tag-now">지금 여기</span> ');
      }
      frag.appendChild(r);
    });
    if (side.length) {
      frag.appendChild(headRow("선택 과제", "재밌어서 더 하고 싶을 때만 해요.", "is-side"));
      side.forEach(function (r) { frag.appendChild(r); });
    }
    tbody.appendChild(frag);
  });

  drawBadges();

  /* ── 리포트 목록 필터 ──────────────────────────── */
  var chips = document.querySelectorAll(".chip[data-filter]");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
      var shown = 0;
      document.querySelectorAll(".report-list-full li").forEach(function (li) {
        var ok = f === "all" || li.getAttribute("data-season") === f;
        li.hidden = !ok;
        if (ok) shown++;
      });
      var empty = document.getElementById("filter-empty");
      if (empty) empty.hidden = shown !== 0;
    });
  });
})();
