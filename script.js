(function () {
  'use strict';

  var STORAGE_KEY = 'deadline-or-dead:tasks:v1';
  var READ_NOTIF_KEY = 'deadline-or-dead:read-alerts:v1';
  var SESSION_NOTIFIED_KEY = 'deadline-or-dead:session-notified:v1';

  var TASK_STATUS_LABELS = {
    not_started: '未開始',
    in_progress: '進行中',
    completed: '已完成',
  };

  var MILESTONE_ORDER = ['start', 'procrastination', 'urgent', 'deadline'];

  var MILESTONE_META = {
    start: {
      type: 'start',
      offsetDays: -7,
      offsetText: 'D-7',
      label: '強制動工日',
      shortLabel: '動工',
      description: '截止前 7 天：再不開檔案，下週就要通宵了。',
      wittyNote: '不要再覺得時間還很多了，今天就該開始動工。',
      toneClass: 'tone-start',
      dotClass: 'dot-green',
    },
    procrastination: {
      type: 'procrastination',
      offsetDays: -3,
      offsetText: 'D-3',
      label: '拖延警報',
      shortLabel: '拖延',
      description: '截止前 3 天：把「明天再寫」的額度用完了。',
      wittyNote: '只剩三天了，你最好不要告訴我你還沒開始。',
      toneClass: 'tone-procrastination',
      dotClass: 'dot-yellow',
    },
    urgent: {
      type: 'urgent',
      offsetDays: -1,
      offsetText: 'D-1',
      label: '緊急警報',
      shortLabel: '緊急',
      description: '截止前 1 天：腎上腺素與咖啡因強制接管身體。',
      wittyNote: '明天就要交了，你現在還有心情滑手機？',
      toneClass: 'tone-urgent',
      dotClass: 'dot-orange',
    },
    deadline: {
      type: 'deadline',
      offsetDays: 0,
      offsetText: 'D-0',
      label: '最終截止日',
      shortLabel: '死線',
      description: '截止當天：Deadline or Dead，沒有退路。',
      wittyNote: '恭喜你，成功把事情拖到最後一天。',
      toneClass: 'tone-deadline',
      dotClass: 'dot-red',
    },
  };

  var SNARKY_QUOTES = {
    start: [
      '不要再覺得時間還很多了，今天就該開始動工。',
      '只剩不到一週，先建好資料夾打好標題，別等下週再通宵哭。',
      '把「還有七天」當成「還有半年」用的人，最後通常都在急診室寫報告。',
      '教授不會因為你前六天都在耍廢，第七天就自動幫你加字數。',
    ],
    procrastination: [
      '只剩三天了，你最好不要告訴我你還沒開始。',
      '拖延額度正式歸零！再滑手機，這門課就要變成明年見了。',
      '距離截止剩三天，現在打開檔案還來得及保住正常作息與髮際線。',
      '前四天都去哪了？現在不寫，後天你就知道什麼叫絕望。',
    ],
    urgent: [
      '明天就要交了，你現在還有心情滑手機？',
      '腎上腺素跟咖啡因請就位，今晚正式宣布與床鋪分手。',
      '明天就是死線了，今天別再挑字體跟換背景音樂了，快寫！',
      '距離交卷剩一天，你的進度條應該不是 0% 吧？（最好不是）',
    ],
    deadline: [
      '恭喜你，成功把事情拖到最後一天。',
      '就是今天截止！別再微調排版了，能準時交出去就是神作。',
      'Deadline or Dead，今天就是揭曉你這學期能不能活下來的日子。',
      '記得留十分鐘轉檔上傳，學校系統在最後五分鐘一定會轉圈圈。',
    ],
    overdue: [
      'Deadline 已經過了。請立刻處理或確認補交方式。',
      '死線已經成為過去式了，現在寫信給教授道歉還來得及嗎？',
      '恭喜解鎖「已逾期」成就，快去看上傳區關了沒、補交扣幾分。',
      '拖延症終於戰勝了你。別發呆了，立刻去確認補救方案！',
    ],
    completed: [
      '居然提前完成了，值得紀念。',
      '難得沒有壓線最後一分鐘才上傳，這絕對是本學期的奇蹟。',
      '成功生還！這份作業暫時不能傷害你了，快去喝杯飲料吧。',
      '已安全上岸。下次如果也能這麼早寫完就更好了（雖然很難）。',
    ],
    safe: [
      '目前還在安全區，但請不要太快把這件事從記憶中徹底刪除。',
      '距離動工日還有一點時間，可以稍微喘口氣，但也別喘到忘記截止日。',
      '暫時還活著！趁現在腦袋清醒，先把大綱跟參考資料丟進資料夾吧。',
    ],
  };

  var LEVEL_STYLE = {
    completed: { toneClass: 'tone-completed', dotClass: 'dot-lavender' },
    overdue: { toneClass: 'tone-overdue', dotClass: 'dot-red' },
    deadline: { toneClass: 'tone-deadline', dotClass: 'dot-red' },
    urgent: { toneClass: 'tone-urgent', dotClass: 'dot-orange' },
    procrastination: { toneClass: 'tone-procrastination', dotClass: 'dot-yellow' },
    start: { toneClass: 'tone-start', dotClass: 'dot-green' },
    safe: { toneClass: 'tone-safe', dotClass: 'dot-lavender' },
  };

  var WEEKDAYS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

  /* ---------- Utilities ---------- */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function parseLocalDate(dateStr) {
    var parts = String(dateStr || '').split('-').map(Number);
    return new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1, 0, 0, 0, 0);
  }

  function formatLocalDate(date) {
    return (
      date.getFullYear() +
      '-' +
      pad2(date.getMonth() + 1) +
      '-' +
      pad2(date.getDate())
    );
  }

  function getTodayStr(now) {
    return formatLocalDate(now || new Date());
  }

  function addDays(dateStr, delta) {
    var base = parseLocalDate(dateStr);
    base.setDate(base.getDate() + delta);
    return formatLocalDate(base);
  }

  function diffCalendarDays(targetDateStr, fromDateStr) {
    var t = parseLocalDate(targetDateStr).getTime();
    var f = parseLocalDate(fromDateStr || getTodayStr()).getTime();
    return Math.round((t - f) / (1000 * 60 * 60 * 24));
  }

  function getDeadlineTimestamp(dateStr, timeStr) {
    var dParts = String(dateStr || '').split('-').map(Number);
    var tParts = String(timeStr || '23:59').split(':').map(Number);
    var hh = isNaN(tParts[0]) ? 23 : tParts[0];
    var mm = isNaN(tParts[1]) ? 59 : tParts[1];
    return new Date(
      dParts[0] || 2026,
      (dParts[1] || 1) - 1,
      dParts[2] || 1,
      hh,
      mm,
      59,
      999
    ).getTime();
  }

  function isDeadlinePassed(dateStr, timeStr, now) {
    return (now || new Date()).getTime() > getDeadlineTimestamp(dateStr, timeStr);
  }

  function formatDisplayDate(dateStr) {
    var d = parseLocalDate(dateStr);
    return (
      d.getFullYear() +
      '/' +
      pad2(d.getMonth() + 1) +
      '/' +
      pad2(d.getDate()) +
      ' (' +
      WEEKDAYS[d.getDay()] +
      ')'
    );
  }

  function formatShortDate(dateStr) {
    var d = parseLocalDate(dateStr);
    return d.getMonth() + 1 + '/' + d.getDate();
  }

  function pickSnarkyQuote(level, seed) {
    var pool = SNARKY_QUOTES[level] || SNARKY_QUOTES.safe;
    var index = Math.abs(seed || 0) % pool.length;
    return pool[index];
  }

  /* ---------- Persistence ---------- */
  function createStarterTasks(now) {
    var today = getTodayStr(now);
    var stamp = (now || new Date()).toISOString();
    return [
      {
        id: 'starter-1',
        title: '作業系統期中專題報告（含 Demo 簡報）',
        deadlineDate: addDays(today, 2),
        deadlineTime: '23:59',
        note: '組員只做完封面，剩下架構圖和實驗數據還沒生出來。',
        status: 'in_progress',
        completed: false,
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: 'starter-2',
        title: '通識課 3000 字閱讀心得',
        deadlineDate: addDays(today, 6),
        deadlineTime: '17:00',
        note: '書還沒翻開，至少今天要先下載電子檔。',
        status: 'not_started',
        completed: false,
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: 'starter-3',
        title: '線性代數第六章習題演練',
        deadlineDate: addDays(today, 11),
        deadlineTime: '22:00',
        note: '助教說這次不會調分，請乖乖手算矩陣。',
        status: 'not_started',
        completed: false,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ];
  }

  function normalizeStatus(rawStatus, rawCompleted) {
    if (
      rawStatus === 'not_started' ||
      rawStatus === 'in_progress' ||
      rawStatus === 'completed'
    ) {
      return rawStatus;
    }
    return rawCompleted ? 'completed' : 'not_started';
  }

  function loadTasks() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        var starter = createStarterTasks(new Date());
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(starter));
        return starter;
      }
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(function (item) {
          return (
            item &&
            typeof item.id === 'string' &&
            typeof item.title === 'string' &&
            typeof item.deadlineDate === 'string' &&
            typeof item.deadlineTime === 'string'
          );
        })
        .map(function (item) {
          var status = normalizeStatus(item.status, Boolean(item.completed));
          return {
            id: item.id,
            title: item.title,
            deadlineDate: item.deadlineDate,
            deadlineTime: item.deadlineTime,
            note: typeof item.note === 'string' ? item.note : '',
            status: status,
            completed: status === 'completed',
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: item.updatedAt || new Date().toISOString(),
          };
        });
    } catch (e) {
      return [];
    }
  }

  function saveTasks(tasks) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {}
  }

  function loadReadIds() {
    try {
      var raw = window.localStorage.getItem(READ_NOTIF_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveReadIds(ids) {
    try {
      window.localStorage.setItem(READ_NOTIF_KEY, JSON.stringify(ids));
    } catch (e) {}
  }

  /* ---------- Scheduling & Evaluation ---------- */
  function computeTaskMilestones(task) {
    var isDone = task.status === 'completed' || task.completed;
    return MILESTONE_ORDER.map(function (type) {
      var meta = MILESTONE_META[type];
      return {
        id: task.id + '-' + type,
        taskId: task.id,
        taskTitle: task.title,
        taskCompleted: isDone,
        taskStatus: task.status,
        deadlineDate: task.deadlineDate,
        deadlineTime: task.deadlineTime,
        date: addDays(task.deadlineDate, meta.offsetDays),
        offsetDays: meta.offsetDays,
        type: type,
        label: meta.label,
        shortLabel: meta.shortLabel,
        wittyNote: meta.wittyNote,
      };
    });
  }

  function getAllMilestones(tasks) {
    var weight = { deadline: 0, urgent: 1, procrastination: 2, start: 3 };
    var list = [];
    tasks.forEach(function (t) {
      computeTaskMilestones(t).forEach(function (m) {
        list.push(m);
      });
    });
    list.sort(function (a, b) {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.taskCompleted !== b.taskCompleted) return a.taskCompleted ? 1 : -1;
      return weight[a.type] - weight[b.type];
    });
    return list;
  }

  function evaluateTaskSurvival(task, now, seed) {
    var currentNow = now || new Date();
    var todayStr = getTodayStr(currentNow);
    var daysRemaining = diffCalendarDays(task.deadlineDate, todayStr);
    var isDone = task.status === 'completed' || task.completed;

    if (isDone) {
      var quoteDone = pickSnarkyQuote('completed', seed);
      return {
        level: 'completed',
        label: '已完成',
        headline: quoteDone,
        snarkyQuote: quoteDone,
        daysRemaining: daysRemaining,
        isImmediateWarning: false,
      };
    }

    if (isDeadlinePassed(task.deadlineDate, task.deadlineTime, currentNow)) {
      var quoteOverdue = pickSnarkyQuote('overdue', seed);
      return {
        level: 'overdue',
        label: '已逾期',
        headline:
          daysRemaining === 0
            ? '今日 ' + task.deadlineTime + ' 已逾期'
            : '已逾期 ' + Math.abs(daysRemaining) + ' 天',
        snarkyQuote: quoteOverdue,
        daysRemaining: daysRemaining,
        isImmediateWarning: true,
      };
    }

    if (daysRemaining === 0) {
      var quoteDeadline = pickSnarkyQuote('deadline', seed);
      return {
        level: 'deadline',
        label: '最終截止日',
        headline: '今天 ' + task.deadlineTime + ' 截止',
        snarkyQuote: quoteDeadline,
        daysRemaining: daysRemaining,
        isImmediateWarning: true,
      };
    }

    if (daysRemaining === 1) {
      var quoteUrgent = pickSnarkyQuote('urgent', seed);
      return {
        level: 'urgent',
        label: '緊急警報',
        headline: '明天 ' + task.deadlineTime + ' 截止（剩 1 天）',
        snarkyQuote: quoteUrgent,
        daysRemaining: daysRemaining,
        isImmediateWarning: true,
      };
    }

    if (daysRemaining <= 3) {
      var quoteProc = pickSnarkyQuote('procrastination', seed);
      return {
        level: 'procrastination',
        label: '拖延警報',
        headline: '剩 ' + daysRemaining + ' 天截止（' + task.deadlineTime + '）',
        snarkyQuote: quoteProc,
        daysRemaining: daysRemaining,
        isImmediateWarning: true,
      };
    }

    if (daysRemaining <= 7) {
      var quoteStart = pickSnarkyQuote('start', seed);
      return {
        level: 'start',
        label: daysRemaining === 7 ? '強制動工日' : '強制動工中',
        headline:
          daysRemaining === 7
            ? '今天就是 D-7 強制動工日'
            : '距離截止剩 ' + daysRemaining + ' 天（已進入強制動工期）',
        snarkyQuote: quoteStart,
        daysRemaining: daysRemaining,
        isImmediateWarning: true,
      };
    }

    var quoteSafe = pickSnarkyQuote('safe', seed);
    return {
      level: 'safe',
      label: '安全緩衝期',
      headline:
        '還有 ' +
        daysRemaining +
        ' 天 · 動工日 ' +
        formatShortDate(addDays(task.deadlineDate, -7)),
      snarkyQuote: quoteSafe,
      daysRemaining: daysRemaining,
      isImmediateWarning: false,
    };
  }

  function sortTasksByUrgency(tasks, now) {
    var statusRank = { in_progress: 0, not_started: 1, completed: 2 };
    return tasks.slice().sort(function (a, b) {
      var aDone = a.status === 'completed' || a.completed;
      var bDone = b.status === 'completed' || b.completed;
      if (aDone !== bDone) return aDone ? 1 : -1;

      if (!aDone) {
        var aPassed = isDeadlinePassed(a.deadlineDate, a.deadlineTime, now);
        var bPassed = isDeadlinePassed(b.deadlineDate, b.deadlineTime, now);
        if (aPassed !== bPassed) return aPassed ? -1 : 1;
      }

      var timeDiff =
        getDeadlineTimestamp(a.deadlineDate, a.deadlineTime) -
        getDeadlineTimestamp(b.deadlineDate, b.deadlineTime);
      if (timeDiff !== 0) return timeDiff;

      return (statusRank[a.status] || 0) - (statusRank[b.status] || 0);
    });
  }

  function getCountdownBreakdown(dateStr, timeStr, now) {
    var diff = Math.max(
      0,
      getDeadlineTimestamp(dateStr, timeStr) - (now || new Date()).getTime()
    );
    var totalSeconds = Math.floor(diff / 1000);
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    return { days: days, hours: hours, minutes: minutes, seconds: seconds };
  }

  function formatCountdownLabel(c) {
    var timeStr = pad2(c.hours) + ':' + pad2(c.minutes) + ':' + pad2(c.seconds);
    return c.days > 0 ? c.days + ' 天 ' + timeStr : timeStr;
  }

  function computeDashboardStats(tasks, now) {
    var totalCount = tasks.length;
    var completed = tasks.filter(function (t) {
      return t.status === 'completed' || t.completed;
    });
    var incomplete = tasks.filter(function (t) {
      return t.status !== 'completed' && !t.completed;
    });

    var overdue = incomplete.filter(function (t) {
      return isDeadlinePassed(t.deadlineDate, t.deadlineTime, now);
    });

    var threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    var upcomingActive = incomplete
      .filter(function (t) {
        return !isDeadlinePassed(t.deadlineDate, t.deadlineTime, now);
      })
      .sort(function (a, b) {
        return (
          getDeadlineTimestamp(a.deadlineDate, a.deadlineTime) -
          getDeadlineTimestamp(b.deadlineDate, b.deadlineTime)
        );
      });

    var withinThreeDaysCount = upcomingActive.filter(function (t) {
      var msLeft =
        getDeadlineTimestamp(t.deadlineDate, t.deadlineTime) - now.getTime();
      return msLeft >= 0 && msLeft <= threeDaysMs;
    }).length;

    var nearestTask = upcomingActive[0] || null;
    var nearestCountdown = nearestTask
      ? getCountdownBreakdown(
          nearestTask.deadlineDate,
          nearestTask.deadlineTime,
          now
        )
      : null;

    var completionRate =
      totalCount === 0 ? 0 : Math.round((completed.length / totalCount) * 100);

    return {
      incompleteCount: incomplete.length,
      withinThreeDaysCount: withinThreeDaysCount,
      overdueCount: overdue.length,
      completionRate: completionRate,
      nearestTask: nearestTask,
      nearestCountdown: nearestCountdown,
    };
  }

  function getAttentionNotifications(tasks, now, seeds) {
    var active = sortTasksByUrgency(
      tasks.filter(function (t) {
        return t.status !== 'completed' && !t.completed;
      }),
      now
    );
    var out = [];
    active.forEach(function (t) {
      var alert = evaluateTaskSurvival(t, now, seeds[t.id] || 0);
      if (alert.isImmediateWarning) {
        out.push({ id: t.id + ':' + alert.level, task: t, alert: alert });
      }
    });
    return out;
  }

  /* ---------- App State ---------- */
  var initialNow = new Date();
  var state = {
    tasks: loadTasks(),
    readAlertIds: loadReadIds(),
    quoteSeeds: {},
    year: initialNow.getFullYear(),
    monthIndex: initialNow.getMonth(),
    selectedDate: getTodayStr(initialNow),
    activeTypeFilter: 'all',
    taskStatusFilter: 'all',
    searchQuery: '',
    confirmDeleteListId: null,
    confirmDeleteDetail: false,
    editingTaskId: null,
    formStatus: 'not_started',
    detailTaskId: null,
    justTriggeredTaskId: null,
    notifExpanded: true,
    showReadAlerts: false,
  };

  state.tasks.forEach(function (t) {
    state.quoteSeeds[t.id] = Math.floor(Math.random() * 100);
  });

  function getTaskById(id) {
    for (var i = 0; i < state.tasks.length; i++) {
      if (state.tasks[i].id === id) return state.tasks[i];
    }
    return null;
  }

  /* ---------- Browser Notifications ---------- */
  function getNotifPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return window.Notification.permission;
  }

  function sendBrowserNotification(title, body, tag) {
    if (getNotifPermission() !== 'granted') return false;
    try {
      new window.Notification(title, { body: body, tag: tag });
      return true;
    } catch (e) {
      return false;
    }
  }

  function checkAndNotifyOnLoad() {
    if (getNotifPermission() !== 'granted') return;
    var now = new Date();
    var alerts = getAttentionNotifications(state.tasks, now, state.quoteSeeds);
    if (alerts.length === 0) return;

    var sent = [];
    try {
      sent = JSON.parse(window.sessionStorage.getItem(SESSION_NOTIFIED_KEY) || '[]');
    } catch (e) {
      sent = [];
    }
    var sentSet = new Set(sent);
    var pending = alerts.filter(function (a) {
      return !sentSet.has(a.id);
    });
    if (pending.length === 0) return;

    pending.slice(0, 3).forEach(function (item) {
      sendBrowserNotification(
        'Deadline or Dead · ' + item.alert.label,
        item.task.title + '：' + item.alert.snarkyQuote,
        item.id
      );
      sentSet.add(item.id);
    });

    if (pending.length > 3) {
      sendBrowserNotification(
        'Deadline or Dead · 更多警報等待處理',
        '還有另外 ' + (pending.length - 3) + ' 項任務需要注意，快回來查看。',
        'deadline-or-dead-overflow'
      );
    }

    try {
      window.sessionStorage.setItem(
        SESSION_NOTIFIED_KEY,
        JSON.stringify(Array.from(sentSet))
      );
    } catch (e) {}
  }

  /* ---------- Render Functions ---------- */
  function renderDashboard(now) {
    var el = document.getElementById('dashboard-section');
    if (!el) return;
    var stats = computeDashboardStats(state.tasks, now);

    var countdownBody = '';
    if (stats.nearestTask && stats.nearestCountdown) {
      countdownBody =
        '<button type="button" class="countdown-btn" data-open-detail="' +
        escapeHtml(stats.nearestTask.id) +
        '">' +
        '<div class="countdown-clock" id="live-countdown-clock">' +
        escapeHtml(formatCountdownLabel(stats.nearestCountdown)) +
        '</div>' +
        '<div class="countdown-meta">' +
        '<span class="countdown-title">' +
        escapeHtml(stats.nearestTask.title) +
        '</span>' +
        '<span class="mono-tabular" style="opacity:0.65; flex-shrink:0;">' +
        escapeHtml(formatDisplayDate(stats.nearestTask.deadlineDate).slice(5)) +
        ' ' +
        escapeHtml(stats.nearestTask.deadlineTime) +
        '</span>' +
        '</div>' +
        '</button>';
    } else {
      countdownBody =
        '<div style="margin-top:8px;">' +
        '<div style="font-family:var(--font-display);font-size:1.1rem;font-weight:700;color:#dcd2f7;">' +
        (stats.overdueCount > 0 ? '目前只剩已逾期任務' : '暫無即將到來的死線') +
        '</div>' +
        '<p class="stat-sub" style="color:rgba(250,247,240,0.68);">' +
        (stats.overdueCount > 0
          ? '請先處理紅色逾期項目，別再假裝沒看見。'
          : '難得清閒，或趕快新增下一份報告吧。') +
        '</p>' +
        '</div>';
    }

    el.innerHTML =
      '<div class="stat-card">' +
      '<div class="stat-top"><span>未完成任務</span></div>' +
      '<div class="stat-value-row"><span class="stat-value tabular-nums">' +
      stats.incompleteCount +
      '</span><span class="stat-unit">項</span></div>' +
      '<p class="stat-sub">未開始與進行中合計</p>' +
      '</div>' +
      '<div class="stat-card ' +
      (stats.withinThreeDaysCount > 0 ? 'warn-yellow' : '') +
      '">' +
      '<div class="stat-top"><span>三天內截止</span></div>' +
      '<div class="stat-value-row"><span class="stat-value tabular-nums" style="' +
      (stats.withinThreeDaysCount > 0 ? 'color:var(--yellow-text);' : '') +
      '">' +
      stats.withinThreeDaysCount +
      '</span><span class="stat-unit">項</span></div>' +
      '<p class="stat-sub">' +
      (stats.withinThreeDaysCount > 0
        ? '拖延額度已正式用完'
        : '暫時沒有 72 小時危機') +
      '</p>' +
      '</div>' +
      '<div class="stat-card ' +
      (stats.overdueCount > 0 ? 'warn-red' : '') +
      '">' +
      '<div class="stat-top"><span>已逾期任務</span></div>' +
      '<div class="stat-value-row"><span class="stat-value tabular-nums" style="' +
      (stats.overdueCount > 0 ? 'color:var(--red-dot);' : '') +
      '">' +
      stats.overdueCount +
      '</span><span class="stat-unit">項</span></div>' +
      '<p class="stat-sub">' +
      (stats.overdueCount > 0
        ? '請火速確認補交方式'
        : '目前沒有任何逾期紀錄') +
      '</p>' +
      '</div>' +
      '<div class="stat-card">' +
      '<div class="stat-top"><span>任務完成率</span></div>' +
      '<div class="stat-value-row"><span class="stat-value tabular-nums">' +
      stats.completionRate +
      '</span><span class="stat-unit">%</span></div>' +
      '<div class="progress-track" aria-hidden="true"><div class="progress-fill" style="width:' +
      stats.completionRate +
      '%;"></div></div>' +
      '</div>' +
      '<div class="stat-card-countdown">' +
      '<div class="stat-top"><span>最近死線即時倒數</span></div>' +
      countdownBody +
      '</div>';
  }

  function renderImmediateAlerts(now) {
    var el = document.getElementById('immediate-alert-section');
    if (!el) return;

    var activeUrgent = sortTasksByUrgency(
      state.tasks.filter(function (t) {
        return t.status !== 'completed' && !t.completed;
      }),
      now
    ).filter(function (t) {
      return evaluateTaskSurvival(t, now, state.quoteSeeds[t.id] || 0)
        .isImmediateWarning;
    });

    var justTask = state.justTriggeredTaskId
      ? getTaskById(state.justTriggeredTaskId)
      : null;
    var justAlert =
      justTask && justTask.status !== 'completed'
        ? evaluateTaskSurvival(justTask, now, state.quoteSeeds[justTask.id] || 0)
        : null;

    if (activeUrgent.length === 0 && (!justAlert || !justAlert.isImmediateWarning)) {
      el.innerHTML = '';
      return;
    }

    var html = '';

    if (justTask && justAlert && justAlert.isImmediateWarning) {
      html +=
        '<div class="immediate-toast" role="alert">' +
        '<div>' +
        '<p style="font-size:0.875rem;font-weight:700;">即時警報啟動：' +
        escapeHtml(justTask.title) +
        '（' +
        escapeHtml(justAlert.label) +
        '）</p>' +
        '<p style="font-size:0.75rem;color:rgba(22,20,27,0.82);margin-top:2px;">' +
        escapeHtml(justAlert.headline) +
        ' — ' +
        escapeHtml(justAlert.snarkyQuote) +
        '</p>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' +
        '<button type="button" class="btn-chip" data-open-detail="' +
        escapeHtml(justTask.id) +
        '">查看排程</button>' +
        '<button type="button" class="btn-chip" id="dismiss-just-triggered">關閉</button>' +
        '</div>' +
        '</div>';
    }

    if (activeUrgent.length > 0) {
      var top = activeUrgent[0];
      var topAlert = evaluateTaskSurvival(top, now, state.quoteSeeds[top.id] || 0);
      var chips = activeUrgent
        .slice(0, 3)
        .map(function (t) {
          var st = evaluateTaskSurvival(t, now, state.quoteSeeds[t.id] || 0);
          var sty = LEVEL_STYLE[st.level];
          var rem =
            st.daysRemaining < 0
              ? '逾期' + Math.abs(st.daysRemaining) + '天'
              : st.daysRemaining === 0
                ? '今天'
                : st.daysRemaining + '天';
          return (
            '<button type="button" class="radar-chip ' +
            sty.toneClass +
            '" data-open-detail="' +
            escapeHtml(t.id) +
            '">' +
            '<span class="dot ' +
            sty.dotClass +
            '" aria-hidden="true"></span>' +
            '<span class="radar-chip-title">' +
            escapeHtml(t.title) +
            '</span>' +
            '<span class="mono-tabular" style="opacity:0.85;flex-shrink:0;">' +
            rem +
            '</span>' +
            '</button>'
          );
        })
        .join('');

      html +=
        '<div class="radar-bar">' +
        '<div class="radar-info">' +
        '<div>' +
        '<div class="radar-meta">' +
        '<strong style="color:var(--ink);">即時警報雷達</strong>' +
        '<span aria-hidden="true">·</span>' +
        '<span class="tabular-nums">目前 ' +
        activeUrgent.length +
        ' 項未完成任務已觸發警戒</span>' +
        '<span aria-hidden="true">·</span>' +
        '<span>' +
        escapeHtml(TASK_STATUS_LABELS[top.status]) +
        '</span>' +
        '</div>' +
        '<p class="radar-headline">「' +
        escapeHtml(top.title) +
        '」— ' +
        escapeHtml(topAlert.snarkyQuote) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<div class="radar-chips">' +
        chips +
        '</div>' +
        '</div>';
    }

    el.innerHTML = html;
  }

  function renderNotifications(now) {
    var el = document.getElementById('notifications-section');
    if (!el) return;

    var notifications = getAttentionNotifications(
      state.tasks,
      now,
      state.quoteSeeds
    );
    var readSet = new Set(state.readAlertIds);
    var unread = notifications.filter(function (n) {
      return !readSet.has(n.id);
    });
    var displayed = state.showReadAlerts
      ? notifications
      : unread.length > 0
        ? unread
        : notifications;

    var perm = getNotifPermission();
    var permHtml = '';
    if (perm === 'unsupported') {
      permHtml =
        '<span class="btn-chip blocked">此瀏覽器不支援桌面通知</span>';
    } else if (perm === 'granted') {
      permHtml =
        '<button type="button" class="btn-chip granted" id="btn-test-notif">瀏覽器通知已啟用（點此測試）</button>';
    } else if (perm === 'denied') {
      permHtml =
        '<span class="btn-chip blocked">通知已被封鎖（請於瀏覽器設定開啟）</span>';
    } else {
      permHtml =
        '<button type="button" class="btn-chip accent" id="btn-request-notif">開啟瀏覽器通知</button>';
    }

    var controlsHtml =
      '<div class="notif-controls">' +
      permHtml +
      (notifications.length > 0
        ? '<button type="button" class="btn-chip" id="btn-refresh-quotes">換句話唸我</button>'
        : '') +
      (unread.length > 0
        ? '<button type="button" class="btn-chip" id="btn-mark-all-read">全部已讀</button>'
        : '') +
      '<button type="button" class="btn-chip" id="btn-toggle-notif-expand">' +
      (state.notifExpanded ? '收合' : '展開') +
      '</button>' +
      '</div>';

    var bodyHtml = '';
    if (state.notifExpanded) {
      if (notifications.length === 0) {
        bodyHtml =
          '<div class="notif-empty">' +
          '<p style="font-size:0.875rem;font-weight:700;">居然提前把危機都解除了，值得紀念。</p>' +
          '<p style="margin-top:4px;font-size:0.75rem;color:var(--ink-muted);">目前沒有逾期或七天內即將截止的未完成任務，保持這個節奏！</p>' +
          '</div>';
      } else {
        var readNotice = '';
        if (unread.length === 0 && !state.showReadAlerts) {
          readNotice =
            '<div style="margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;border-radius:10px;border:1px solid var(--border-hairline);background:var(--bg-cream);padding:10px 14px;font-size:0.75rem;">' +
            '<span>已讀完所有未讀通知，但以下 ' +
            notifications.length +
            ' 項任務仍在警戒範圍內：</span>' +
            '<button type="button" class="footer-link" id="btn-show-read-alerts">顯示已讀警報</button>' +
            '</div>';
        }

        var cardsHtml = displayed
          .map(function (item) {
            var sty = LEVEL_STYLE[item.alert.level];
            var isRead = readSet.has(item.id);
            return (
              '<div class="notif-card ' +
              (isRead ? 'is-read' : '') +
              '">' +
              '<div>' +
              '<div class="notif-card-meta">' +
              '<div style="display:flex;align-items:center;gap:6px;font-weight:700;">' +
              '<span class="dot ' +
              sty.dotClass +
              '" aria-hidden="true"></span>' +
              '<span>' +
              escapeHtml(item.alert.label) +
              '</span>' +
              '<span style="opacity:0.35;">·</span>' +
              '<span style="font-weight:500;color:var(--ink-muted);">' +
              escapeHtml(TASK_STATUS_LABELS[item.task.status]) +
              '</span>' +
              (!isRead
                ? '<span style="opacity:0.35;">·</span><span style="color:var(--red-dot);">未讀</span>'
                : '') +
              '</div>' +
              '<span class="mono-tabular" style="color:var(--ink-muted);">' +
              escapeHtml(formatDisplayDate(item.task.deadlineDate).slice(5)) +
              ' ' +
              escapeHtml(item.task.deadlineTime) +
              '</span>' +
              '</div>' +
              '<button type="button" class="notif-task-btn" data-open-detail="' +
              escapeHtml(item.task.id) +
              '" data-mark-read="' +
              escapeHtml(item.id) +
              '">' +
              escapeHtml(item.task.title) +
              '</button>' +
              '<p class="notif-quote">「' +
              escapeHtml(item.alert.snarkyQuote) +
              '」</p>' +
              '</div>' +
              '<div class="notif-card-actions">' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
              (item.task.status === 'not_started'
                ? '<button type="button" class="mini-status-btn active-in-progress" data-set-status="' +
                  escapeHtml(item.task.id) +
                  ':in_progress">開始動工</button>'
                : '') +
              '<button type="button" class="mini-status-btn active-not-started" data-set-status="' +
              escapeHtml(item.task.id) +
              ':completed">標記完成</button>' +
              '</div>' +
              (!isRead
                ? '<button type="button" class="footer-link" data-mark-read-only="' +
                  escapeHtml(item.id) +
                  '">標為已讀</button>'
                : '') +
              '</div>' +
              '</div>'
            );
          })
          .join('');

        bodyHtml = readNotice + '<div class="notif-grid">' + cardsHtml + '</div>';
      }
    }

    el.innerHTML =
      '<div class="notif-header">' +
      '<div class="notif-title-group">' +
      '<div class="notif-icon-box" aria-hidden="true">' +
      '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>' +
      '</div>' +
      '<div>' +
      '<h2 class="notif-heading">站內警報通知區 <span class="notif-sub tabular-nums">· ' +
      (notifications.length > 0
        ? notifications.length + ' 項提醒中（' + unread.length + ' 項未讀）'
        : '目前無需要注意的項目') +
      '</span></h2>' +
      '<p class="notif-sub">開啟網站會自動檢查所有未完成任務，已完成任務會自動停止警報。</p>' +
      '</div>' +
      '</div>' +
      controlsHtml +
      '</div>' +
      bodyHtml;
  }

  function renderCalendar(now) {
    var el = document.getElementById('calendar-section');
    if (!el) return;

    var todayStr = getTodayStr(now);
    var firstDay = new Date(state.year, state.monthIndex, 1);
    var startWeekday = firstDay.getDay();
    var gridStart = new Date(state.year, state.monthIndex, 1 - startWeekday);

    var milestones = getAllMilestones(state.tasks).filter(function (m) {
      return state.activeTypeFilter === 'all' || m.type === state.activeTypeFilter;
    });

    var byDate = {};
    milestones.forEach(function (m) {
      if (!byDate[m.date]) byDate[m.date] = [];
      byDate[m.date].push(m);
    });

    var filterBtns =
      '<button type="button" class="seg-btn ' +
      (state.activeTypeFilter === 'all' ? 'active' : '') +
      '" data-cal-filter="all">全部</button>' +
      MILESTONE_ORDER.map(function (type) {
        var meta = MILESTONE_META[type];
        return (
          '<button type="button" class="seg-btn ' +
          (state.activeTypeFilter === type ? 'active' : '') +
          '" data-cal-filter="' +
          type +
          '"><span class="dot ' +
          meta.dotClass +
          '" aria-hidden="true"></span><span>' +
          meta.label +
          '</span></button>'
        );
      }).join('');

    var legendHtml = MILESTONE_ORDER.map(function (type) {
      var meta = MILESTONE_META[type];
      return (
        '<div class="legend-item">' +
        '<span class="swatch-square ' +
        meta.dotClass +
        '" aria-hidden="true"></span>' +
        '<strong style="color:var(--ink);">' +
        meta.label +
        '</strong>' +
        '<span class="mono-tabular">(' +
        meta.offsetText +
        ')</span>' +
        '</div>'
      );
    }).join('');

    var weekdayHtml = WEEKDAYS.map(function (w, idx) {
      return (
        '<div class="weekday-cell ' +
        (idx === 0 || idx === 6 ? 'weekend' : '') +
        '">' +
        w +
        '</div>'
      );
    }).join('');

    var cellsHtml = '';
    for (var i = 0; i < 42; i++) {
      var cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + i);
      var dateStr = formatLocalDate(cellDate);
      var isCurrentMonth = cellDate.getMonth() === state.monthIndex;
      var isToday = dateStr === todayStr;
      var isWeekend = cellDate.getDay() === 0 || cellDate.getDay() === 6;
      var isSelected = dateStr === state.selectedDate;
      var dayEvents = byDate[dateStr] || [];

      var dotsHtml = dayEvents
        .slice(0, 4)
        .map(function (ev) {
          var meta = MILESTONE_META[ev.type];
          return (
            '<span class="dot ' +
            meta.dotClass +
            '" style="' +
            (ev.taskCompleted ? 'opacity:0.35;' : '') +
            '"></span>'
          );
        })
        .join('');
      if (dayEvents.length > 4) {
        dotsHtml +=
          '<span class="mono-tabular" style="font-size:10px;font-weight:700;">+' +
          (dayEvents.length - 4) +
          '</span>';
      }

      var desktopEventsHtml = dayEvents
        .slice(0, 3)
        .map(function (ev) {
          var meta = MILESTONE_META[ev.type];
          return (
            '<button type="button" class="event-pill ' +
            meta.toneClass +
            (ev.taskCompleted ? ' is-done' : '') +
            '" data-open-detail="' +
            escapeHtml(ev.taskId) +
            '" data-select-date="' +
            dateStr +
            '">' +
            '<span class="dot ' +
            meta.dotClass +
            '" aria-hidden="true"></span>' +
            '<strong style="flex-shrink:0;">' +
            meta.shortLabel +
            '</strong>' +
            '<span class="event-pill-title">' +
            escapeHtml(ev.taskTitle) +
            '</span>' +
            '</button>'
          );
        })
        .join('');

      if (dayEvents.length > 3) {
        desktopEventsHtml +=
          '<button type="button" class="event-more-btn" data-select-date="' +
          dateStr +
          '">還有 +' +
          (dayEvents.length - 3) +
          ' 筆事件</button>';
      }

      cellsHtml +=
        '<div class="day-cell ' +
        (!isCurrentMonth ? 'is-outside ' : isWeekend ? 'is-weekend ' : '') +
        (isSelected ? 'is-selected' : '') +
        '" data-select-date="' +
        dateStr +
        '">' +
        '<div class="day-cell-top">' +
        '<span class="day-number ' +
        (isToday ? 'is-today' : '') +
        '">' +
        cellDate.getDate() +
        '</span>' +
        '<button type="button" class="day-add-btn" data-add-date="' +
        dateStr +
        '" title="新增 ' +
        dateStr +
        ' 截止的任務" aria-label="新增 ' +
        dateStr +
        ' 截止的任務">+</button>' +
        '</div>' +
        '<div class="mobile-dots">' +
        dotsHtml +
        '</div>' +
        '<div class="desktop-events">' +
        desktopEventsHtml +
        '</div>' +
        '</div>';
    }

    var selectedEvents = byDate[state.selectedDate] || [];
    var inspectorCards = '';
    if (selectedEvents.length > 0) {
      inspectorCards =
        '<div class="day-inspector-grid">' +
        selectedEvents
          .map(function (ev) {
            var meta = MILESTONE_META[ev.type];
            return (
              '<button type="button" class="day-event-card" data-open-detail="' +
              escapeHtml(ev.taskId) +
              '">' +
              '<span class="dot ' +
              meta.dotClass +
              '" style="margin-top:5px;"></span>' +
              '<div style="min-width:0;flex:1;">' +
              '<div style="font-size:0.75rem;font-weight:700;">' +
              '<span>' +
              meta.label +
              '</span> · <span class="mono-tabular" style="color:var(--ink-muted);">截止 ' +
              escapeHtml(ev.deadlineDate.slice(5)) +
              ' ' +
              escapeHtml(ev.deadlineTime) +
              '</span></div>' +
              '<p style="margin-top:2px;font-size:0.875rem;font-weight:700;' +
              (ev.taskCompleted
                ? 'text-decoration:line-through;opacity:0.55;'
                : '') +
              '">' +
              escapeHtml(ev.taskTitle) +
              '</p>' +
              '</div></button>'
            );
          })
          .join('') +
        '</div>';
    } else {
      inspectorCards =
        '<p style="margin-top:8px;font-size:0.75rem;color:var(--ink-muted);">難得風平浪靜的一天。如果不確定要幹嘛，不如先檢查右側快截止的作業。</p>';
    }

    el.innerHTML =
      '<div class="calendar-header">' +
      '<div class="calendar-nav-group">' +
      '<h2 class="calendar-month-title">' +
      state.year +
      ' 年 ' +
      (state.monthIndex + 1) +
      ' 月</h2>' +
      '<div class="nav-arrows">' +
      '<button type="button" class="btn-square" id="cal-prev-btn" aria-label="上個月">‹</button>' +
      '<button type="button" class="btn-today" id="cal-today-btn">今天</button>' +
      '<button type="button" class="btn-square" id="cal-next-btn" aria-label="下個月">›</button>' +
      '</div>' +
      '</div>' +
      '<div class="filter-segmented" role="group" aria-label="警報類型篩選">' +
      filterBtns +
      '</div>' +
      '</div>' +
      '<div class="legend-row">' +
      legendHtml +
      '</div>' +
      '<div class="calendar-frame">' +
      '<div class="weekday-row">' +
      weekdayHtml +
      '</div>' +
      '<div class="days-grid">' +
      cellsHtml +
      '</div>' +
      '</div>' +
      '<div class="day-inspector">' +
      '<div class="day-inspector-header">' +
      '<div style="font-size:0.875rem;font-weight:700;">' +
      '<span class="tabular-nums">' +
      escapeHtml(formatDisplayDate(state.selectedDate)) +
      '</span> · ' +
      '<span style="font-size:0.75rem;font-weight:500;color:var(--ink-muted);">' +
      (selectedEvents.length > 0
        ? selectedEvents.length + ' 個排程提醒'
        : '這天沒有排程事件') +
      '</span>' +
      '</div>' +
      '<button type="button" class="btn-chip" data-add-date="' +
      state.selectedDate +
      '">+ 設這天為截止日</button>' +
      '</div>' +
      inspectorCards +
      '</div>';
  }

  function renderUpcomingPanel(now) {
    var el = document.getElementById('upcoming-section');
    if (!el) return;

    var sorted = sortTasksByUrgency(state.tasks, now);
    var notStartedCount = state.tasks.filter(function (t) {
      return t.status === 'not_started';
    }).length;
    var inProgressCount = state.tasks.filter(function (t) {
      return t.status === 'in_progress';
    }).length;
    var completedCount = state.tasks.filter(function (t) {
      return t.status === 'completed';
    }).length;
    var incompleteCount = notStartedCount + inProgressCount;

    var q = state.searchQuery.trim().toLowerCase();
    var visible = sorted.filter(function (t) {
      if (state.taskStatusFilter !== 'all' && t.status !== state.taskStatusFilter) {
        return false;
      }
      if (q && t.title.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var tabsHtml = [
      { key: 'all', label: '全部 (' + state.tasks.length + ')' },
      { key: 'not_started', label: '未開始 (' + notStartedCount + ')' },
      { key: 'in_progress', label: '進行中 (' + inProgressCount + ')' },
      { key: 'completed', label: '已完成 (' + completedCount + ')' },
    ]
      .map(function (tab) {
        return (
          '<button type="button" class="tab-btn tabular-nums ' +
          (state.taskStatusFilter === tab.key ? 'active' : '') +
          '" data-status-tab="' +
          tab.key +
          '">' +
          tab.label +
          '</button>'
        );
      })
      .join('');

    var listHtml = '';
    if (visible.length === 0) {
      listHtml =
        '<div class="notif-empty" style="padding:28px 16px;">' +
        '<p style="font-size:0.875rem;font-weight:700;">' +
        (state.tasks.length === 0
          ? '目前沒有任何任務，是剛放寒暑假嗎？'
          : '這個分類目前沒有任務') +
        '</p>' +
        '<p style="margin-top:4px;font-size:0.75rem;color:var(--ink-muted);">' +
        (state.tasks.length === 0
          ? '趁教授還沒在數位學院偷襲放作業前，先把已知的死線填進去。'
          : '切換其他狀態分頁或搜尋關鍵字看看。') +
        '</p>' +
        '<div style="margin-top:14px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" class="btn-primary" id="btn-empty-add" style="min-height:36px;font-size:0.75rem;">新增第一個任務</button>' +
        (state.tasks.length === 0
          ? '<button type="button" class="btn-secondary" id="btn-load-starter" style="min-height:36px;font-size:0.75rem;">載入範例任務</button>'
          : '') +
        '</div></div>';
    } else {
      listHtml = visible
        .map(function (task) {
          var alert = evaluateTaskSurvival(
            task,
            now,
            state.quoteSeeds[task.id] || 0
          );
          var sty = LEVEL_STYLE[alert.level];
          var isDone = task.status === 'completed';
          var isConfirm = state.confirmDeleteListId === task.id;

          var statusBtns = ['not_started', 'in_progress', 'completed']
            .map(function (opt) {
              var activeClass = '';
              if (task.status === opt) {
                activeClass =
                  opt === 'completed'
                    ? 'active-completed'
                    : opt === 'in_progress'
                      ? 'active-in-progress'
                      : 'active-not-started';
              }
              return (
                '<button type="button" class="mini-status-btn ' +
                activeClass +
                '" data-set-status="' +
                escapeHtml(task.id) +
                ':' +
                opt +
                '">' +
                TASK_STATUS_LABELS[opt] +
                '</button>'
              );
            })
            .join('');

          var actionsHtml = isConfirm
            ? '<button type="button" class="btn-danger-sm" data-confirm-delete-list="' +
              escapeHtml(task.id) +
              '">確認</button>' +
              '<button type="button" class="btn-cancel-sm" id="cancel-delete-list">取消</button>'
            : '<button type="button" class="icon-action-btn" data-edit-task="' +
              escapeHtml(task.id) +
              '" aria-label="編輯任務" title="編輯任務">✎</button>' +
              '<button type="button" class="icon-action-btn danger" data-ask-delete-list="' +
              escapeHtml(task.id) +
              '" aria-label="刪除任務" title="刪除任務">✕</button>';

          return (
            '<div class="task-row">' +
            '<div class="task-row-inner">' +
            '<button type="button" class="check-box-btn ' +
            (isDone ? 'is-done' : '') +
            '" data-set-status="' +
            escapeHtml(task.id) +
            ':' +
            (isDone ? 'not_started' : 'completed') +
            '" aria-label="' +
            (isDone ? '恢復為未開始' : '標記完成') +
            '">' +
            (isDone ? '✓' : '') +
            '</button>' +
            '<div class="task-body">' +
            '<button type="button" class="task-title-btn ' +
            (isDone ? 'is-done' : '') +
            '" data-open-detail="' +
            escapeHtml(task.id) +
            '">' +
            escapeHtml(task.title) +
            '</button>' +
            '<div class="task-meta-line">' +
            '<span class="mono-tabular">' +
            escapeHtml(formatDisplayDate(task.deadlineDate)) +
            ' ' +
            escapeHtml(task.deadlineTime) +
            '</span>' +
            '<span>·</span>' +
            '<span style="display:inline-flex;align-items:center;gap:5px;font-weight:700;color:var(--ink);">' +
            '<span class="dot ' +
            sty.dotClass +
            '" aria-hidden="true"></span>' +
            escapeHtml(alert.label) +
            '</span>' +
            '</div>' +
            '<p class="task-snarky-line">' +
            escapeHtml(alert.snarkyQuote) +
            '</p>' +
            '<div class="status-pills-row">' +
            statusBtns +
            '</div>' +
            '</div>' +
            '<div class="row-actions">' +
            actionsHtml +
            '</div>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    el.innerHTML =
      '<div class="upcoming-header">' +
      '<div>' +
      '<h2 class="panel-title">求生任務清單</h2>' +
      '<p class="panel-sub tabular-nums">待處理 ' +
      incompleteCount +
      ' 項 · 已完成 ' +
      completedCount +
      ' 項（依死線自動排序）</p>' +
      '</div>' +
      '<button type="button" class="btn-chip accent" id="btn-panel-add">+ 新增</button>' +
      '</div>' +
      '<div class="search-wrap">' +
      '<svg class="icon search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
      '<input type="search" class="search-input" id="task-search-input" value="' +
      escapeHtml(state.searchQuery) +
      '" placeholder="搜尋作業、報告或考試..." aria-label="搜尋任務" />' +
      '</div>' +
      '<div class="status-tabs-4" role="tablist" aria-label="任務狀態篩選">' +
      tabsHtml +
      '</div>' +
      '<div class="task-list">' +
      listHtml +
      '</div>';
  }

  function renderDetailModal(now) {
    var modal = document.getElementById('task-detail-modal');
    var container = document.getElementById('task-detail-content');
    if (!modal || !container) return;

    if (!state.detailTaskId) {
      modal.classList.add('hidden');
      return;
    }

    var task = getTaskById(state.detailTaskId);
    if (!task) {
      state.detailTaskId = null;
      modal.classList.add('hidden');
      return;
    }

    modal.classList.remove('hidden');
    var todayStr = getTodayStr(now);
    var alert = evaluateTaskSurvival(task, now, state.quoteSeeds[task.id] || 0);
    var sty = LEVEL_STYLE[alert.level];
    var milestones = computeTaskMilestones(task);
    var passed = isDeadlinePassed(task.deadlineDate, task.deadlineTime, now);
    var countdown =
      task.status !== 'completed' && !passed
        ? getCountdownBreakdown(task.deadlineDate, task.deadlineTime, now)
        : null;

    var statusButtons = ['not_started', 'in_progress', 'completed']
      .map(function (opt) {
        var activeClass = '';
        if (task.status === opt) {
          activeClass =
            opt === 'completed'
              ? 'active-completed'
              : opt === 'in_progress'
                ? 'active-in-progress'
                : 'active-not-started';
        }
        return (
          '<button type="button" class="status-seg-btn ' +
          activeClass +
          '" data-set-status="' +
          escapeHtml(task.id) +
          ':' +
          opt +
          '">' +
          TASK_STATUS_LABELS[opt] +
          '</button>'
        );
      })
      .join('');

    var timelineHtml = milestones
      .map(function (m) {
        var meta = MILESTONE_META[m.type];
        var diff = diffCalendarDays(m.date, todayStr);
        var timing =
          diff < 0
            ? '已過 ' + Math.abs(diff) + ' 天'
            : diff === 0
              ? '就是今天'
              : diff + ' 天後';

        return (
          '<div class="timeline-item ' +
          (diff === 0 && task.status !== 'completed' ? 'is-today' : '') +
          '">' +
          '<div style="display:flex;align-items:flex-start;gap:10px;">' +
          '<span class="rule-badge ' +
          meta.toneClass +
          '" style="width:42px;height:28px;font-size:11px;">' +
          meta.offsetText +
          '</span>' +
          '<div>' +
          '<div style="font-size:0.875rem;font-weight:700;">' +
          meta.label +
          ' <span style="font-size:0.75rem;font-weight:500;color:var(--ink-muted);">· ' +
          timing +
          '</span></div>' +
          '<p style="margin-top:2px;font-size:0.75rem;color:var(--ink-muted);">' +
          meta.wittyNote +
          '</p>' +
          '</div>' +
          '</div>' +
          '<div class="mono-tabular" style="font-size:0.75rem;font-weight:700;flex-shrink:0;">' +
          escapeHtml(formatDisplayDate(m.date)) +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    var deleteHtml = state.confirmDeleteDetail
      ? '<button type="button" class="btn-danger-sm" style="min-height:40px;padding:0 14px;font-size:0.78rem;" data-confirm-delete-detail="' +
        escapeHtml(task.id) +
        '">確定刪除任務</button>' +
        '<button type="button" class="btn-secondary" id="cancel-delete-detail" style="min-height:40px;font-size:0.78rem;">先不要</button>'
      : '<button type="button" class="btn-secondary" id="ask-delete-detail" style="color:var(--red-dot);border-color:var(--red-border);">刪除</button>';

    container.innerHTML =
      '<div class="modal-header">' +
      '<div style="min-width:0;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:0.75rem;color:var(--ink-muted);">' +
      '<span style="display:inline-flex;align-items:center;gap:5px;font-weight:700;color:var(--ink);">' +
      '<span class="dot ' +
      sty.dotClass +
      '"></span>' +
      escapeHtml(alert.label) +
      '</span>' +
      '<span>·</span>' +
      '<strong style="color:var(--ink);">' +
      escapeHtml(TASK_STATUS_LABELS[task.status]) +
      '</strong>' +
      '<span>·</span>' +
      '<span class="mono-tabular">' +
      escapeHtml(formatDisplayDate(task.deadlineDate)) +
      ' ' +
      escapeHtml(task.deadlineTime) +
      ' 截止</span>' +
      '</div>' +
      '<h2 id="task-detail-title" class="modal-title" style="margin-top:6px;' +
      (task.status === 'completed'
        ? 'text-decoration:line-through;opacity:0.6;'
        : '') +
      '">' +
      escapeHtml(task.title) +
      '</h2>' +
      '</div>' +
      '<button type="button" class="btn-icon-close" data-close-modal="task-detail-modal" aria-label="關閉任務詳情">✕</button>' +
      '</div>' +
      '<div class="preview-box ' +
      sty.toneClass +
      '" style="margin-top:16px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px;">' +
      '<strong style="font-size:0.875rem;">' +
      escapeHtml(alert.headline) +
      '</strong>' +
      (countdown
        ? '<span class="mono-tabular" id="detail-live-countdown" style="font-size:0.875rem;font-weight:800;">剩餘 ' +
          escapeHtml(formatCountdownLabel(countdown)) +
          '</span>'
        : '') +
      '</div>' +
      '<p style="margin-top:6px;font-size:0.78rem;">「' +
      escapeHtml(alert.snarkyQuote) +
      '」</p>' +
      '</div>' +
      '<div style="margin-top:16px;">' +
      '<span class="field-label" style="color:var(--ink-muted);">切換任務狀態</span>' +
      '<div class="status-segment" style="margin-top:6px;">' +
      statusButtons +
      '</div>' +
      '</div>' +
      (task.note
        ? '<div class="preview-box" style="margin-top:14px;">' +
          '<div class="field-label" style="color:var(--ink-muted);">備註</div>' +
          '<p style="margin-top:4px;font-size:0.875rem;">' +
          escapeHtml(task.note) +
          '</p></div>'
        : '') +
      '<div style="margin-top:18px;">' +
      '<div class="field-label" style="color:var(--ink-muted);">逆向排程時間軸（修改截止日將自動重算）</div>' +
      '<div class="timeline-list">' +
      timelineHtml +
      '</div>' +
      '</div>' +
      '<div class="modal-footer-actions" style="justify-content:space-between;">' +
      '<div style="display:flex;gap:8px;">' +
      deleteHtml +
      '</div>' +
      '<button type="button" class="btn-secondary" data-edit-task="' +
      escapeHtml(task.id) +
      '">編輯任務</button>' +
      '</div>';
  }

  function renderFormPreview() {
    var dateInput = document.getElementById('task-date-input');
    var timeInput = document.getElementById('task-time-input');
    var titleInput = document.getElementById('task-title-input');
    var warningBox = document.getElementById('form-immediate-warning');
    var previewBox = document.getElementById('form-schedule-preview');
    if (!dateInput || !previewBox || !warningBox) return;

    var deadlineDate = dateInput.value;
    var deadlineTime = (timeInput && timeInput.value) || '23:59';
    var todayStr = getTodayStr(new Date());

    document.querySelectorAll('[data-form-status]').forEach(function (btn) {
      var opt = btn.getAttribute('data-form-status');
      btn.className =
        'status-seg-btn ' +
        (state.formStatus === opt
          ? opt === 'completed'
            ? 'active-completed'
            : opt === 'in_progress'
              ? 'active-in-progress'
              : 'active-not-started'
          : '');
    });

    if (!deadlineDate) {
      warningBox.classList.add('hidden');
      previewBox.innerHTML = '';
      return;
    }

    var dummyTask = {
      id: 'preview',
      title: (titleInput && titleInput.value.trim()) || '這項任務',
      deadlineDate: deadlineDate,
      deadlineTime: deadlineTime,
      status: state.formStatus,
      completed: state.formStatus === 'completed',
    };
    var alert = evaluateTaskSurvival(dummyTask, new Date(), 0);
    if (alert.isImmediateWarning) {
      warningBox.className = 'preview-box tone-urgent';
      warningBox.innerHTML =
        '<strong style="font-size:0.78rem;">即時警報：' +
        escapeHtml(alert.headline) +
        '</strong>' +
        '<p style="margin-top:3px;font-size:0.75rem;">' +
        escapeHtml(alert.snarkyQuote) +
        '</p>';
    } else {
      warningBox.classList.add('hidden');
    }

    var itemsHtml = MILESTONE_ORDER.map(function (type) {
      var meta = MILESTONE_META[type];
      var d = addDays(deadlineDate, meta.offsetDays);
      var diff = diffCalendarDays(d, todayStr);
      var statusText =
        diff < 0
          ? '已過期（立即補救）'
          : diff === 0
            ? '就是今天'
            : diff + ' 天後';

      return (
        '<div class="preview-item ' +
        meta.toneClass +
        '">' +
        '<span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;">' +
        '<span class="dot ' +
        meta.dotClass +
        '"></span>' +
        meta.label +
        '</span>' +
        '<div class="mono-tabular" style="text-align:right;">' +
        '<div style="font-weight:700;">' +
        escapeHtml(formatDisplayDate(d).slice(5)) +
        '</div>' +
        '<div style="font-size:10px;opacity:0.8;">' +
        statusText +
        '</div>' +
        '</div>' +
        '</div>'
      );
    }).join('');

    previewBox.innerHTML =
      '<div class="field-label">自動逆向排程預覽</div>' +
      '<div class="preview-grid">' +
      itemsHtml +
      '</div>';
  }

  function renderRulesModal() {
    var list = document.getElementById('rules-modal-list');
    if (!list) return;
    list.innerHTML = MILESTONE_ORDER.map(function (type) {
      var meta = MILESTONE_META[type];
      return (
        '<div class="rule-card">' +
        '<span class="rule-badge ' +
        meta.toneClass +
        '">' +
        meta.offsetText +
        '</span>' +
        '<div>' +
        '<div style="font-size:0.875rem;font-weight:700;">' +
        meta.label +
        ' <span style="font-size:0.75rem;font-weight:500;color:var(--ink-muted);">· ' +
        (meta.offsetDays === 0
          ? '截止當天'
          : '截止前 ' + Math.abs(meta.offsetDays) + ' 天') +
        '</span></div>' +
        '<p style="margin-top:2px;font-size:0.75rem;color:var(--ink-muted);">' +
        meta.description +
        ' ' +
        meta.wittyNote +
        '</p>' +
        '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderAll() {
    var now = new Date();
    var todayLabel = document.getElementById('today-label');
    if (todayLabel) todayLabel.textContent = getTodayStr(now);
    renderDashboard(now);
    renderImmediateAlerts(now);
    renderNotifications(now);
    renderCalendar(now);
    renderUpcomingPanel(now);
    renderDetailModal(now);
  }

  /* ---------- Modal Helpers ---------- */
  function openTaskForm(editingTask, prefillDate) {
    var modal = document.getElementById('task-form-modal');
    var titleEl = document.getElementById('task-form-title');
    var subEl = document.getElementById('task-form-subtitle');
    var submitBtn = document.getElementById('task-form-submit-btn');
    var nameInput = document.getElementById('task-title-input');
    var dateInput = document.getElementById('task-date-input');
    var timeInput = document.getElementById('task-time-input');
    var noteInput = document.getElementById('task-note-input');
    var errEl = document.getElementById('form-error-msg');
    if (!modal) return;

    errEl.classList.add('hidden');
    if (editingTask) {
      state.editingTaskId = editingTask.id;
      state.formStatus = editingTask.status;
      titleEl.textContent = '編輯任務與死線';
      subEl.textContent = '修改截止日期後，系統會自動重算所有逆向排程提醒日。';
      submitBtn.textContent = '儲存修改';
      nameInput.value = editingTask.title;
      dateInput.value = editingTask.deadlineDate;
      timeInput.value = editingTask.deadlineTime || '23:59';
      noteInput.value = editingTask.note || '';
    } else {
      state.editingTaskId = null;
      state.formStatus = 'not_started';
      titleEl.textContent = '新增求生任務';
      subEl.textContent = '只需填入截止時間，系統會自動幫你倒推強制動工日與各級警報。';
      submitBtn.textContent = '建立任務與排程';
      nameInput.value = '';
      dateInput.value = prefillDate || addDays(getTodayStr(new Date()), 7);
      timeInput.value = '23:59';
      noteInput.value = '';
    }

    renderFormPreview();
    modal.classList.remove('hidden');
    nameInput.focus();
  }

  function closeModal(modalId) {
    var modal = document.getElementById(modalId);
    if (modal) modal.classList.add('hidden');
    if (modalId === 'task-detail-modal') {
      state.detailTaskId = null;
      state.confirmDeleteDetail = false;
    }
    if (modalId === 'task-form-modal') {
      state.editingTaskId = null;
    }
  }

  function updateTaskStatus(taskId, nextStatus) {
    var nowIso = new Date().toISOString();
    state.tasks = state.tasks.map(function (t) {
      if (t.id !== taskId) return t;
      return Object.assign({}, t, {
        status: nextStatus,
        completed: nextStatus === 'completed',
        updatedAt: nowIso,
      });
    });
    if (nextStatus === 'completed' && state.justTriggeredTaskId === taskId) {
      state.justTriggeredTaskId = null;
    }
    saveTasks(state.tasks);
    renderAll();
  }

  function deleteTask(taskId) {
    state.tasks = state.tasks.filter(function (t) {
      return t.id !== taskId;
    });
    if (state.detailTaskId === taskId) state.detailTaskId = null;
    if (state.justTriggeredTaskId === taskId) state.justTriggeredTaskId = null;
    state.confirmDeleteListId = null;
    state.confirmDeleteDetail = false;
    saveTasks(state.tasks);
    renderAll();
  }

  /* ---------- Event Binding ---------- */
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!(target instanceof Element)) return;

    var closeModalBtn = target.closest('[data-close-modal]');
    if (closeModalBtn) {
      closeModal(closeModalBtn.getAttribute('data-close-modal'));
      return;
    }

    if (target.classList.contains('modal-backdrop') && target.id) {
      closeModal(target.id);
      return;
    }

    var scrollBtn = target.closest('[data-scroll]');
    if (scrollBtn) {
      var section = document.getElementById(scrollBtn.getAttribute('data-scroll'));
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (
      target.closest('#open-new-task-top') ||
      target.closest('#btn-panel-add') ||
      target.closest('#btn-empty-add')
    ) {
      openTaskForm(null, undefined);
      return;
    }

    if (
      target.closest('#open-rules-desktop') ||
      target.closest('#open-rules-mobile') ||
      target.closest('#open-rules-footer')
    ) {
      document.getElementById('rules-modal').classList.remove('hidden');
      return;
    }

    var addDateBtn = target.closest('[data-add-date]');
    if (addDateBtn) {
      openTaskForm(null, addDateBtn.getAttribute('data-add-date'));
      return;
    }

    var editBtn = target.closest('[data-edit-task]');
    if (editBtn) {
      var editTask = getTaskById(editBtn.getAttribute('data-edit-task'));
      closeModal('task-detail-modal');
      if (editTask) openTaskForm(editTask);
      return;
    }

    var detailBtn = target.closest('[data-open-detail]');
    if (detailBtn) {
      var readId = detailBtn.getAttribute('data-mark-read');
      if (readId && state.readAlertIds.indexOf(readId) === -1) {
        state.readAlertIds.push(readId);
        saveReadIds(state.readAlertIds);
      }
      var selDate = detailBtn.getAttribute('data-select-date');
      if (selDate) state.selectedDate = selDate;
      state.detailTaskId = detailBtn.getAttribute('data-open-detail');
      state.confirmDeleteDetail = false;
      renderAll();
      return;
    }

    var statusBtn = target.closest('[data-set-status]');
    if (statusBtn) {
      var parts = statusBtn.getAttribute('data-set-status').split(':');
      updateTaskStatus(parts[0], parts[1]);
      return;
    }

    var formStatusBtn = target.closest('[data-form-status]');
    if (formStatusBtn) {
      state.formStatus = formStatusBtn.getAttribute('data-form-status');
      renderFormPreview();
      return;
    }

    if (target.closest('#cal-prev-btn')) {
      if (state.monthIndex === 0) {
        state.year -= 1;
        state.monthIndex = 11;
      } else {
        state.monthIndex -= 1;
      }
      renderCalendar(new Date());
      return;
    }

    if (target.closest('#cal-next-btn')) {
      if (state.monthIndex === 11) {
        state.year += 1;
        state.monthIndex = 0;
      } else {
        state.monthIndex += 1;
      }
      renderCalendar(new Date());
      return;
    }

    if (target.closest('#cal-today-btn')) {
      var n = new Date();
      state.year = n.getFullYear();
      state.monthIndex = n.getMonth();
      state.selectedDate = getTodayStr(n);
      renderCalendar(n);
      return;
    }

    var calFilterBtn = target.closest('[data-cal-filter]');
    if (calFilterBtn) {
      state.activeTypeFilter = calFilterBtn.getAttribute('data-cal-filter');
      renderCalendar(new Date());
      return;
    }

    var selectDateEl = target.closest('[data-select-date]');
    if (selectDateEl) {
      state.selectedDate = selectDateEl.getAttribute('data-select-date');
      renderCalendar(new Date());
      return;
    }

    var tabBtn = target.closest('[data-status-tab]');
    if (tabBtn) {
      state.taskStatusFilter = tabBtn.getAttribute('data-status-tab');
      renderUpcomingPanel(new Date());
      return;
    }

    var askDelList = target.closest('[data-ask-delete-list]');
    if (askDelList) {
      state.confirmDeleteListId = askDelList.getAttribute('data-ask-delete-list');
      renderUpcomingPanel(new Date());
      return;
    }

    if (target.closest('#cancel-delete-list')) {
      state.confirmDeleteListId = null;
      renderUpcomingPanel(new Date());
      return;
    }

    var confirmDelList = target.closest('[data-confirm-delete-list]');
    if (confirmDelList) {
      deleteTask(confirmDelList.getAttribute('data-confirm-delete-list'));
      return;
    }

    if (target.closest('#ask-delete-detail')) {
      state.confirmDeleteDetail = true;
      renderDetailModal(new Date());
      return;
    }

    if (target.closest('#cancel-delete-detail')) {
      state.confirmDeleteDetail = false;
      renderDetailModal(new Date());
      return;
    }

    var confirmDelDetail = target.closest('[data-confirm-delete-detail]');
    if (confirmDelDetail) {
      deleteTask(confirmDelDetail.getAttribute('data-confirm-delete-detail'));
      return;
    }

    if (target.closest('#dismiss-just-triggered')) {
      state.justTriggeredTaskId = null;
      renderImmediateAlerts(new Date());
      return;
    }

    if (target.closest('#btn-load-starter')) {
      var starter = createStarterTasks(new Date());
      starter.forEach(function (t) {
        state.quoteSeeds[t.id] = Math.floor(Math.random() * 100);
      });
      state.tasks = starter;
      saveTasks(state.tasks);
      renderAll();
      return;
    }

    if (target.closest('#btn-toggle-notif-expand')) {
      state.notifExpanded = !state.notifExpanded;
      renderNotifications(new Date());
      return;
    }

    if (target.closest('#btn-show-read-alerts')) {
      state.showReadAlerts = true;
      renderNotifications(new Date());
      return;
    }

    if (target.closest('#btn-mark-all-read')) {
      var alertsNow = getAttentionNotifications(
        state.tasks,
        new Date(),
        state.quoteSeeds
      );
      alertsNow.forEach(function (a) {
        if (state.readAlertIds.indexOf(a.id) === -1) {
          state.readAlertIds.push(a.id);
        }
      });
      saveReadIds(state.readAlertIds);
      renderNotifications(new Date());
      return;
    }

    var markOneBtn = target.closest('[data-mark-read-only]');
    if (markOneBtn) {
      var oneId = markOneBtn.getAttribute('data-mark-read-only');
      if (state.readAlertIds.indexOf(oneId) === -1) {
        state.readAlertIds.push(oneId);
        saveReadIds(state.readAlertIds);
      }
      renderNotifications(new Date());
      return;
    }

    if (target.closest('#btn-refresh-quotes')) {
      state.tasks.forEach(function (t) {
        state.quoteSeeds[t.id] = (state.quoteSeeds[t.id] || 0) + 1;
      });
      renderAll();
      return;
    }

    if (target.closest('#btn-request-notif')) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        window.Notification.requestPermission().then(function (perm) {
          if (perm === 'granted') {
            var activeAlerts = getAttentionNotifications(
              state.tasks,
              new Date(),
              state.quoteSeeds
            );
            if (activeAlerts.length > 0) {
              var top = activeAlerts[0];
              sendBrowserNotification(
                'Deadline or Dead · ' + top.alert.label,
                top.task.title + '：' + top.alert.snarkyQuote,
                'perm-granted'
              );
            } else {
              sendBrowserNotification(
                'Deadline or Dead 通知已啟用',
                '以後拖延接近死線時，系統會準時在桌面提醒你。',
                'perm-granted'
              );
            }
          }
          renderNotifications(new Date());
        });
      }
      return;
    }

    if (target.closest('#btn-test-notif')) {
      var currentAlerts = getAttentionNotifications(
        state.tasks,
        new Date(),
        state.quoteSeeds
      );
      if (currentAlerts.length > 0) {
        var first = currentAlerts[0];
        sendBrowserNotification(
          '測試警報 · ' + first.alert.label,
          first.task.title + '：' + first.alert.snarkyQuote
        );
      } else {
        sendBrowserNotification(
          'Deadline or Dead 通知測試',
          '目前沒有七天內的緊急任務，難得這麼清閒，繼續保持！'
        );
      }
      return;
    }
  });

  document.addEventListener('input', function (e) {
    var target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'task-search-input') {
      state.searchQuery = target.value;
      var caretPos = target.selectionStart;
      renderUpcomingPanel(new Date());
      var restored = document.getElementById('task-search-input');
      if (restored) {
        restored.focus();
        if (caretPos !== null) restored.setSelectionRange(caretPos, caretPos);
      }
      return;
    }
    if (
      target.id === 'task-title-input' ||
      target.id === 'task-date-input' ||
      target.id === 'task-time-input'
    ) {
      document.getElementById('form-error-msg').classList.add('hidden');
      renderFormPreview();
    }
  });

  document.getElementById('task-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = document.getElementById('task-title-input').value.trim();
    var deadlineDate = document.getElementById('task-date-input').value;
    var deadlineTime = document.getElementById('task-time-input').value;
    var note = document.getElementById('task-note-input').value.trim();
    var errEl = document.getElementById('form-error-msg');

    if (!title) {
      errEl.textContent = '請先輸入任務名稱，總要知道自己要趕哪一份報告吧。';
      errEl.classList.remove('hidden');
      return;
    }
    if (!deadlineDate) {
      errEl.textContent = '請選擇截止日期。';
      errEl.classList.remove('hidden');
      return;
    }
    if (!deadlineTime) {
      errEl.textContent = '請選擇截止時間。';
      errEl.classList.remove('hidden');
      return;
    }

    var now = new Date();
    var nowIso = now.toISOString();
    var isCompleted = state.formStatus === 'completed';

    if (state.editingTaskId) {
      var existing = getTaskById(state.editingTaskId);
      if (existing) {
        var updated = Object.assign({}, existing, {
          title: title,
          deadlineDate: deadlineDate,
          deadlineTime: deadlineTime,
          note: note,
          status: state.formStatus,
          completed: isCompleted,
          updatedAt: nowIso,
        });
        state.tasks = state.tasks.map(function (t) {
          return t.id === existing.id ? updated : t;
        });
        var editAlert = evaluateTaskSurvival(
          updated,
          now,
          state.quoteSeeds[updated.id] || 0
        );
        state.justTriggeredTaskId = editAlert.isImmediateWarning ? updated.id : null;
        if (editAlert.isImmediateWarning) {
          sendBrowserNotification(
            'Deadline or Dead · ' + editAlert.label,
            updated.title + '：' + editAlert.snarkyQuote,
            updated.id + ':' + editAlert.level
          );
        }
      }
    } else {
      var newId =
        'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      var seed = Math.floor(Math.random() * 100);
      var created = {
        id: newId,
        title: title,
        deadlineDate: deadlineDate,
        deadlineTime: deadlineTime,
        note: note,
        status: state.formStatus,
        completed: isCompleted,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.quoteSeeds[newId] = seed;
      state.tasks.push(created);
      var newAlert = evaluateTaskSurvival(created, now, seed);
      state.justTriggeredTaskId = newAlert.isImmediateWarning ? newId : null;
      if (newAlert.isImmediateWarning) {
        sendBrowserNotification(
          'Deadline or Dead · ' + newAlert.label,
          created.title + '：' + newAlert.snarkyQuote,
          newId + ':' + newAlert.level
        );
      }
    }

    var targetDate = parseLocalDate(deadlineDate);
    state.year = targetDate.getFullYear();
    state.monthIndex = targetDate.getMonth();
    state.selectedDate = deadlineDate;
    saveTasks(state.tasks);
    closeModal('task-form-modal');
    renderAll();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeModal('task-form-modal');
      closeModal('task-detail-modal');
      closeModal('rules-modal');
    }
  });

  /* ---------- Init & 1-Second Live Clock ---------- */
  renderRulesModal();
  renderAll();
  checkAndNotifyOnLoad();

  var lastNearestId = computeDashboardStats(state.tasks, new Date()).nearestTask;
  lastNearestId = lastNearestId ? lastNearestId.id : null;

  window.setInterval(function () {
    var now = new Date();
    var stats = computeDashboardStats(state.tasks, now);
    var currentNearestId = stats.nearestTask ? stats.nearestTask.id : null;

    if (currentNearestId !== lastNearestId || now.getSeconds() === 0) {
      lastNearestId = currentNearestId;
      renderDashboard(now);
      renderImmediateAlerts(now);
      renderNotifications(now);
      renderUpcomingPanel(now);
    } else {
      var clockEl = document.getElementById('live-countdown-clock');
      if (clockEl && stats.nearestCountdown) {
        clockEl.textContent = formatCountdownLabel(stats.nearestCountdown);
      } else {
        renderDashboard(now);
      }
    }

    var detailClock = document.getElementById('detail-live-countdown');
    if (detailClock && state.detailTaskId) {
      var detailTask = getTaskById(state.detailTaskId);
      if (
        detailTask &&
        detailTask.status !== 'completed' &&
        !isDeadlinePassed(detailTask.deadlineDate, detailTask.deadlineTime, now)
      ) {
        detailClock.textContent =
          '剩餘 ' +
          formatCountdownLabel(
            getCountdownBreakdown(
              detailTask.deadlineDate,
              detailTask.deadlineTime,
              now
            )
          );
      } else {
        renderDetailModal(now);
      }
    }
  }, 1000);
})();
