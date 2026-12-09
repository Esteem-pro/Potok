// js/01-utils.js
// Утилиты, константы и нормализация v2-схемы Firebase RTDB

var Ctx = React.createContext(null);
var useCtx = function() { return React.useContext(Ctx); };
var cmix = function(c,p) { return 'color-mix(in srgb, ' + c + ' ' + p + '%, transparent)'; };

// Версия схемы и пути Firebase RTDB
var SCHEMA_VERSION = 2;
var FB_ROOT_V2 = 'potok_v2';
var FB_ROOT_LEGACY = 'potok';

// Даты
var DAY = 864e5;
var today = function() { var d=new Date(); d.setHours(0,0,0,0); return d; };
var addDays = function(n) { var d=today(); d.setDate(d.getDate()+n); return d; };
var pdate = function(s) {
  if(!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return today();
  var parts=s.split('-').map(Number);
  return new Date(parts[0],parts[1]-1,parts[2]);
};
var iso = function(d) { return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
var fmt = function(d) { return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(d).replace('.',''); };
var fmtL = function(d) { return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(d); };
var fmtT = function(ts) { return new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'}).format(new Date(ts)); };
var daysLeft = function(s) { return Math.round((pdate(s)-today())/DAY); };
var fmtDur = function(s) {
  s=Math.max(0,Math.floor(s));
  var h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=s%60;
  return h>0?h+':'+String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0'):m+':'+String(ss).padStart(2,'0');
};
var elapsed = function(t,now) { return t.time ? t.time.s + (t.time.run ? Math.floor((now-t.time.run)/1000) : 0) : 0; };
var generateId = function() { return Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,10); };
var nextTaskId = function() { return Date.now()*1000 + Math.floor(Math.random()*1000); };
var formatDate = function(ts) { return new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit'}).format(new Date(ts)); };

// Безопасные ключи и генераторы ID коллекций для Firebase RTDB
var fbSafeKey = function(s) { return String(s).replace(/[.#$\[\]\/]/g, '_'); };
var fbTaskKey = function(id) { return 't_' + fbSafeKey(id); };
var newSubId = function() { return 's_' + generateId(); };
var newComId = function() { return 'c_' + generateId(); };
var newAttId = function() { return 'a_' + generateId(); };
var newLogId = function() { return 'e_' + generateId(); };

var fbClean = function(v) {
  if(v === undefined) return null;
  if(v === null || typeof v !== 'object') return v;
  if(Array.isArray(v)) return v.map(fbClean);
  var out = {};
  Object.keys(v).forEach(function(k) {
    if(v[k] !== undefined) out[k] = fbClean(v[k]);
  });
  return out;
};

// Доски и статусы
var BOARD_COLS = {
  main:[
    {id:'backlog', t:'Бэклог', c:'#98A29B'},
    {id:'progress',t:'В работе', c:'#2E6BFF'},
    {id:'review', t:'На согласовании', c:'#FF8A00'},
    {id:'done', t:'Готово', c:'#0FA36B'},
  ],
  photo:[
    {id:'p_future',t:'Съёмки на будущее', c:'#0EA5C6'},
    {id:'p_shoot', t:'В процессе съёмки', c:'#F0447E'},
    {id:'p_queue', t:'В очереди на обработку', c:'#98A29B'},
    {id:'p_edit', t:'В обработке', c:'#FF8A00'},
    {id:'p_done', t:'Готово', c:'#0FA36B'},
  ],
  video:[
    {id:'v_future',t:'Съёмки на будущее', c:'#0EA5C6'},
    {id:'v_shoot', t:'В процессе съёмки', c:'#F0447E'},
    {id:'v_queue', t:'В очереди на обработку', c:'#98A29B'},
    {id:'v_edit', t:'В обработке', c:'#FF8A00'},
    {id:'v_done', t:'Готово', c:'#0FA36B'},
  ],
};
var BOARDS = {
  main: {title:'Основная', short:'Доска', bc:'#2E6BFF', soft:'#E0E9FF', text:'#1E4FD6'},
  photo:{title:'Фото', short:'Фото', bc:'#F0447E', soft:'#FCE0EB', text:'#A81448'},
  video:{title:'Видео', short:'Видео', bc:'#8B5CF6', soft:'#ECE4FD', text:'#6A34E0'},
};
var colsOf = function(b) { return BOARD_COLS[b||'main']||BOARD_COLS.main; };
var doneCol = function(b) { var cs=colsOf(b); return cs[cs.length-1].id; };
var isDone = function(t) { return t.col===doneCol(t.board||'main'); };
var colMeta = function(t) { return colsOf(t.board||'main').find(function(c){return c.id===t.col;})||{t:'?',c:'#98A29B'}; };

var DAY_BUCKETS = [
  {id:'over', t:'Просрочено', c:'#E5484D'},
  {id:'today', t:'Сегодня', c:'#FF5A2D'},
  {id:'tomorrow',t:'Завтра', c:'#E8930C'},
  {id:'week', t:'Эта неделя', c:'#2E6BFF'},
  {id:'later', t:'Позже', c:'#98A29B'},
  {id:'done', t:'Готово', c:'#0FA36B'},
];
var bucketOf = function(t) {
  if(isDone(t)) return 'done';
  var dl=daysLeft(t.due);
  if(dl<0) return 'over';
  if(dl===0) return 'today';
  if(dl===1) return 'tomorrow';
  if(dl<=7) return 'week';
  return 'later';
};

// Приоритеты
var PR = {
  high:{label:'высокий', arrow:'▲', c:'#E5484D'},
  mid: {label:'средний', arrow:'●', c:'#E8930C'},
  low: {label:'низкий', arrow:'▽', c:'#5BA26B'},
};
var PRW = {high:3, mid:2, low:1};

// Повторы
var REPEAT = {
  none: {l:'Без повтора'},
  daily: {l:'Каждый день', short:'день', d:1},
  weekly: {l:'Каждую неделю', short:'нед', d:7},
  biweekly:{l:'Раз в 2 недели', short:'2 нед',d:14},
  monthly: {l:'Каждый месяц', short:'мес', m:1},
};
var nextDue = function(dueISO,kind) {
  var r=REPEAT[kind]; if(!r) return dueISO;
  var nd=pdate(dueISO);
  var step=function(){ if(r.m) nd.setMonth(nd.getMonth()+1); else nd.setDate(nd.getDate()+r.d); };
  step(); while(nd<=today()) step();
  return iso(nd);
};

// Месяцы и дни недели
var MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
var DOW = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
var DUE_OPTS = [['all','Все даты'],['today','Сегодня'],['soon','Ближайшие 3 дня'],['week','Эта неделя'],['over','Просрочено']];

// Настройки видимости карточки
var DEFAULT_CARD_FIELDS = {
  channel:true, assignee:true, priority:true, due:true, subtasks:true,
  comments:true, timer:true, types:true, project:true, desc:true, photos:true
};

// Persistence (только локальные настройки UI и кэш для офлайн-режима)
var LS_KEY = 'potok-mk-v3';
var loadState = function(){
  try{
    var raw = localStorage.getItem(LS_KEY);
    if(!raw) return null;
    var p = JSON.parse(raw);
    if(!p || typeof p !== 'object') return null;
    return p;
  }catch(e){ return null; }
};

// Нормализация коллекций задачи (поддержка и старых массивов, и v2-карт по ID)
var normSubtasks = function(t) {
  var src = (t && t.subtasks && typeof t.subtasks === 'object') ? t.subtasks : (t && t.sub);
  if(!src) return [];
  var arr = [];
  if(Array.isArray(src)) {
    src.forEach(function(s, i) {
      if(!s || typeof s !== 'object') return;
      arr.push({
        id: fbSafeKey(s.id || ('s_leg_' + i)),
        t: String(s.t || ''),
        done: !!s.done,
        order: typeof s.order === 'number' ? s.order : i,
        createdAt: typeof s.createdAt === 'number' ? s.createdAt : i
      });
    });
  } else if(typeof src === 'object') {
    Object.keys(src).forEach(function(k, i) {
      var s = src[k];
      if(!s || typeof s !== 'object') return;
      arr.push({
        id: fbSafeKey(s.id || k),
        t: String(s.t || ''),
        done: !!s.done,
        order: typeof s.order === 'number' ? s.order : i,
        createdAt: typeof s.createdAt === 'number' ? s.createdAt : i
      });
    });
  }
  return arr.sort(function(a, b) {
    return (a.order - b.order) || (a.createdAt - b.createdAt) || String(a.id).localeCompare(String(b.id));
  });
};

var normComments = function(t) {
  var src = (t && t.comments && typeof t.comments === 'object') ? t.comments : (t && t.coms);
  if(!src) return [];
  var arr = [];
  if(Array.isArray(src)) {
    src.forEach(function(c, i) {
      if(!c || typeof c !== 'object') return;
      var ts = typeof c.ts === 'number' ? c.ts : 0;
      arr.push({
        id: fbSafeKey(c.id || ('c_leg_' + ts + '_' + i)),
        who: c.who || '',
        ts: ts,
        text: String(c.text || '')
      });
    });
  } else if(typeof src === 'object') {
    Object.keys(src).forEach(function(k) {
      var c = src[k];
      if(!c || typeof c !== 'object') return;
      arr.push({
        id: fbSafeKey(c.id || k),
        who: c.who || '',
        ts: typeof c.ts === 'number' ? c.ts : 0,
        text: String(c.text || '')
      });
    });
  }
  return arr.sort(function(a, b) {
    return (a.ts - b.ts) || String(a.id).localeCompare(String(b.id));
  });
};

var normAttachments = function(t) {
  var src = t && t.attachments;
  if(!src) return [];
  var arr = [];
  if(Array.isArray(src)) {
    src.forEach(function(a, i) {
      if(!a || typeof a !== 'object') return;
      var ts = typeof a.ts === 'number' ? a.ts : 0;
      arr.push({
        id: fbSafeKey(a.id || ('a_leg_' + ts + '_' + i)),
        name: String(a.name || 'photo.jpg'),
        ts: ts,
        provider: a.provider || 'base64',
        thumb: a.thumb || null,
        full: a.full || null,
        link: a.link || null
      });
    });
  } else if(typeof src === 'object') {
    Object.keys(src).forEach(function(k) {
      var a = src[k];
      if(!a || typeof a !== 'object') return;
      arr.push({
        id: fbSafeKey(a.id || k),
        name: String(a.name || 'photo.jpg'),
        ts: typeof a.ts === 'number' ? a.ts : 0,
        provider: a.provider || 'base64',
        thumb: a.thumb || null,
        full: a.full || null,
        link: a.link || null
      });
    });
  }
  return arr.sort(function(a, b) {
    return (a.ts - b.ts) || String(a.id).localeCompare(String(b.id));
  });
};

var normTypes = function(t) {
  var seen = {}, out = [];
  if(t && t.typesMap && typeof t.typesMap === 'object' && !Array.isArray(t.typesMap)) {
    Object.keys(t.typesMap).forEach(function(k) {
      if(t.typesMap[k] && !seen[k]) { seen[k] = 1; out.push(k); }
    });
    return out;
  }
  if(t && Array.isArray(t.types)) {
    t.types.forEach(function(k) {
      if(k && !seen[k]) { seen[k] = 1; out.push(String(k)); }
    });
    return out;
  }
  if(t && t.types && typeof t.types === 'object') {
    Object.keys(t.types).forEach(function(k) {
      if(t.types[k] && !seen[k]) { seen[k] = 1; out.push(k); }
    });
  }
  return out;
};

var normTask = function(t, keepRunning){
  if(!t || typeof t !== 'object') return null;
  var b = BOARDS[t.board] ? t.board : 'main';
  var col = t.col;
  if(!colsOf(b).some(function(c){return c.id===col;})) col = colsOf(b)[0].id;
  var time = t.time || null;
  if(keepRunning !== true && time && time.run){
    time = {
      s: (time.s||0) + Math.min(Math.max(0, Math.round((Date.now()-time.run)/1000)), 7200),
      run: null,
      who: time.who || null
    };
  }
  return {
    id: t.id,
    board: b,
    col: col,
    prevCol: t.prevCol || null,
    title: typeof t.title === 'string' ? t.title : '',
    desc: typeof t.desc === 'string' ? t.desc : '',
    ch: t.ch || null,
    who: t.who || null,
    pr: PR[t.pr] ? t.pr : 'mid',
    due: (t.due && /^\d{4}-\d{2}-\d{2}$/.test(t.due)) ? t.due : iso(today()),
    sub: normSubtasks(t),
    coms: normComments(t),
    types: normTypes(t),
    attachments: normAttachments(t),
    repeat: REPEAT[t.repeat] ? t.repeat : 'none',
    time: time,
    project: t.project || null,
    pinned: !!t.pinned,
    fav: !!t.fav,
    createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
    updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : Date.now(),
    repeatSpawned: (t.repeatSpawned && typeof t.repeatSpawned === 'object') ? t.repeatSpawned : null,
    deletedAt: t.deletedAt || null
  };
};

// Сериализация задачи в v2-структуру Firebase (коллекции хранятся картами по ID)
var taskToFirebase = function(raw) {
  var t = normTask(raw, true);
  var subtasks = {};
  t.sub.forEach(function(s, i) {
    var sid = fbSafeKey(s.id || newSubId());
    subtasks[sid] = {
      id: sid,
      t: String(s.t || ''),
      done: !!s.done,
      order: typeof s.order === 'number' ? s.order : i,
      createdAt: typeof s.createdAt === 'number' ? s.createdAt : Date.now()
    };
  });
  var comments = {};
  t.coms.forEach(function(c) {
    var cid = fbSafeKey(c.id || newComId());
    comments[cid] = {
      id: cid,
      who: c.who || '',
      ts: typeof c.ts === 'number' ? c.ts : Date.now(),
      text: String(c.text || '')
    };
  });
  var attachments = {};
  t.attachments.forEach(function(a) {
    var aid = fbSafeKey(a.id || newAttId());
    attachments[aid] = {
      id: aid,
      name: String(a.name || 'photo.jpg'),
      ts: typeof a.ts === 'number' ? a.ts : Date.now(),
      provider: a.provider || 'base64',
      thumb: a.thumb || null,
      full: a.full || null,
      link: a.link || null
    };
  });
  var typesMap = {};
  t.types.forEach(function(tid) {
    if(tid) typesMap[fbSafeKey(tid)] = true;
  });
  var out = {
    id: t.id,
    board: t.board,
    col: t.col,
    prevCol: t.prevCol || null,
    title: t.title,
    desc: t.desc,
    ch: t.ch || null,
    who: t.who || null,
    pr: t.pr,
    due: t.due,
    repeat: t.repeat,
    time: t.time ? fbClean(t.time) : null,
    project: t.project || null,
    pinned: !!t.pinned,
    fav: !!t.fav,
    createdAt: t.createdAt,
    updatedAt: Date.now()
  };
  if(t.repeatSpawned && Object.keys(t.repeatSpawned).length) out.repeatSpawned = fbClean(t.repeatSpawned);
  if(Object.keys(subtasks).length) out.subtasks = subtasks;
  if(Object.keys(comments).length) out.comments = comments;
  if(Object.keys(attachments).length) out.attachments = attachments;
  if(Object.keys(typesMap).length) out.typesMap = typesMap;
  return out;
};

// Построение точечного multi-path diff между двумя версиями задачи
var TASK_SCALAR_FIELDS = ['board','col','prevCol','title','desc','ch','who','pr','due','repeat','project','pinned','fav'];

var diffTaskToFbUpdates = function(taskId, prev, cur) {
  var base = 'tasks/' + fbTaskKey(taskId) + '/';
  var updates = {};
  var changedScalars = {};
  var hasChanges = false;

  TASK_SCALAR_FIELDS.forEach(function(k) {
    var pv = prev ? (prev[k] === undefined ? null : prev[k]) : null;
    var cv = cur[k] === undefined ? null : cur[k];
    if(pv !== cv) {
      updates[base + k] = fbClean(cv);
      changedScalars[k] = cv;
      hasChanges = true;
    }
  });

  // Подзадачи по ID
  var prevSubMap = {}, curSubMap = {};
  (prev && prev.sub || []).forEach(function(s) { prevSubMap[s.id] = s; });
  (cur.sub || []).forEach(function(s, i) { curSubMap[s.id] = Object.assign({order:i}, s); });
  var subDiff = { added: [], updated: {}, removed: [] };

  Object.keys(curSubMap).forEach(function(id) {
    var cs = curSubMap[id], ps = prevSubMap[id];
    var sk = fbSafeKey(id);
    if(!ps) {
      updates[base + 'subtasks/' + sk] = fbClean(cs);
      subDiff.added.push(cs);
      hasChanges = true;
    } else {
      var patch = {};
      if(ps.t !== cs.t) { updates[base + 'subtasks/' + sk + '/t'] = cs.t; patch.t = cs.t; hasChanges = true; }
      if(!!ps.done !== !!cs.done) { updates[base + 'subtasks/' + sk + '/done'] = !!cs.done; patch.done = !!cs.done; hasChanges = true; }
      if(ps.order !== cs.order) { updates[base + 'subtasks/' + sk + '/order'] = cs.order; patch.order = cs.order; hasChanges = true; }
      if(Object.keys(patch).length) subDiff.updated[id] = patch;
    }
  });
  Object.keys(prevSubMap).forEach(function(id) {
    if(!curSubMap[id]) {
      updates[base + 'subtasks/' + fbSafeKey(id)] = null;
      subDiff.removed.push(id);
      hasChanges = true;
    }
  });

  // Комментарии по ID
  var prevComMap = {}, curComMap = {};
  (prev && prev.coms || []).forEach(function(c) { prevComMap[c.id] = c; });
  (cur.coms || []).forEach(function(c) { curComMap[c.id] = c; });
  var comDiff = { added: [], removed: [] };

  Object.keys(curComMap).forEach(function(id) {
    if(!prevComMap[id]) {
      updates[base + 'comments/' + fbSafeKey(id)] = fbClean(curComMap[id]);
      comDiff.added.push(curComMap[id]);
      hasChanges = true;
    }
  });
  Object.keys(prevComMap).forEach(function(id) {
    if(!curComMap[id]) {
      updates[base + 'comments/' + fbSafeKey(id)] = null;
      comDiff.removed.push(id);
      hasChanges = true;
    }
  });

  // Вложения по ID
  var prevAttMap = {}, curAttMap = {};
  (prev && prev.attachments || []).forEach(function(a) { prevAttMap[a.id] = a; });
  (cur.attachments || []).forEach(function(a) { curAttMap[a.id] = a; });
  var attDiff = { added: [], removed: [] };

  Object.keys(curAttMap).forEach(function(id) {
    if(!prevAttMap[id]) {
      updates[base + 'attachments/' + fbSafeKey(id)] = fbClean(curAttMap[id]);
      attDiff.added.push(curAttMap[id]);
      hasChanges = true;
    }
  });
  Object.keys(prevAttMap).forEach(function(id) {
    if(!curAttMap[id]) {
      updates[base + 'attachments/' + fbSafeKey(id)] = null;
      attDiff.removed.push(id);
      hasChanges = true;
    }
  });

  // Типы задач по ID
  var prevTypes = {}, curTypes = {};
  (prev && prev.types || []).forEach(function(tid) { prevTypes[tid] = true; });
  (cur.types || []).forEach(function(tid) { curTypes[tid] = true; });
  var typeDiff = { added: [], removed: [] };

  Object.keys(curTypes).forEach(function(tid) {
    if(!prevTypes[tid]) {
      updates[base + 'typesMap/' + fbSafeKey(tid)] = true;
      typeDiff.added.push(tid);
      hasChanges = true;
    }
  });
  Object.keys(prevTypes).forEach(function(tid) {
    if(!curTypes[tid]) {
      updates[base + 'typesMap/' + fbSafeKey(tid)] = null;
      typeDiff.removed.push(tid);
      hasChanges = true;
    }
  });

  if(hasChanges) {
    updates[base + 'updatedAt'] = Date.now();
  }

  return {
    hasChanges: hasChanges,
    updates: updates,
    changedScalars: changedScalars,
    subDiff: subDiff,
    comDiff: comDiff,
    attDiff: attDiff,
    typeDiff: typeDiff
  };
};

// Безопасное применение точечного diff поверх актуальной живой задачи (без потери чужих правок)
var applyTaskDiff = function(liveTask, diff) {
  if(!liveTask || !diff || !diff.hasChanges) return liveTask;
  var next = Object.assign({}, liveTask, diff.changedScalars, { updatedAt: Date.now() });

  // sub
  var sub = (liveTask.sub || []).filter(function(s) {
    return diff.subDiff.removed.indexOf(s.id) === -1;
  }).map(function(s) {
    var p = diff.subDiff.updated[s.id];
    return p ? Object.assign({}, s, p) : s;
  });
  diff.subDiff.added.forEach(function(s) {
    if(!sub.some(function(x) { return x.id === s.id; })) sub.push(s);
  });
  next.sub = sub;

  // coms
  var coms = (liveTask.coms || []).filter(function(c) {
    return diff.comDiff.removed.indexOf(c.id) === -1;
  });
  diff.comDiff.added.forEach(function(c) {
    if(!coms.some(function(x) { return x.id === c.id; })) coms.push(c);
  });
  coms.sort(function(a, b) { return (a.ts - b.ts) || String(a.id).localeCompare(String(b.id)); });
  next.coms = coms;

  // attachments
  var atts = (liveTask.attachments || []).filter(function(a) {
    return diff.attDiff.removed.indexOf(a.id) === -1;
  });
  diff.attDiff.added.forEach(function(a) {
    if(!atts.some(function(x) { return x.id === a.id; })) atts.push(a);
  });
  atts.sort(function(a, b) { return (a.ts - b.ts) || String(a.id).localeCompare(String(b.id)); });
  next.attachments = atts;

  // types
  var types = (liveTask.types || []).filter(function(tid) {
    return diff.typeDiff.removed.indexOf(tid) === -1;
  });
  diff.typeDiff.added.forEach(function(tid) {
    if(types.indexOf(tid) === -1) types.push(tid);
  });
  next.types = types;

  return next;
};

// Информация о дедлайне
var dueInfo = function(t) {
  if(isDone(t)) return {cls:'', txt:'✓ '+fmt(pdate(t.due))};
  var dl = daysLeft(t.due);
  if(dl<0) return {cls:'bad', txt:'проср. '+(-dl)+' д'};
  if(dl===0)return {cls:'warn', txt:'сегодня'};
  if(dl===1)return {cls:'warn', txt:'завтра'};
  return {cls: dl<=2?'warn':'', txt: fmt(pdate(t.due))};
};

console.log('✓ 01-utils.js загружен (schema v' + SCHEMA_VERSION + ')');
