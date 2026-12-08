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

const TABLES = ['employees', 'leaves', 'sales', 'swaps', 'warnings', 'docs', 'health', 'evals', 'trainings', 'attendance', 'audit', 'settings'];

function doGet(e) {
  return respond(function () {
    if (e.parameter.action === 'status') return { ok: true, setup: !hasKey() };
    checkKey(e.parameter.key);
    const ss = SpreadsheetApp.getActive();
    const data = {};
    TABLES.forEach(function (t) {
      const sh = ss.getSheetByName(t);
      data[t] = sh ? readSheet(sh) : [];
    });
    (data.employees || []).forEach(function (r) { if (r.pinHash) r.pinSet = '1'; delete r.pinHash; });
    return { ok: true, data: data };
  });
}

function doPost(e) {
  return respond(function () {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'setup') return setupKey(body.newKey);
    if (String(body.action || '').indexOf('staff') === 0) return staff(body);
    checkKey(body.key);
    if (body.action === 'setkey') return { ok: true, changed: storeKey(body.newKey) };
    if (body.action === 'setstaffkey') return { ok: true, changed: storeKey(body.newKey, 'STAFF_KEY') };
    if (body.action === 'bulk') return bulk(body.ops || []);
    if (body.action === 'upload') return upload(body);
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
  if (!ok) throw new Error('รหัสลับไม่ถูกต้อง');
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
    return {
      ok: true,
      settings: st && st.json ? JSON.parse(st.json) : null,
      employees: emps.filter(function (e) { return e.status !== 'resigned'; }).map(function (e) {
        return { id: e.id, name: e.name, nick: e.nick || '', branch: e.branch || '', company: e.company || '', position: e.position || '', photo: e.photo || '', hasPin: e.pinHash ? 1 : 0 };
      })
    };
  }
  const me = emps.filter(function (e) { return e.id === body.empId && e.status !== 'resigned'; })[0];
  if (!me) throw new Error('ไม่พบพนักงาน');
  checkPin(me, body.pin);
  const tz = 'Asia/Bangkok', now = new Date(), nowIso = now.toISOString();
  const who = me.nick || me.name;
  if (body.action === 'staffMe') {
    const year = Utilities.formatDate(now, tz, 'yyyy'), since = new Date(now.getTime() - 40 * 864e5).toISOString();
    const mine = function (r, keys) { return keys.some(function (k) { return r[k] === me.id; }); };
    return {
      ok: true,
      attendance: read('attendance').filter(function (r) { return r.empId === me.id && String(r.at) >= since; }),
      leaves: read('leaves').filter(function (r) { return r.empId === me.id && String(r.start).slice(0, 4) === year; }),
      sales: read('sales').filter(function (r) { return mine(r, ['sellerId', 'buyerId']) && String(r.date).slice(0, 4) === year; }),
      swaps: read('swaps').filter(function (r) { return mine(r, ['aId', 'bId']) && (String(r.aDate).slice(0, 4) === year || String(r.bDate).slice(0, 4) === year); })
    };
  }
  const base = { id: Utilities.getUuid().replace(/-/g, '').slice(0, 14), src: 'staff', by: who, createdAt: nowIso, updatedAt: nowIso };
  const audit = function (text) { return { action: 'upsert', table: 'audit', row: { id: Utilities.getUuid().replace(/-/g, '').slice(0, 14), at: nowIso, by: who + ' (แอปพนักงาน)', text: text } }; };
  const other = function (id) {
    const o = emps.filter(function (e) { return e.id === id && e.status !== 'resigned'; })[0];
    if (!o || o.id === me.id) throw new Error('เลือกเพื่อนร่วมงานให้ถูกต้อง');
    return o;
  };
  const day = function (v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) throw new Error('วันที่ไม่ถูกต้อง'); return String(v); };
  const clean = function (v) { return String(v || '').slice(0, 200); };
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
  throw new Error('ไม่รู้จักคำสั่ง ' + body.action);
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
