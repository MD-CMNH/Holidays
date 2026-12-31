/**
 * หลังบ้านของระบบงานบุคคล (HR) — วางไฟล์นี้ใน Apps Script ที่ผูกกับ Google Sheet
 *
 * ตั้งค่าครั้งแรก
 * 1. เปิด Google Sheet ที่ใช้เก็บข้อมูล > ส่วนขยาย > Apps Script แล้ววางโค้ดนี้แทนโค้ดเดิม
 * 2. ไม่ต้องตั้งรหัสที่นี่ เปิดแอปครั้งแรกจะมีหน้าให้ตั้งรหัสเข้าใช้งาน (เปลี่ยนรหัสภายหลังได้ในหน้าตั้งค่าของแอป)
 *    ระบบเก็บรหัสแบบเข้ารหัสทางเดียว (hash) ไว้ใน Script properties
 *    ถ้าลืมรหัส: ตั้งค่าโปรเจกต์ (รูปเฟือง) > Script properties > ลบ API_KEY_HASH แล้วเปิดแอปเพื่อตั้งรหัสใหม่
 *    (ไม่บังคับ) FOLDER_ID = ID ของโฟลเดอร์ Google Drive ที่จะเก็บไฟล์แนบ
 *                ถ้าไม่ใส่ ระบบจะสร้างโฟลเดอร์ "HR - ไฟล์แนบพนักงาน" ให้เอง
 * 3. Deploy > Manage deployments > แก้ไข deployment เดิม > Version: New version > Deploy
 *    (แก้ deployment เดิม ลิงก์ /exec จะเหมือนเดิม ไม่ต้องแก้ในแอป)
 *    Execute as: Me · Who has access: Anyone
 *
 * แต่ละตาราง (employees, leaves, docs, health, evals, trainings, attendance ฯลฯ)
 * จะถูกเก็บเป็นชีตชื่อเดียวกัน แถวแรกเป็นหัวคอลัมน์ ระบบเพิ่มชีตและคอลัมน์ใหม่ให้อัตโนมัติ
 * ไฟล์แนบเก็บใน Google Drive ของเจ้าของสคริปต์ และไม่ได้เปิดให้คนทั่วไปดู
 * แชร์โฟลเดอร์ให้ทีม HR เพื่อให้เปิดไฟล์จากแอปได้
 */

const TABLES = ['employees', 'leaves', 'sales', 'swaps', 'warnings', 'docs', 'health', 'evals', 'trainings', 'attendance', 'audit', 'settings',
  'absences', 'incidents', 'acks', 'applicants', 'questions', 'attempts', 'practicals', 'certs', 'leavereqs'];

function doGet(e) {
  return respond(function () {
    if (e.parameter.action === 'status') return { ok: true, setup: !hasKey() };
    if (e.parameter.action === 'applyInfo') return applyInfo();
    if (e.parameter.action === 'verify') return verifyCert(e.parameter.no, e.parameter.k);
    const role = checkKey(e.parameter.key);
    const ss = SpreadsheetApp.getActive();
    const data = {};
    TABLES.forEach(function (t) {
      const sh = ss.getSheetByName(t);
      data[t] = sh ? readSheet(sh) : [];
    });
    (data.employees || []).forEach(function (r) { if (r.pinHash) r.pinSet = '1'; delete r.pinHash; });
    if (role !== 'owner') data.questions = []; /* admins never receive the question bank or its answers */
    return { ok: true, data: data, role: role, ver: 31 };
  });
}

function doPost(e) {
  return respond(function () {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'setup') return setupKey(body.newKey);
    if (body.action === 'apply') return applyForm(body);
    if (String(body.action || '').indexOf('staff') === 0) return staff(body);
    const role = checkKey(body.key);
    const ownerOnly = function () { if (role !== 'owner') throw new Error('รหัสแอดมินทำรายการนี้ไม่ได้ ต้องใช้รหัสเจ้าของระบบ'); };
    if (body.action === 'setkey') { ownerOnly(); return { ok: true, changed: storeKey(body.newKey) }; }
    if (body.action === 'setstaffkey') { ownerOnly(); return { ok: true, changed: storeKey(body.newKey, 'STAFF_KEY') }; }
    if (body.action === 'setadminkey') { ownerOnly(); return { ok: true, changed: setAdminKey(body.newKey) }; }
    if (body.action === 'bulk') { if (role !== 'owner') guardAdminOps(body.ops || []); return bulk(body.ops || []); }
    if (body.action === 'upload') return upload(body);
    if (body.action === 'file') return fileData(body.id);
    if (body.action === 'nextNo') return { ok: true, no: nextNo(body.prefix) };
    throw new Error('ไม่รู้จักคำสั่ง ' + body.action);
  });
}

function respond(fn) {
  let out;
  try { out = fn(); } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function hashKey(key, salt) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + String(key), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(raw);
}

function hasKey() {
  const p = PropertiesService.getScriptProperties();
  return !!(p.getProperty('API_KEY_HASH') || p.getProperty('API_KEY'));
}

function storeKey(newKey, name) {
  name = name || 'API_KEY';
  newKey = String(newKey || '');
  if (newKey.length < 6) throw new Error('รหัสต้องยาวอย่างน้อย 6 ตัวอักษร');
  const p = PropertiesService.getScriptProperties();
  const salt = Utilities.getUuid();
  const props = {};
  props[name + '_SALT'] = salt;
  props[name + '_HASH'] = hashKey(newKey, salt);
  p.setProperties(props);
  p.deleteProperty(name);
  return true;
}

// ตั้งรหัสครั้งแรกจากแอป ทำได้เฉพาะตอนที่ยังไม่มีรหัสเท่านั้น
function setupKey(newKey) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (hasKey()) throw new Error('ตั้งรหัสไปแล้ว ให้ล็อกอินด้วยรหัสเดิม');
    storeKey(newKey);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function checkKey(key) {
  const p = PropertiesService.getScriptProperties();
  const hash = p.getProperty('API_KEY_HASH'), plain = p.getProperty('API_KEY');
  if (!hash && !plain) throw new Error('SETUP: ยังไม่ได้ตั้งรหัสเข้าใช้งาน');
  const ok = hash ? hashKey(key, p.getProperty('API_KEY_SALT') || '') === hash : String(key || '') === plain;
  if (ok) return 'owner';
  const ah = p.getProperty('ADMIN_KEY_HASH');
  if (ah && hashKey(key, p.getProperty('ADMIN_KEY_SALT') || '') === ah) return 'admin';
  throw new Error('รหัสลับไม่ถูกต้อง');
}

/* Admin key: day-to-day HR work only. It cannot change settings (organisation, leave rules, exam rules,
   certificate wording, logos, signatures), cannot change any key, cannot delete anything, never sees the
   question bank, and cannot delete or rewrite the change history. */
function setAdminKey(newKey) {
  if (newKey === '') { const p = PropertiesService.getScriptProperties(); p.deleteProperty('ADMIN_KEY_HASH'); p.deleteProperty('ADMIN_KEY_SALT'); return true; }
  const p = PropertiesService.getScriptProperties(), oh = p.getProperty('API_KEY_HASH');
  if (oh && hashKey(newKey, p.getProperty('API_KEY_SALT') || '') === oh) throw new Error('รหัสแอดมินต้องไม่ซ้ำกับรหัสเจ้าของระบบ');
  return storeKey(newKey, 'ADMIN_KEY');
}
function guardAdminOps(ops) {
  let auditIds = null;
  ops.forEach(function (op) {
    if (op.action === 'delete') throw new Error('รหัสแอดมินลบข้อมูลไม่ได้ ต้องใช้รหัสเจ้าของระบบ');
    if (op.table === 'questions') throw new Error('รหัสแอดมินดูหรือแก้คลังข้อสอบไม่ได้ ต้องใช้รหัสเจ้าของระบบ');
    if (op.table === 'settings') throw new Error('รหัสแอดมินแก้การตั้งค่าไม่ได้ ต้องใช้รหัสเจ้าของระบบ');
    if (op.table === 'audit') {
      if (op.action !== 'upsert') throw new Error('ลบประวัติการแก้ไขไม่ได้');
      if (!auditIds) { const sh = SpreadsheetApp.getActive().getSheetByName('audit'); auditIds = sh ? readSheet(sh).map(function (r) { return String(r.id); }) : []; }
      if (auditIds.indexOf(String(op.row && op.row.id)) >= 0) throw new Error('แก้ประวัติการแก้ไขไม่ได้');
    }
  });
}

/* ---------- sheets ---------- */
function readSheet(sh) {
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const head = values[0].map(String);
  const tz = Session.getScriptTimeZone();
  return values.slice(1).filter(function (r) { return r.some(function (v) { return v !== ''; }); }).map(function (r) {
    const o = {};
    head.forEach(function (h, i) {
      if (!h) return;
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      if (v !== '' && v !== null) o[h] = v;
    });
    return o;
  });
}

function sheetFor(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1).setValue('id');
    sh.setFrozenRows(1);
  }
  return sh;
}

function bulk(ops) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActive();
    const cache = {};
    function state(table) {
      if (TABLES.indexOf(table) < 0) throw new Error('ไม่รู้จักตาราง ' + table);
      if (!cache[table]) {
        const sh = sheetFor(ss, table);
        const lastCol = Math.max(sh.getLastColumn(), 1);
        const head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
        if (head.indexOf('id') < 0) { head.unshift('id'); sh.insertColumnBefore(1); sh.getRange(1, 1).setValue('id'); }
        const idCol = head.indexOf('id') + 1;
        const last = sh.getLastRow();
        const ids = last > 1 ? sh.getRange(2, idCol, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
        cache[table] = { sh: sh, head: head, ids: ids };
      }
      return cache[table];
    }
    ops.forEach(function (op) {
      const s = state(op.table);
      if (op.action === 'delete') {
        const i = s.ids.indexOf(String(op.id));
        if (i >= 0) { s.sh.deleteRow(i + 2); s.ids.splice(i, 1); }
        return;
      }
      const row = op.row || {};
      if (op.table === 'employees') pinFields(row, s);
      Object.keys(row).forEach(function (k) {
        if (s.head.indexOf(k) < 0) { s.head.push(k); s.sh.getRange(1, s.head.length).setValue(k); }
      });
      const vals = s.head.map(function (h) {
        const v = row[h];
        if (v === undefined || v === null) return '';
        return typeof v === 'object' ? JSON.stringify(v) : String(v);
      });
      let i = s.ids.indexOf(String(row.id));
      if (i < 0) { s.ids.push(String(row.id)); i = s.ids.length - 1; }
      const range = s.sh.getRange(i + 2, 1, 1, vals.length);
      range.setNumberFormat('@'); // keep dates and codes as plain text
      range.setValues([vals]);
    });
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- employee PIN (stored only as a hash) ---------- */
function pinSalt() {
  const p = PropertiesService.getScriptProperties();
  let salt = p.getProperty('PIN_SALT');
  if (!salt) { salt = Utilities.getUuid(); p.setProperty('PIN_SALT', salt); }
  return salt;
}

function pinFields(row, s) {
  delete row.pinSet;
  const pin = row.pin === undefined ? '' : String(row.pin).trim();
  delete row.pin;
  if (pin === '-') { row.pinHash = ''; return; }
  if (pin) {
    if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN ต้องเป็นตัวเลข 4-6 หลัก');
    row.pinHash = hashKey(pin, pinSalt() + '|' + row.id);
    return;
  }
  // no new PIN: keep the one already in the sheet
  const i = s.ids.indexOf(String(row.id)), col = s.head.indexOf('pinHash');
  if (i >= 0 && col >= 0) row.pinHash = String(s.sh.getRange(i + 2, col + 1).getValue() || '');
}

/* ---------- staff app ---------- */
function staff(body) {
  const p = PropertiesService.getScriptProperties();
  const hash = p.getProperty('STAFF_KEY_HASH');
  if (!hash) throw new Error('STAFFSETUP: ฝ่าย HR ยังไม่ได้ตั้งรหัสแอปพนักงาน (ตั้งได้ที่แอป HR หน้าตั้งค่า)');
  if (hashKey(body.skey, p.getProperty('STAFF_KEY_SALT') || '') !== hash) throw new Error('รหัสลับแอปพนักงานไม่ถูกต้อง');
  const ss = SpreadsheetApp.getActive();
  const read = function (t) { const sh = ss.getSheetByName(t); return sh ? readSheet(sh) : []; };
  const emps = read('employees');
  if (body.action === 'staffList') {
    const st = read('settings').filter(function (r) { return r.id === 'main'; })[0];
    const cfg = st && st.json ? JSON.parse(st.json) : null;
    if (cfg) delete cfg.practical; // holds the assessor's expected answers
    return {
      ok: true,
      settings: cfg,
      employees: emps.filter(function (e) { return e.status !== 'resigned'; }).map(function (e) {
        return { id: e.id, name: e.name, nick: e.nick || '', branch: e.branch || '', company: e.company || '', position: e.position || '', photo: e.photo || '', hasPin: e.pinHash ? 1 : 0 };
      })
    };
  }
  const me = emps.filter(function (e) { return e.id === body.empId && e.status !== 'resigned'; })[0];
  if (!me) throw new Error('ไม่พบพนักงาน');
  checkPin(me, body.pin);
  const tz = 'Asia/Bangkok', now = new Date(), nowIso = now.toISOString();
  const clean = function (v) { return String(v || '').slice(0, 200); };
  const who = me.nick || me.name;
  const base = { id: Utilities.getUuid().replace(/-/g, '').slice(0, 14), src: 'staff', by: who, createdAt: nowIso, updatedAt: nowIso };
  const audit = function (text) { return { action: 'upsert', table: 'audit', row: { id: Utilities.getUuid().replace(/-/g, '').slice(0, 14), at: nowIso, by: who + ' (แอปพนักงาน)', text: text } }; };
  if (body.action === 'staffMe') {
    const year = Utilities.formatDate(now, tz, 'yyyy'), since = new Date(now.getTime() - 40 * 864e5).toISOString();
    const mine = function (r, keys) { return keys.some(function (k) { return r[k] === me.id; }); };
    return {
      ok: true,
      attendance: read('attendance').filter(function (r) { return r.empId === me.id && String(r.at) >= since; }),
      leaves: read('leaves').filter(function (r) { return r.empId === me.id && String(r.start).slice(0, 4) === year; }),
      sales: read('sales').filter(function (r) { return mine(r, ['sellerId', 'buyerId']) && String(r.date).slice(0, 4) === year; }),
      swaps: read('swaps').filter(function (r) { return mine(r, ['aId', 'bId']) && (String(r.aDate).slice(0, 4) === year || String(r.bDate).slice(0, 4) === year); }),
      absences: read('absences').filter(function (r) { return r.empId === me.id && String(r.date).slice(0, 4) === year; }),
      warnings: read('warnings').filter(function (r) { return r.empId === me.id && String(r.date).slice(0, 4) === year; }),
      incidents: read('incidents').filter(function (r) { return r.empId === me.id && r.hide !== '1' && String(r.date).slice(0, 4) === year; })
        .map(function (r) { return { date: r.date, kind: r.kind, level: r.level, title: r.title, detail: r.detail, action: r.action, owner: r.owner }; }),
      vacation: vacInfo(me, settingsMain(read)),
      acks: read('acks').filter(function (r) { return r.empId === me.id; }).map(function (r) { return { version: r.version, at: r.at }; }),
      attempts: read('attempts').filter(function (r) { return r.empId === me.id; }).map(function (r) { return { exam: r.exam, set: r.set, score: r.score, total: r.total, pct: r.pct, passed: r.passed, at: r.at }; }),
      practicals: read('practicals').filter(function (r) { return r.empId === me.id && r.shared === '1'; }),
      certs: read('certs').filter(function (r) { return r.empId === me.id; }),
      etype: me.etype || 'staff', startDate: me.startDate || '',
      reqs: read('leavereqs').filter(function (r) { return r.empId === me.id && String(r.end || r.start) >= (Number(year) - 1) + '-12-01'; }),
      busy: branchBusy(read, emps, me, ''),
      holidays: (function () {
        const s = settingsMain(read), co = me.company || ((s.companies || [])[0] || {}).code || '', y = Number(year);
        return (s.holidays || []).filter(function (h) { const hy = Number(String(h.date).slice(0, 4)); return h.co === co && (hy === y || hy === y + 1); })
          .map(function (h) { return { date: h.date, name: h.name }; });
      })()
    };
  }
  if (body.action === 'staffAck') {
    const ver = clean(body.version);
    bulk([{ action: 'upsert', table: 'acks', row: Object.assign({}, base, { empId: me.id, version: ver, at: nowIso }) }, audit('รับทราบกฎระเบียบ ฉบับ ' + ver + ': ' + who)]);
    return { ok: true, at: nowIso };
  }
  if (body.action === 'staffExamStart') return examStart(me, body.exam, read);
  if (body.action === 'staffExamSubmit') {
    const r = examSubmit(me, body, read, base);
    bulk([{ action: 'upsert', table: 'attempts', row: r.row }, audit('ทำแบบทดสอบ ' + r.name + ': ' + who + ' ได้ ' + r.row.score + '/' + r.row.total + (r.row.passed === '1' ? ' ผ่าน' : ' ไม่ผ่าน'))]);
    return { ok: true, score: r.row.score, total: r.row.total, pct: r.row.pct, passed: r.row.passed === '1', passPct: r.passPct };
  }
  const other = function (id) {
    const o = emps.filter(function (e) { return e.id === id && e.status !== 'resigned'; })[0];
    if (!o || o.id === me.id) throw new Error('เลือกเพื่อนร่วมงานให้ถูกต้อง');
    return o;
  };
  const day = function (v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) throw new Error('วันที่ไม่ถูกต้อง'); return String(v); };
  if (body.action === 'staffPunch') {
    if (body.kind !== 'in' && body.kind !== 'out') throw new Error('ประเภทไม่ถูกต้อง');
    const row = Object.assign({}, base, { empId: me.id, kind: body.kind, at: nowIso, date: Utilities.formatDate(now, tz, 'yyyy-MM-dd') });
    if (body.lat) { row.lat = String(Number(body.lat).toFixed(6)); row.lng = String(Number(body.lng).toFixed(6)); row.acc = String(Math.round(Number(body.acc) || 0)); }
    bulk([{ action: 'upsert', table: 'attendance', row: row }]);
    return { ok: true, at: nowIso };
  }
  if (body.action === 'staffCover') {
    const o = other(body.otherId);
    const row = Object.assign({}, base, { kind: 'cover', sellerId: o.id, buyerId: me.id, date: day(body.date), shift: clean(body.shift), price: '', note: clean(body.note) });
    bulk([{ action: 'upsert', table: 'sales', row: row }, audit('เพิ่ม: ' + who + ' มาแทนเวร' + row.shift + ' ' + row.date + ' ของ ' + (o.nick || o.name))]);
    return { ok: true };
  }
  if (body.action === 'staffSwap') {
    const o = other(body.otherId);
    const row = Object.assign({}, base, { aId: me.id, aDate: day(body.aDate), aShift: clean(body.aShift), bId: o.id, bDate: day(body.bDate), bShift: clean(body.bShift), note: clean(body.note) });
    bulk([{ action: 'upsert', table: 'swaps', row: row }, audit('เพิ่ม: แลกเวร ' + who + ' (' + row.aShift + ' ' + row.aDate + ') ⇄ ' + (o.nick || o.name) + ' (' + row.bShift + ' ' + row.bDate + ')')]);
    return { ok: true };
  }
  if (body.action === 'staffLeaveReq') return leaveRequest(body, me, emps, read, base, audit, who, clean, day);
  if (body.action === 'staffLeaveCancel') {
    const r = read('leavereqs').filter(function (x) { return x.id === String(body.id) && x.empId === me.id; })[0];
    if (!r) throw new Error('ไม่พบคำขอ');
    if (r.status !== 'pending') throw new Error('คำขอนี้ HR พิจารณาแล้ว ยกเลิกเองไม่ได้ ติดต่อ HR');
    bulk([{ action: 'upsert', table: 'leavereqs', row: Object.assign({}, r, { status: 'cancelled', updatedAt: nowIso }) }, audit('ยกเลิกคำขอ' + (LEAVE_T[r.type] || r.type) + ' ' + r.start)]);
    return { ok: true };
  }
  throw new Error('ไม่รู้จักคำสั่ง ' + body.action);
}

/* ---------- online leave requests ---------- */
const LEAVE_T = { vacation: 'ลาพักร้อน', off: 'วันหยุด (OFF)', personal: 'ลากิจ', sick: 'ลาป่วย', maternity: 'ลาคลอด', ordain: 'ลาบวช' };
const LR_DEF = { cap: 1, capBranch: {}, advance: { vacation: 7, off: 7, personal: 7, maternity: 30, ordain: 30 }, capTypes: ['vacation', 'off', 'personal', 'ordain'], sickCert: 2, vacMax: 3, ordain: { days: 15, paid: true, minYears: 1, once: true } };
function lrCfg(s) { const c = s.leaveReq || {}; return { cap: c.cap === undefined ? LR_DEF.cap : Number(c.cap), capBranch: c.capBranch || {}, advance: Object.assign({}, LR_DEF.advance, c.advance || {}), capTypes: c.capTypes || LR_DEF.capTypes, sickCert: c.sickCert === undefined ? LR_DEF.sickCert : Number(c.sickCert), vacMax: c.vacMax === undefined ? LR_DEF.vacMax : Number(c.vacMax), ordain: Object.assign({}, LR_DEF.ordain, c.ordain || {}) }; }
function lrDays(a, b) { const out = [], d = new Date(a + 'T00:00:00Z'), e = new Date((b || a) + 'T00:00:00Z'); while (d <= e && out.length < 400) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } return out; }
/* how many people of the branch are off on each day (counts only, no names) */
function branchBusy(read, emps, me, skipId) {
  const br = me.branch || '', ids = {};
  emps.forEach(function (e) { if ((e.branch || '') === br && e.status !== 'resigned' && e.id !== me.id) ids[e.id] = 1; });
  const from = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), cnt = {};
  const add = function (empId, a, b) { if (!ids[empId]) return; lrDays(a, b).forEach(function (d) { if (d >= from) cnt[d] = (cnt[d] || 0) + 1; }); };
  read('leavereqs').forEach(function (r) { if (r.id !== skipId && (r.status === 'pending' || r.status === 'approved')) add(r.empId, String(r.start), String(r.end || r.start)); });
  read('leaves').forEach(function (l) { if (!l.reqId) add(l.empId, String(l.start).slice(0, 10), String(l.end || l.start).slice(0, 10)); });
  return cnt;
}
function leaveRequest(body, me, emps, read, base, audit, who, clean, day) {
  const type = String(body.type || '');
  if (!LEAVE_T[type]) throw new Error('ประเภทการลาไม่ถูกต้อง');
  const s = settingsMain(read), c = lrCfg(s), tz = 'Asia/Bangkok', today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const start = day(body.start), end = day(body.end || body.start);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || end < start) throw new Error('วันที่ไม่ถูกต้อง');
  const half = body.half === 'am' || body.half === 'pm' ? body.half : '';
  if (half && end !== start) throw new Error('ลาครึ่งวันเลือกได้วันเดียว');
  const dates = lrDays(start, end);
  if (dates.length > 150) throw new Error('ช่วงวันยาวเกินไป');
  const days = half ? 0.5 : dates.length;
  const lead = Math.round((new Date(start + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 864e5);
  if (type !== 'sick' && lead < 0) throw new Error('ยื่นย้อนหลังได้เฉพาะลาป่วย ประเภทอื่นติดต่อ HR');
  if (type === 'vacation' && c.vacMax > 0 && days > c.vacMax) throw new Error('ลาพักร้อนได้ครั้งละไม่เกิน ' + c.vacMax + ' วัน');
  const adv = Number(c.advance[type] || 0);
  if (type !== 'sick' && lead < adv) throw new Error(LEAVE_T[type] + 'ต้องยื่นล่วงหน้าอย่างน้อย ' + adv + ' วัน หากจำเป็นเร่งด่วนติดต่อ HR');
  const mine = read('leavereqs').filter(function (r) { return r.empId === me.id && (r.status === 'pending' || r.status === 'approved'); });
  if (mine.some(function (r) { return !(String(r.end || r.start) < start || String(r.start) > end); })) throw new Error('มีคำขอในช่วงวันนี้อยู่แล้ว');
  if (type === 'ordain') {
    const yrs = me.startDate ? (new Date(today) - new Date(String(me.startDate).slice(0, 10))) / (365.25 * 864e5) : 0;
    if (yrs < Number(c.ordain.minYears || 0)) throw new Error('ลาบวชได้เมื่อทำงานครบ ' + c.ordain.minYears + ' ปี');
    if (c.ordain.once && (mine.some(function (r) { return r.type === 'ordain'; }) || read('leaves').some(function (l) { return l.empId === me.id && l.type === 'ordain'; }))) throw new Error('ใช้สิทธิ์ลาบวชไปแล้ว');
    if (days > Number(c.ordain.days || 0)) throw new Error('ลาบวชได้ไม่เกิน ' + c.ordain.days + ' วัน');
  }
  if (c.capTypes.indexOf(type) >= 0) {
    const cap = c.capBranch[me.branch || ''] !== undefined ? Number(c.capBranch[me.branch || '']) : c.cap;
    if (cap > 0) {
      const busy = branchBusy(read, emps, me, '');
      const full = dates.filter(function (d) { return (busy[d] || 0) >= cap; });
      if (full.length) throw new Error('วันที่ ' + full.slice(0, 3).map(function (d) { return Number(d.slice(8)) + '/' + Number(d.slice(5, 7)) + '/' + (Number(d.slice(0, 4)) + 543); }).join(', ') + ' สาขามีคนหยุดครบ ' + cap + ' คนแล้ว เลือกวันอื่น');
    }
  }
  let fileUrl = '';
  if (body.file && body.file.data) fileUrl = upload({ mime: body.file.mime, data: body.file.data, name: 'คำขอลา ' + (me.nick || me.name) + ' ' + start + (body.file.ext || '') }).url;
  const row = Object.assign({}, base, { empId: me.id, branch: me.branch || '', type: type, start: start, end: end, half: half, days: String(days), reason: clean(body.reason), fileUrl: fileUrl, status: 'pending', lead: String(lead) });
  delete row.src;
  bulk([{ action: 'upsert', table: 'leavereqs', row: row }, audit('ยื่นคำขอ' + LEAVE_T[type] + ' ' + start + (end !== start ? ' – ' + end : '') + ' (' + days + ' วัน)')]);
  return { ok: true, row: row };
}

function checkPin(emp, pin) {
  if (!emp.pinHash) return; // HR has not set a PIN for this person yet
  const cache = CacheService.getScriptCache(), k = 'pinfail_' + emp.id;
  const fails = Number(cache.get(k) || 0);
  if (fails >= 5) throw new Error('ใส่ PIN ผิดหลายครั้ง รอ 10 นาทีแล้วลองใหม่ หรือแจ้ง HR');
  if (hashKey(String(pin || ''), pinSalt() + '|' + emp.id) !== emp.pinHash) {
    cache.put(k, String(fails + 1), 600);
    throw new Error('PIN ไม่ถูกต้อง');
  }
  cache.remove(k);
}

/* ---------- file upload ---------- */
function folder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.createFolder('HR - ไฟล์แนบพนักงาน');
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function upload(body) {
  const allowed = /^(image\/(jpeg|png|webp)|application\/pdf)$/;
  if (!allowed.test(body.mime || '')) throw new Error('รับเฉพาะไฟล์รูปภาพหรือ PDF');
  const bytes = Utilities.base64Decode(body.data || '');
  if (bytes.length > 15 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 15 MB');
  const name = String(body.name || 'ไฟล์แนบ').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 150);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
  const file = folder().createFile(Utilities.newBlob(bytes, body.mime, stamp + ' ' + name));
  return { ok: true, url: file.getUrl(), id: file.getId() };
}


/* ---------- settings helpers ---------- */
function settingsMain(read) {
  const st = read('settings').filter(function (r) { return r.id === 'main'; })[0];
  try { return st && st.json ? JSON.parse(st.json) : {}; } catch (e) { return {}; }
}

function vacInfo(me, s) {
  const tz = 'Asia/Bangkok', now = new Date();
  let ent = 0;
  if (String(me.vacOverride === undefined ? '' : me.vacOverride).trim() !== '') ent = Number(me.vacOverride) || 0;
  else if (me.startDate) {
    const st = new Date(String(me.startDate).slice(0, 10) + 'T00:00:00+07:00');
    let y = now.getFullYear() - st.getFullYear();
    const md = (now.getMonth() - st.getMonth()) * 100 + (now.getDate() - st.getDate());
    if (md < 0) y--;
    const rules = (s.vacationRules || [{ min: 0, days: 0 }, { min: 1, days: 6 }, { min: 3, days: 7 }, { min: 5, days: 10 }]).slice().sort(function (a, b) { return a.min - b.min; });
    rules.forEach(function (r) { if (y >= Number(r.min)) ent = Number(r.days); });
  }
  const q = s.quota || {};
  return { vacEnt: ent, sick: q.sick === undefined ? 30 : q.sick, personal: q.personal === undefined ? 3 : q.personal, year: Utilities.formatDate(now, tz, 'yyyy') };
}

const DEFAULT_EXAMS = [
  { key: 'orient_staff', name: 'ปฐมนิเทศพนักงานใหม่', audience: ['staff', 'intern'], count: 20, passPct: 100, after: [] },
  { key: 'theory', name: 'ภาคทฤษฎี', audience: ['staff', 'intern', 'external'], count: 100, passPct: 80, after: ['orient_staff'] }
];
function examsOf(s) { return (s.exams && s.exams.length) ? s.exams : DEFAULT_EXAMS; }

function passedExam(attempts, empId, key) {
  return attempts.some(function (a) { return a.empId === empId && a.exam === key && a.passed === '1'; });
}

function examStart(me, key, read) {
  const s = settingsMain(read), type = me.etype || 'staff';
  const ex = examsOf(s).filter(function (x) { return x.key === key; })[0];
  if (!ex) throw new Error('ไม่พบแบบทดสอบ');
  if ((ex.audience || []).indexOf(type) < 0) throw new Error('แบบทดสอบนี้ไม่ใช่สำหรับคุณ');
  const attempts = read('attempts');
  if (passedExam(attempts, me.id, key)) throw new Error('คุณสอบผ่านแบบทดสอบนี้แล้ว');
  const exams = examsOf(s);
  const need = (ex.after || []).filter(function (k) { const o = exams.filter(function (x) { return x.key === k; })[0]; return o && (o.audience || []).indexOf(type) >= 0; });
  const miss = need.filter(function (k) { return !passedExam(attempts, me.id, k); });
  if (miss.length) throw new Error('ต้องสอบผ่าน "' + exams.filter(function (x) { return x.key === miss[0]; })[0].name + '" ก่อน');
  const tries = attempts.filter(function (a) { return a.empId === me.id && a.exam === key; }).length;
  const setName = tries % 2 === 0 ? 'A' : 'B';
  const year = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy');
  let bank = read('questions').filter(function (q) { return q.bank === key && q.active !== '0' && (!q.year || String(q.year) === year || String(q.year) === String(Number(year) + 543)); });
  let inSet = bank.filter(function (q) { return !q.set || String(q.set).toUpperCase().indexOf(setName) >= 0; });
  if (!inSet.length) inSet = bank;
  if (!inSet.length) throw new Error('ยังไม่มีข้อสอบในคลัง แจ้ง HR');
  const qs = shuffle(inSet).slice(0, Math.min(Number(ex.count) || inSet.length, inSet.length));
  const pack = qs.map(function (q) {
    const ch = [q.c1, q.c2, q.c3, q.c4, q.c5].map(function (c, i) { return { t: c, i: i + 1 }; }).filter(function (c) { return c.t !== undefined && String(c.t) !== ''; });
    return { q: q, ch: shuffle(ch) };
  });
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('exam_' + token, JSON.stringify({ empId: me.id, exam: key, set: setName, at: new Date().toISOString(), items: pack.map(function (p) { return { id: p.q.id, ans: Number(p.q.ans), map: p.ch.map(function (c) { return c.i; }) }; }) }), 6 * 3600);
  return { ok: true, token: token, name: ex.name, set: setName, passPct: ex.passPct, questions: pack.map(function (p) { return { t: String(p.q.text || ''), img: p.q.img || '', c: p.ch.map(function (c) { return String(c.t); }) }; }) };
}

function examSubmit(me, body, read, base) {
  const cache = CacheService.getScriptCache(), k = 'exam_' + String(body.token || '');
  const raw = cache.get(k);
  if (!raw) throw new Error('หมดเวลาทำแบบทดสอบ (เกิน 6 ชั่วโมง) หรือส่งไปแล้ว เริ่มใหม่อีกครั้ง');
  const p = JSON.parse(raw);
  if (p.empId !== me.id) throw new Error('แบบทดสอบนี้ไม่ใช่ของคุณ');
  const s = settingsMain(read), ex = examsOf(s).filter(function (x) { return x.key === p.exam; })[0] || { name: p.exam, passPct: 100 };
  const ans = body.answers || [];
  let score = 0;
  const detail = p.items.map(function (it, i) {
    const pick = Number(ans[i]);
    const orig = pick >= 0 && pick < it.map.length ? it.map[pick] : 0;
    const ok = orig === it.ans;
    if (ok) score++;
    return [it.id, orig, ok ? 1 : 0];
  });
  const total = p.items.length, pct = total ? Math.round(score * 1000 / total) / 10 : 0;
  const passPct = Number(ex.passPct) || 100;
  cache.remove(k);
  const now = new Date().toISOString();
  const row = Object.assign({}, base, { empId: me.id, exam: p.exam, set: p.set, score: score, total: total, pct: pct, passed: pct >= passPct ? '1' : '0', startedAt: p.at, at: now, detail: JSON.stringify(detail) });
  return { row: row, name: ex.name, passPct: passPct };
}

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

/* ---------- running numbers (applications, certificates) ---------- */
function nextNo(prefix) {
  prefix = String(prefix || '').replace(/[^A-Za-z0-9\-]/g, '').slice(0, 30);
  if (!prefix) throw new Error('ไม่มีรหัสนำหน้าเลขที่');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = PropertiesService.getScriptProperties(), k = 'SEQ_' + prefix;
    const n = Number(p.getProperty(k) || 0) + 1;
    p.setProperty(k, String(n));
    return prefix + '-' + ('000' + n).slice(-4);
  } finally { lock.releaseLock(); }
}

/* ---------- public application form ---------- */
/* Public certificate check for the QR code. Needs the number AND the random code printed in the QR,
   so certificate numbers cannot be guessed. Returns only what is printed on the certificate. */
function verifyCert(no, k) {
  no = String(no || '').trim().slice(0, 40); k = String(k || '').trim().slice(0, 40);
  if (!no || !k) return { ok: true, found: false };
  const cache = CacheService.getScriptCache();
  const hits = Number(cache.get('verify_hits') || 0);
  if (hits >= 300) throw new Error('มีการตรวจสอบจำนวนมากในช่วงนี้ ลองใหม่ในอีกสักครู่');
  cache.put('verify_hits', String(hits + 1), 600);
  const ss = SpreadsheetApp.getActive();
  const read = function (t) { const sh = ss.getSheetByName(t); return sh ? readSheet(sh) : []; };
  const c = read('certs').filter(function (r) { return String(r.no) === no && String(r.vk || '') === k; })[0];
  if (!c) return { ok: true, found: false };
  const s = settingsMain(read);
  const co = (s.companies || []).filter(function (x) { return x.code === c.company; })[0];
  const day = function (v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Bangkok', 'yyyy-MM-dd') : String(v || '').slice(0, 10); };
  const today = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  const exp = day(c.expire);
  return { ok: true, found: true, no: c.no, name: c.name, company: c.company, companyName: co ? co.name : '', topics: c.topics || '',
    issued: day(c.issued), expire: exp, valid: !c.revoked && (!exp || exp >= today), revoked: !!c.revoked };
}

function applyInfo() {
  const ss = SpreadsheetApp.getActive();
  const read = function (t) { const sh = ss.getSheetByName(t); return sh ? readSheet(sh) : []; };
  const s = settingsMain(read);
  const cos = (s.companies || []).map(function (c) { return { code: c.code, name: c.name }; });
  return { ok: true, org: s.org || '', companies: cos, rules: s.rules || null, positions: s.positions || [], apply: s.apply || {} };
}

function applyForm(body) {
  const cache = CacheService.getScriptCache();
  const hits = Number(cache.get('apply_hits') || 0);
  if (hits >= 40) throw new Error('มีผู้ส่งใบสมัครจำนวนมากในช่วงนี้ ลองใหม่ในอีกสักครู่');
  cache.put('apply_hits', String(hits + 1), 900);
  const f = body.form || {};
  const txt = function (k, max) { return String(f[k] === undefined ? '' : f[k]).trim().slice(0, max || 300); };
  if (!txt('name') || !txt('phone')) throw new Error('กรอกชื่อและเบอร์โทรให้ครบ');
  if (f.consentRules !== true || f.consentPdpa !== true) throw new Error('ต้องยืนยันการรับทราบกฎระเบียบและยินยอมให้เก็บข้อมูล');
  const ss = SpreadsheetApp.getActive();
  const read = function (t) { const sh = ss.getSheetByName(t); return sh ? readSheet(sh) : []; };
  const s = settingsMain(read);
  const co = (s.companies || []).filter(function (c) { return c.code === f.company; })[0];
  const coCode = co ? co.code : 'CMNH';
  const type = ['staff', 'intern', 'external'].indexOf(f.type) >= 0 ? f.type : 'staff';
  const files = body.files || [];
  if (files.length > 8) throw new Error('แนบไฟล์ได้ไม่เกิน 8 ไฟล์');
  let size = 0;
  files.forEach(function (x) { size += String(x.data || '').length * 0.75; });
  if (size > 25 * 1024 * 1024) throw new Error('ไฟล์รวมใหญ่เกิน 25 MB');
  const be = Number(Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy')) + 543;
  const code = nextNo('APP-' + coCode + '-' + be);
  const dir = subFolder('ใบสมัคร ' + be).createFolder(code + ' ' + txt('name', 80).replace(/[\\/:*?"<>|]/g, ' '));
  const saved = files.map(function (x) {
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(x.mime || '')) throw new Error('รับเฉพาะไฟล์รูปภาพหรือ PDF');
    const kind = ['photo', 'idcard', 'education', 'other'].indexOf(x.kind) >= 0 ? x.kind : 'other';
    const bytes = Utilities.base64Decode(x.data || '');
    const nm = code + ' ' + kind + ' ' + String(x.name || '').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80);
    const file = dir.createFile(Utilities.newBlob(bytes, x.mime, nm));
    return { kind: kind, name: String(x.name || '').slice(0, 80), id: file.getId(), url: file.getUrl(), mime: x.mime };
  });
  const thumb = String(body.thumb || '');
  const now = new Date().toISOString();
  const keys = ['prefix', 'name', 'nameEn', 'nick', 'birthDate', 'idNo', 'phone', 'contact', 'address', 'emergency', 'eduLevel', 'eduSchool', 'eduMajor', 'eduYear', 'workHistory', 'license', 'position', 'startWish', 'school', 'internFrom', 'internTo', 'note', 'signName',
    'email', 'addrNo', 'addrMoo', 'addrRoad', 'addrTambon', 'addrAmphoe', 'addrProvince', 'addrZip', 'living', 'race', 'nationality', 'religion', 'height', 'weight',
    'idIssueAmphoe', 'idIssueProvince', 'idIssueDate', 'idExpire', 'idAddress', 'fatherName', 'fatherAge', 'fatherJob', 'motherName', 'motherAge', 'motherJob',
    'spouseName', 'spouseWork', 'spousePos', 'children', 'emName', 'emRel', 'emPhone', 'emAddr', 'illness', 'illnessName', 'intro', 'eduTable', 'workTable', 'langTable', 'extra'];
  const long = { workHistory: 1500, address: 1500, intro: 1500, eduTable: 3000, workTable: 5000, langTable: 1000, extra: 4000, emAddr: 600, idAddress: 600 };
  const row = { id: Utilities.getUuid().replace(/-/g, '').slice(0, 14), code: code, company: coCode, type: type, status: 'new', createdAt: now, updatedAt: now, rulesVersion: txt('rulesVersion', 20), consentAt: now, files: JSON.stringify(saved), folderUrl: dir.getUrl() };
  keys.forEach(function (k) { row[k] = txt(k, long[k] || 300); });
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(thumb) && thumb.length < 40000) row.photo = thumb;
  if (s.rules) { const snap = JSON.stringify(s.rules); if (snap.length < 45000) { row.rulesSnapshot = snap; row.rulesVersion = String(s.rules.version || row.rulesVersion); } }
  bulk([{ action: 'upsert', table: 'applicants', row: row }, { action: 'upsert', table: 'audit', row: { id: Utilities.getUuid().replace(/-/g, '').slice(0, 14), at: now, by: 'ใบสมัครออนไลน์', text: 'ใบสมัครใหม่ ' + code + ' ' + row.name } }]);
  return { ok: true, code: code };
}

function subFolder(name) {
  const root = folder(), it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

// HR reads an attached file (to build the printable document set); only files under the app's own folder
function fileData(id) {
  const file = DriveApp.getFileById(String(id || ''));
  const rootId = folder().getId();
  let ok = false, guard = 0;
  let parents = file.getParents();
  while (parents.hasNext() && !ok && guard++ < 6) {
    const p = parents.next();
    if (p.getId() === rootId) { ok = true; break; }
    parents = p.getParents();
  }
  if (!ok) throw new Error('ไฟล์นี้ไม่ได้อยู่ในโฟลเดอร์ของระบบ');
  const blob = file.getBlob();
  if (blob.getBytes().length > 15 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกินไป');
  return { ok: true, mime: blob.getContentType(), name: file.getName(), data: Utilities.base64Encode(blob.getBytes()) };
}
