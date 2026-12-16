/**
 * API Client + LocalStorage Demo Store สำหรับ สุขสูงวัย
 * ทำงานได้ทั้งโหมดจริง (LINE LIFF + Google Apps Script) และโหมดทดลอง (Demo Mode)
 */
(function () {
  const CFG = window.ONJAI_CONFIG || {};
  const DEMO = !/^\d+-\w+$/.test(CFG.LIFF_ID || '') || !/^https:\/\//.test(CFG.GAS_URL || '');
  const STORE_KEY = 'onjai_unified_demo_v2';

  function todayYmd() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function nowStr() {
    const d = new Date();
    return todayYmd() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':00';
  }
  function addDays(n) {
    const d = new Date(Date.now() + n * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function defaultDemoDB() {
    const today = todayYmd();
    return {
      demoRole: 'carer', // 'elder' | 'carer' (staff)
      settings: {
        org_name: 'รพ.สต. ตัวอย่าง · สุขสูงวัย',
        emergency_phone: '1669',
        working_hours: 'จันทร์–ศุกร์ 08:30–16:30 น.',
        checkin_alert_hours: '24',
        med_grace_minutes: '60',
        cga_interval_days: '180',
        map_center_lat: '16.4419',
        map_center_lng: '102.8360',
        flood_zone_geojson: '[[16.436,102.830],[16.440,102.842],[16.432,102.845],[16.429,102.833]]',
        line_call_url: 'https://lin.ee/u7qIa5U'
      },
      villages: ['หมู่ 1 บ้านเหนือ', 'หมู่ 2 บ้านกลาง', 'หมู่ 3 บ้านใต้', 'หมู่ 4 บ้านทุ่ง', 'หมู่ 5 บ้านดอน', 'หมู่ 6 บ้านคลอง'],
      persons: [
        { person_id: 'UJ-0001', name: 'สมศรี ใจดี', dob: '1948-05-14', gender: 'หญิง', phone: '0812345678', diseases: 'ความดันสูง, เบาหวาน', right: 'บัตรทอง', em_name: 'มาลี ใจดี (ลูกสาว)', em_phone: '0891112222', village: 'หมู่ 2 บ้านกลาง', house: '45/2', lat: 16.4435, lng: 102.8375, adl_score: 10, adl_group: 'ติดบ้าน', next_cga_date: addDays(-5) },
        { person_id: 'UJ-0002', name: 'บุญมี รักสงบ', dob: '1941-11-02', gender: 'ชาย', phone: '0823456789', diseases: 'ความดันสูง, โรคหัวใจ', right: 'บัตรทอง', em_name: 'สมชาย รักสงบ', em_phone: '0893334444', village: 'หมู่ 3 บ้านใต้', house: '12', lat: 16.4342, lng: 102.8370, adl_score: 3, adl_group: 'ติดเตียง', next_cga_date: addDays(40) },
        { person_id: 'UJ-0003', name: 'ทองใบ สุขสันต์', dob: '1954-02-20', gender: 'ชาย', phone: '0834567890', diseases: 'ข้อเข่าเสื่อม', right: 'ข้าราชการ', em_name: 'สุดา สุขสันต์', em_phone: '0895556666', village: 'หมู่ 1 บ้านเหนือ', house: '88/1', lat: 16.4465, lng: 102.8335, adl_score: 18, adl_group: 'ติดสังคม', next_cga_date: addDays(90) },
        { person_id: 'UJ-0004', name: 'อำไพ สีทอง', dob: '1946-08-19', gender: 'หญิง', phone: '0845678901', diseases: 'เบาหวาน', right: 'บัตรทอง', em_name: 'กานดา สีทอง', em_phone: '0897778888', village: 'หมู่ 4 บ้านทุ่ง', house: '104', lat: 16.4375, lng: 102.8412, adl_score: '', adl_group: 'ยังไม่ประเมิน', next_cga_date: '' }
      ],
      users: [
        { user_id: 'CG-0001', name: 'มาลี ใจงาม (อสม.)', role: 'staff', phone: '0899998888', relation: 'อสม.', unit: 'หมู่ 2 · รพ.สต. ตัวอย่าง' }
      ],
      care_links: [
        { user_id: 'CG-0001', person_id: 'UJ-0001', relation: 'อสม.' },
        { user_id: 'CG-0001', person_id: 'UJ-0002', relation: 'อสม.' },
        { user_id: 'CG-0001', person_id: 'UJ-0003', relation: 'อสม.' }
      ],
      medications: [
        { med_id: 'MED-001', person_id: 'UJ-0001', name: 'Amlodipine (ลดความดัน)', dose: '5 mg · 1 เม็ด', slot: 'เช้า หลังอาหาร', time: '08:00', note: 'ดื่มน้ำตาม 1 แก้ว', active: 'TRUE' },
        { med_id: 'MED-002', person_id: 'UJ-0001', name: 'Metformin (เบาหวาน)', dose: '500 mg · 1 เม็ด', slot: 'เช้า หลังอาหาร', time: '08:00', note: 'กินพร้อมหรือหลังอาหารทันที', active: 'TRUE' },
        { med_id: 'MED-003', person_id: 'UJ-0001', name: 'Metformin (เบาหวาน)', dose: '500 mg · 1 เม็ด', slot: 'เย็น หลังอาหาร', time: '18:00', note: '', active: 'TRUE' },
        { med_id: 'MED-004', person_id: 'UJ-0001', name: 'Simvastatin (ลดไขมัน)', dose: '20 mg · 1 เม็ด', slot: 'ก่อนนอน', time: '21:00', note: '', active: 'TRUE' }
      ],
      med_logs: [
        { log_id: 'ML-0001', med_id: 'MED-001', person_id: 'UJ-0001', date: today, slot: 'เช้า หลังอาหาร', taken_at: today + ' 08:15:00', status: 'taken', recorded_by: 'self' }
      ],
      appointments: [
        { appt_id: 'AP-0001', person_id: 'UJ-0001', date: addDays(3), time: '08:30', place: 'รพ.สต. ตัวอย่าง · คลินิกความดัน', note: 'งดน้ำและอาหารหลังเที่ยงคืน เพื่อเจาะเลือด' },
        { appt_id: 'AP-0002', person_id: 'UJ-0001', date: addDays(18), time: '09:30', place: 'โรงพยาบาลชุมชน · ตรวจสุขภาพประจำปี', note: 'นำบัตรประชาชนและสมุดประจำตัวไปด้วย' }
      ],
      health_logs: [
        { person_id: 'UJ-0001', datetime: addDays(-6) + ' 08:20:00', type: 'bp', value: 132, value2: 82, status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-3) + ' 08:10:00', type: 'bp', value: 144, value2: 88, status: 'สูงกว่าเกณฑ์', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-1) + ' 08:30:00', type: 'bp', value: 136, value2: 84, status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-3) + ' 07:30:00', type: 'sugar', value: 128, value2: '', status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-1) + ' 07:40:00', type: 'sugar', value: 146, value2: '', status: 'สูงกว่าเกณฑ์', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-1) + ' 08:05:00', type: 'weight', value: 56.5, value2: '', status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: today + ' 08:12:00', type: 'checkin', value: 'สบายดี', value2: '', status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-3) + ' 09:00:00', type: 'ons4', value: JSON.stringify({ life_sat: 7, worthwhile: 7, happy: 8, anxiety: 3 }), value2: '', status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0001', datetime: addDays(-1) + ' 09:15:00', type: 'ons4', value: JSON.stringify({ life_sat: 8, worthwhile: 8, happy: 8, anxiety: 2 }), value2: '', status: 'ปกติ', recorded_by: 'self' },
        { person_id: 'UJ-0002', datetime: addDays(-2) + ' 09:00:00', type: 'checkin', value: 'ไม่ค่อยสบาย', value2: '', status: 'เตือน', recorded_by: 'CG-0001' }
      ],
      assessments: [
        { assessment_id: 'AS-0001', person_id: 'UJ-0001', date: addDays(-185), assessor_id: 'CG-0001', tool: 'ADL', score: 10, result_label: 'ติดบ้าน', risk_level: 'warning', next_due_date: addDays(-5) },
        { assessment_id: 'AS-0002', person_id: 'UJ-0001', date: addDays(-185), assessor_id: 'CG-0001', tool: 'TUG', score: 14.2, result_label: 'เสี่ยงหกล้ม (≥12 วินาที)', risk_level: 'high', next_due_date: addDays(-5) }
      ],
      care_plans: [
        { plan_id: 'CP-0001', person_id: 'UJ-0001', problem: 'เสี่ยงหกล้ม (TUG 14.2 วินาที)', goal: 'ไม่หกล้มภายใน 6 เดือน', activity: 'ติดราวจับในห้องน้ำ และฝึกยืดเหยียดบนเก้าอี้สัปดาห์ละ 3 วัน', owner: 'มาลี ใจงาม (อสม.)', status: 'กำลังทำ', updated_at: addDays(-5) + ' 10:00:00' },
        { plan_id: 'CP-0002', person_id: 'UJ-0001', problem: 'ความดันสูงบางช่วง', goal: 'ความดัน < 140/90 mmHg', activity: 'วัดความดันสัปดาห์ละ 2 ครั้ง ลดอาหารเค็ม กินยาครบ', owner: 'ญาติและผู้สูงอายุ', status: 'รอดำเนินการ', updated_at: addDays(-2) + ' 09:00:00' },
        { plan_id: 'CP-0003', person_id: 'UJ-0002', problem: 'ผู้ป่วยติดเตียง เสี่ยงแผลกดทับและอยู่ในพื้นที่น้ำท่วม', goal: 'ไม่มีแผลกดทับและมีแผนอพยพชัดเจน', activity: 'พลิกตัวทุก 2 ชม. และประสาน อปท. เตรียมรถรับส่งช่วงหน้าฝน', owner: 'CG และ อสม. หมู่ 3', status: 'กำลังทำ', updated_at: addDays(-1) + ' 14:00:00' }
      ],
      visits: [
        { visit_id: 'VS-0001', person_id: 'UJ-0001', date: addDays(-4), visitor_id: 'CG-0001', bp: '138/84', hr: '76', temp: '36.6', spo2: '98', note: 'ผู้สูงอายุยิ้มแย้ม กินยาครบ แนะนำเก็บรองเท้าหน้าห้องน้ำไม่ให้สะดุด', photo_url: '', lat: 16.4435, lng: 102.8375 }
      ],
      sos_events: [
        { sos_id: 'SOS-0001', person_id: 'UJ-0002', datetime: addDays(-2) + ' 15:20:00', action: 'notify', lat: 16.4342, lng: 102.8370, notified: 1, resolved_by: 'CG-0001', outcome: 'ญาติเข้าดูแลแล้ว อาการเวียนหัวดีขึ้น' }
      ],
      places: [
        { place_id: 'PL-001', name: 'รพ.สต. ตัวอย่าง', type: 'รพ.สต.', lat: 16.4425, lng: 102.8365, phone: '043-000-111', note: 'เปิดบริการ จ.-ศ. 08:30-16:30 น.' },
        { place_id: 'PL-002', name: 'โรงพยาบาลชุมชน', type: 'โรงพยาบาล', lat: 16.4492, lng: 102.8290, phone: '043-000-222', note: 'ฉุกเฉิน 24 ชั่วโมง' },
        { place_id: 'PL-003', name: 'ร้านยาชุมชนอุ่นใจ', type: 'ร้านยา', lat: 16.4401, lng: 102.8398, phone: '081-000-3333', note: 'เภสัชกรให้คำปรึกษาเรื่องยา' },
        { place_id: 'PL-004', name: 'ศูนย์ดูแลผู้สูงอายุกลางวัน', type: 'ศูนย์ดูแลกลางวัน', lat: 16.4450, lng: 102.8420, phone: '043-000-444', note: 'กิจกรรมกายภาพและชมรมผู้สูงอายุ' },
        { place_id: 'PL-005', name: 'ศาลาประชาคมหมู่ 2 (จุดอพยพ)', type: 'จุดอพยพ', lat: 16.4470, lng: 102.8350, phone: '043-000-555', note: 'พื้นที่สูง รองรับผู้ป่วยติดเตียงเมื่อน้ำท่วม' }
      ],
      contents: (window.ONJAI_DEFAULT_CONTENTS && window.ONJAI_DEFAULT_CONTENTS.length) ? window.ONJAI_DEFAULT_CONTENTS : [],
      learning_logs: [
        { log_id: 'LL-0001', person_id: 'UJ-0001', user_id: '', role: 'elder', content_id: 'CT-001', category: 'ป้องกันหกล้ม', topic: 'จัดบ้านให้ปลอดภัย ลดการหกล้ม', title: 'การจัดสภาพแวดล้อมที่เหมาะสมต่อผู้สูงอายุ ติดบ้าน ติดเตียง', status: 'completed', datetime: addDays(-1) + ' 10:15:00' },
        { log_id: 'LL-0002', person_id: 'UJ-0001', user_id: '', role: 'elder', content_id: 'CT-021', category: 'การใช้ยา', topic: 'จัดยาใส่กล่องรายวัน', title: 'ผู้สูงอายุ ควรใช้ยาอย่างไรให้ปลอดภัย (การจัดยาและข้อควรระวัง)', status: 'need_help', datetime: today + ' 09:30:00' }
      ],
      step_logs: [
        { step_id: 'ST-0001', person_id: 'UJ-0001', date: addDays(-4), steps: 2600, distance_m: 1690, duration_min: 28, source: 'apple_health', goal: 2500 },
        { step_id: 'ST-0002', person_id: 'UJ-0001', date: addDays(-3), steps: 3100, distance_m: 2015, duration_min: 33, source: 'apple_health', goal: 2500 },
        { step_id: 'ST-0003', person_id: 'UJ-0001', date: addDays(-2), steps: 2200, distance_m: 1430, duration_min: 24, source: 'apple_health', goal: 2500 },
        { step_id: 'ST-0004', person_id: 'UJ-0001', date: addDays(-1), steps: 2850, distance_m: 1850, duration_min: 30, source: 'apple_health', goal: 2500 },
        { step_id: 'ST-0005', person_id: 'UJ-0001', date: today, steps: 2150, distance_m: 1400, duration_min: 22, source: 'apple_health', goal: 2500 },
        { step_id: 'ST-0006', person_id: 'UJ-0003', date: today, steps: 5400, distance_m: 3510, duration_min: 52, source: 'android_macrodroid', goal: 5000 }
      ]
    };
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const db = defaultDemoDB();
    saveDB(db);
    return db;
  }
  function saveDB(db) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) {}
  }

  async function demoCall(action, payload) {
    await new Promise(r => setTimeout(r, 120));
    const db = loadDB();
    const today = todayYmd();
    const isElder = db.demoRole === 'elder';
    const me = isElder
      ? { role: 'elder', code: db.persons[0].person_id, name: db.persons[0].name, row: db.persons[0] }
      : { role: 'staff', code: db.users[0].user_id, name: db.users[0].name, row: db.users[0] };

    const carerElders = () => {
      const ids = db.care_links.filter(l => l.user_id === me.code).map(l => l.person_id);
      const lls = db.learning_logs || [];
      const sls = db.step_logs || [];
      return db.persons.filter(p => ids.includes(p.person_id)).map(p => {
        const mine = lls.filter(l => l.person_id === p.person_id);
        const ms = sls.filter(s => s.person_id === p.person_id);
        const tRow = ms.find(s => s.date === today);
        const avg7 = ms.length ? Math.round(ms.slice(-7).reduce((a, x) => a + (Number(x.steps) || 0), 0) / ms.slice(-7).length) : 0;
        return Object.assign({}, p, {
          learning_opened: new Set(mine.map(l => l.content_id)).size,
          learning_completed: new Set(mine.filter(l => l.status === 'completed').map(l => l.content_id)).size,
          learning_help: mine.filter(l => l.status === 'need_help').length,
          last_learning_title: mine.length ? mine[mine.length - 1].title : '',
          today_steps: tRow ? Number(tRow.steps) : 0,
          avg7_steps: avg7
        });
      });
    };

    const personCarers = (pid) => {
      return (db.care_links || []).filter(l => l.person_id === pid).map(l => {
        const u = (db.users || []).find(x => x.user_id === l.user_id);
        return u ? { user_id: u.user_id, name: u.name, role: u.role, phone: u.phone, relation: l.relation || u.relation || 'ผู้ดูแล', unit: u.unit || '' } : null;
      }).filter(Boolean);
    };
    const upcomingAppts = (pid) => {
      const baseMs = new Date(today + 'T00:00:00').getTime();
      return (db.appointments || []).filter(a => a.person_id === pid && a.date >= today)
        .map(a => Object.assign({}, a, { days_left: Math.round((new Date(a.date + 'T00:00:00').getTime() - baseMs) / 86400000) }))
        .sort((a, b) => a.date < b.date ? -1 : 1);
    };

    if (action === 'getConfig') {
      return { ok: true, settings: db.settings, villages: db.villages, contents: db.contents };
    }
    if (action === 'me') {
      const dailySummary = (isElder && payload.include_summary) ? await demoCall('getDailySummary', { person_id: db.persons[0].person_id }) : null;
      const profiles = {
        hasElder: !!db.persons[0],
        hasCarer: !!db.users[0],
        elderCode: db.persons[0] ? db.persons[0].person_id : '',
        elderName: db.persons[0] ? db.persons[0].name : '',
        carerCode: db.users[0] ? db.users[0].user_id : '',
        carerName: db.users[0] ? db.users[0].name : '',
        carerRole: db.users[0] ? db.users[0].role : 'staff'
      };
      return { ok: true, registered: true, me, profiles, elders: isElder ? [db.persons[0]] : carerElders(), carers: isElder ? personCarers(db.persons[0].person_id) : [], dailySummary, config: { settings: db.settings, villages: db.villages, contents: payload.lite_config ? [] : db.contents } };
    }
    if (action === 'switchRole') {
      const target = payload.target === 'elder' ? 'elder' : 'carer';
      db.demoRole = target;
      saveDB(db);
      return { ok: true, role: target, switched: true };
    }
    if (action === 'register') {
      const f = payload.form || {};
      if (payload.role === 'elder') {
        const code = 'UJ-' + String(db.persons.length + 1).padStart(4, '0');
        db.persons.push({
          person_id: code, name: f.name, dob: f.dob, gender: f.gender, phone: f.phone,
          diseases: (f.diseases || []).join(', '), right: f.right, em_name: f.emName, em_phone: f.emPhone,
          village: f.village, house: f.house, lat: Number(f.lat) || '', lng: Number(f.lng) || '',
          adl_score: '', adl_group: 'ยังไม่ประเมิน', next_cga_date: ''
        });
        saveDB(db);
        return { ok: true, code, role: 'elder' };
      } else {
        const code = 'CG-' + String(db.users.length + 1).padStart(4, '0');
        db.users.push({ user_id: code, name: f.name, role: payload.role, phone: f.phone, relation: f.relation, unit: f.unit });
        const rawCodes = Array.isArray(f.codes) ? f.codes : String(f.code || '').split(/[,\s]+/);
        let linkedCount = 0;
        rawCodes.forEach(c => {
          const ec = c.trim().toUpperCase();
          if (ec && db.persons.some(p => p.person_id === ec)) {
            db.care_links.push({ user_id: code, person_id: ec, relation: f.relation || 'ผู้ดูแล' });
            linkedCount++;
          }
        });
        saveDB(db);
        return { ok: true, code, role: payload.role, linkedCount };
      }
    }
    if (action === 'linkElder') {
      const ec = String(payload.person_id || '').trim().toUpperCase();
      const target = db.persons.find(p => p.person_id === ec);
      if (!target) return { ok: false, error: 'ไม่พบรหัสผู้สูงอายุ ' + ec + ' ในระบบ (ลองกรอก UJ-0004)' };
      if (db.care_links.some(l => l.user_id === me.code && l.person_id === ec)) return { ok: false, error: 'คุณ ' + target.name + ' อยู่ในความดูแลแล้ว' };
      db.care_links.push({ user_id: me.code, person_id: ec, relation: payload.relation || 'อสม.' });
      saveDB(db);
      return { ok: true, person: target, elders: carerElders() };
    }
    if (action === 'getMeds') {
      const pid = payload.person_id || me.code;
      return { ok: true, person_id: pid, date: today, meds: db.medications.filter(m => m.person_id === pid), todayLogs: db.med_logs.filter(l => l.person_id === pid && l.date === today), appointments: upcomingAppts(pid) };
    }
    if (action === 'logMed') {
      const pid = payload.person_id || me.code;
      const taken_at = nowStr();
      if (!db.med_logs.some(l => l.person_id === pid && l.med_id === payload.med_id && l.date === today)) {
        db.med_logs.push({ log_id: 'ML-' + (db.med_logs.length + 1), med_id: payload.med_id, person_id: pid, date: today, slot: payload.slot, taken_at, status: 'taken', recorded_by: me.code });
        saveDB(db);
      }
      return { ok: true, taken_at };
    }
    if (action === 'getHealthLogs') {
      const pid = payload.person_id || me.code;
      return { ok: true, person_id: pid, logs: db.health_logs.filter(l => l.person_id === pid) };
    }
    if (action === 'addHealthLog') {
      const pid = payload.person_id || me.code;
      const v1 = Number(payload.value), v2 = payload.value2 !== '' && payload.value2 !== undefined ? Number(payload.value2) : '';
      let status = 'ปกติ', alertMsg = '';
      if (payload.type === 'bp') {
        if (v1 >= 180 || (v2 !== '' && v2 >= 120)) { status = 'วิกฤต'; alertMsg = 'ความดันสูงวิกฤต (' + v1 + '/' + v2 + ' mmHg)'; }
        else if (v1 >= 140 || (v2 !== '' && v2 >= 90)) { status = 'สูงกว่าเกณฑ์'; alertMsg = 'ความดันสูงกว่าเกณฑ์ (' + v1 + '/' + v2 + ' mmHg)'; }
      } else if (payload.type === 'sugar') {
        if (v1 < 70) { status = 'ต่ำวิกฤต'; alertMsg = 'น้ำตาลต่ำ (' + v1 + ' mg/dL)'; }
        else if (v1 >= 250) { status = 'สูงวิกฤต'; alertMsg = 'น้ำตาลสูงมาก (' + v1 + ' mg/dL)'; }
        else if (v1 >= 140) { status = 'สูงกว่าเกณฑ์'; }
      }
      const t = nowStr();
      db.health_logs.push({ person_id: pid, datetime: t, type: payload.type, value: v1, value2: v2, status, recorded_by: me.code });
      saveDB(db);
      return { ok: true, status, alertMsg, notified: alertMsg ? 1 : 0, datetime: t };
    }
    if (action === 'submitCga') {
      const pid = payload.person_id;
      const due = addDays(180);
      let adlGroup = null, urgentMood = false, highCvd = false;
      (payload.results || []).forEach(r => {
        db.assessments.push({ assessment_id: 'AS-' + (db.assessments.length + 1), person_id: pid, date: today, assessor_id: me.code, tool: r.tool, score: r.score, result_label: r.result_label, risk_level: r.risk_level, next_due_date: due });
        if (r.tool === 'ADL') {
          adlGroup = r.score >= 12 ? 'ติดสังคม' : r.score >= 5 ? 'ติดบ้าน' : 'ติดเตียง';
          const p = db.persons.find(x => x.person_id === pid);
          if (p) { p.adl_score = r.score; p.adl_group = adlGroup; p.next_cga_date = due; }
        }
        if ((r.tool === '2Q' && r.score >= 1) || (r.tool === '9Q' && r.score >= 7)) urgentMood = true;
        if (r.tool === 'THAI_CVD' && r.risk_level === 'high') highCvd = true;
      });
      if (payload.autoCreatePlans && Array.isArray(payload.suggestedPlans)) {
        payload.suggestedPlans.forEach(pl => {
          db.care_plans.push({ plan_id: 'CP-' + String(db.care_plans.length + 1).padStart(4, '0'), person_id: pid, problem: pl.problem, goal: pl.goal, activity: pl.activity, owner: pl.owner || me.name, status: 'รอดำเนินการ', updated_at: nowStr() });
        });
      }
      saveDB(db);
      return { ok: true, adl_group: adlGroup, next_due_date: due, urgentMood, highCvd };
    }
    if (action === 'getAssessments') {
      return { ok: true, assessments: db.assessments.filter(x => x.person_id === payload.person_id) };
    }
    if (action === 'getGisData') {
      const floodZone = JSON.parse(db.settings.flood_zone_geojson || '[]');
      const elders = isElder ? [] : db.persons.map(p => {
        const last = db.health_logs.filter(l => l.person_id === p.person_id && l.type === 'checkin').pop();
        return Object.assign({}, p, { last_checkin: last ? last.datetime + ' (' + last.value + ')' : 'ยังไม่เคยเช็กอิน' });
      });
      return { ok: true, role: me.role, center: { lat: 16.4419, lng: 102.8360 }, floodZone, places: db.places, villages: db.villages, elders };
    }
    if (action === 'getCarePlans') {
      return { ok: true, plans: db.care_plans.filter(x => x.person_id === payload.person_id) };
    }
    if (action === 'saveCarePlan') {
      const plan_id = 'CP-' + String(db.care_plans.length + 1).padStart(4, '0');
      db.care_plans.push({ plan_id, person_id: payload.person_id, problem: payload.problem, goal: payload.goal, activity: payload.activity, owner: payload.owner || me.name, status: 'รอดำเนินการ', updated_at: nowStr() });
      saveDB(db);
      return { ok: true, plan_id };
    }
    if (action === 'toggleCarePlan') {
      const pl = db.care_plans.find(x => x.plan_id === payload.plan_id);
      if (pl) { pl.status = payload.status || (pl.status === 'เสร็จแล้ว' ? 'กำลังทำ' : 'เสร็จแล้ว'); pl.updated_at = nowStr(); saveDB(db); }
      return { ok: true, status: pl ? pl.status : '' };
    }
    if (action === 'getVisits') {
      return { ok: true, visits: db.visits.filter(v => v.person_id === payload.person_id) };
    }
    if (action === 'addVisit') {
      const visit_id = 'VS-' + String(db.visits.length + 1).padStart(4, '0');
      db.visits.push({ visit_id, person_id: payload.person_id, date: payload.date || today, visitor_id: me.code, bp: payload.bp, hr: payload.hr, temp: payload.temp, spo2: payload.spo2, note: payload.note, photo_url: payload.photoBase64 ? 'demo-photo' : '', lat: payload.lat, lng: payload.lng });
      if (payload.updateHomeGps && payload.lat && payload.lng) {
        const p = db.persons.find(x => x.person_id === payload.person_id);
        if (p) { p.lat = Number(payload.lat); p.lng = Number(payload.lng); }
      }
      saveDB(db);
      return { ok: true, visit_id };
    }
    if (action === 'logLearning') {
      db.learning_logs = db.learning_logs || [];
      db.learning_logs.push({
        log_id: 'LL-' + String(db.learning_logs.length + 1).padStart(4, '0'),
        person_id: isElder ? me.code : (payload.person_id || ''),
        user_id: isElder ? '' : me.code,
        role: me.role,
        content_id: payload.content_id, category: payload.category, topic: payload.topic, title: payload.title,
        status: payload.status || 'opened', datetime: nowStr()
      });
      saveDB(db);
      return { ok: true, status: payload.status || 'opened', notified: payload.status === 'need_help' ? 1 : 0 };
    }
    if (action === 'getLearningLogs') {
      const lls = db.learning_logs || [];
      if (payload.person_id && !isElder) return { ok: true, logs: lls.filter(l => l.person_id === payload.person_id) };
      return { ok: true, logs: lls.filter(l => isElder ? l.person_id === me.code : l.user_id === me.code) };
    }
    if (action === 'syncSteps') {
      db.step_logs = db.step_logs || [];
      const pid = payload.person_id || me.code;
      const date = payload.date || today;
      const ex = db.step_logs.find(s => s.person_id === pid && s.date === date);
      let totalSteps = Number(payload.steps) || 0;
      if (ex) {
        totalSteps = payload.add_mode ? (Number(ex.steps) || 0) + totalSteps : Math.max(Number(ex.steps) || 0, totalSteps);
        ex.steps = totalSteps;
      } else {
        db.step_logs.push({ step_id: 'ST-' + (db.step_logs.length + 1), person_id: pid, date, steps: totalSteps, distance_m: payload.distance_m || 0, duration_min: payload.duration_min || 0, source: payload.source || 'liff', goal: 5000 });
      }
      saveDB(db);
      return { ok: true, person_id: pid, date, steps: totalSteps, goal: 5000 };
    }
    if (action === 'getStepLogs') {
      const pid = payload.person_id || me.code;
      const list = (db.step_logs || []).filter(s => s.person_id === pid).sort((a, b) => a.date < b.date ? -1 : 1);
      const tRow = list.find(s => s.date === today);
      const avg7 = list.length ? Math.round(list.slice(-7).reduce((a, x) => a + (Number(x.steps) || 0), 0) / list.slice(-7).length) : 0;
      const p = db.persons.find(x => x.person_id === pid);
      const goal = (tRow && Number(tRow.goal)) || (p && p.adl_group === 'ติดบ้าน' ? 2500 : 5000);
      return { ok: true, person_id: pid, date: today, today_steps: tRow ? Number(tRow.steps) : 0, goal, avg7, sync_token: 'SK-DEMO' + pid.slice(-4), logs: list };
    }
    if (action === 'getDailySummary') {
      const pid = payload.person_id || me.code;
      const p = db.persons.find(x => x.person_id === pid) || db.persons[0];
      const hLogs = (db.health_logs || []).filter(l => l.person_id === pid);
      const todayCheck = hLogs.filter(l => l.type === 'checkin' && String(l.datetime).slice(0, 10) === today).pop() || null;
      const lastBp = hLogs.filter(l => l.type === 'bp').pop() || null;
      const lastSugar = hLogs.filter(l => l.type === 'sugar').pop() || null;
      const lastWeight = hLogs.filter(l => l.type === 'weight').pop() || null;
      const todayBefast = hLogs.filter(l => l.type === 'befast' && String(l.datetime).slice(0, 10) === today).pop() || null;
      const todayOns4Raw = hLogs.filter(l => l.type === 'ons4' && String(l.datetime).slice(0, 10) === today).pop() || null;
      let todayOns4 = null;
      if (todayOns4Raw) {
        let sc = {};
        try { sc = typeof todayOns4Raw.value === 'object' ? todayOns4Raw.value : JSON.parse(String(todayOns4Raw.value || '{}')); } catch (e) {}
        todayOns4 = { scores: sc, datetime: todayOns4Raw.datetime, status: todayOns4Raw.status || 'ปกติ' };
      }
      const sLogs = (db.step_logs || []).filter(s => s.person_id === pid);
      const tStep = sLogs.find(s => s.date === today);
      const goal = (tStep && Number(tStep.goal)) || (p && p.adl_group === 'ติดบ้าน' ? 2500 : 5000);
      const meds = (db.medications || []).filter(m => m.person_id === pid);
      const takenIds = new Set((db.med_logs || []).filter(l => l.person_id === pid && l.date === today).map(l => l.med_id));
      const nextMed = meds.find(m => !takenIds.has(m.med_id)) || null;
      const appts = upcomingAppts(pid);
      return {
        ok: true, person_id: pid, date: today,
        checkin: todayCheck, latest_bp: lastBp, latest_sugar: lastSugar, latest_weight: lastWeight,
        today_befast: todayBefast, today_ons4: todayOns4,
        steps: { today_steps: tStep ? Number(tStep.steps) : 0, goal },
        meds_summary: { total: meds.length, taken: meds.filter(m => takenIds.has(m.med_id)).length, next_med: nextMed },
        next_appt: appts[0] || null,
        carers: personCarers(pid)
      };
    }
    if (action === 'saveCheckin') {
      const pid = payload.person_id || me.code;
      const mood = payload.mood || 'สบายดี';
      const level = String(payload.level || ({ 'ดีมาก': 5, 'สบายดี': 4, 'เฉยๆ': 3, 'ไม่ค่อยสบาย': 2, 'อยากให้ช่วย': 1 }[mood] || 4));
      const status = mood === 'ไม่ค่อยสบาย' ? 'เตือน' : (mood === 'อยากให้ช่วย' ? 'ฉุกเฉิน' : 'ปกติ');
      const t = nowStr();
      db.health_logs.push({ person_id: pid, datetime: t, type: 'checkin', value: mood, value2: level, status, recorded_by: me.code });
      if (mood === 'อยากให้ช่วย') {
        db.sos_events.push({ sos_id: 'SOS-' + String(db.sos_events.length + 1).padStart(4, '0'), person_id: pid, datetime: t, action: 'hub_sos', lat: payload.lat || '', lng: payload.lng || '', notified: 1, resolved_by: '', outcome: '' });
      }
      saveDB(db);
      return { ok: true, mood, level, status, datetime: t, notified: (mood === 'ไม่ค่อยสบาย' || mood === 'อยากให้ช่วย') ? 1 : 0 };
    }
    if (action === 'saveBefast') {
      const pid = payload.person_id || me.code;
      const syms = Array.isArray(payload.symptoms) ? payload.symptoms : [];
      const onset = payload.onset || '';
      const t = nowStr();
      const hasRisk = syms.length > 0;
      const value = hasRisk ? ('พบอาการ ' + syms.length + '/5: ' + syms.join(', ')) : 'ปกติ 0/5';
      const status = hasRisk ? 'วิกฤต' : 'ปกติ';
      db.health_logs.push({ person_id: pid, datetime: t, type: 'befast', value, value2: onset, status, recorded_by: me.code });
      if (hasRisk) {
        db.sos_events.push({ sos_id: 'SOS-' + String(db.sos_events.length + 1).padStart(4, '0'), person_id: pid, datetime: t, action: 'befast_alert', lat: payload.lat || '', lng: payload.lng || '', notified: 1, resolved_by: '', outcome: value });
      }
      saveDB(db);
      return { ok: true, status, value, onset, datetime: t, notified: hasRisk ? 1 : 0 };
    }
    if (action === 'saveOns4') {
      const pid = payload.person_id || me.code;
      const sc = payload.scores || {};
      const cleanSc = {};
      ['life_sat', 'worthwhile', 'happy', 'anxiety'].forEach(k => {
        const v = sc[k];
        cleanSc[k] = (v === null || v === undefined || v === '') ? null : Math.max(0, Math.min(10, Number(v)));
      });
      const anxHigh = cleanSc.anxiety !== null && cleanSc.anxiety >= 7;
      const lowPos = [cleanSc.life_sat, cleanSc.worthwhile, cleanSc.happy].some(v => v !== null && v <= 3);
      const status = (anxHigh || lowPos) ? 'ควรติดตาม' : 'ปกติ';
      const t = nowStr();
      db.health_logs.push({ person_id: pid, datetime: t, type: 'ons4', value: JSON.stringify(cleanSc), value2: '', status, recorded_by: me.code });
      saveDB(db);
      return { ok: true, scores: cleanSc, status, datetime: t, notified: status === 'ควรติดตาม' ? 1 : 0 };
    }
    if (action === 'updateProfile') {
      const pid = payload.person_id || me.code;
      const p = db.persons.find(x => x.person_id === pid);
      if (!p) return { ok: false, error: 'ไม่พบข้อมูลผู้ใช้' };
      const u = payload.updates || payload || {};
      ['name', 'phone', 'diseases', 'right', 'village', 'house', 'em_name', 'em_phone', 'lat', 'lng'].forEach(k => {
        if (u[k] !== undefined) p[k] = u[k];
      });
      if (payload.step_goal) {
        const sg = Number(payload.step_goal) || 5000;
        const ex = (db.step_logs || []).find(s => s.person_id === pid && s.date === today);
        if (ex) ex.goal = sg;
        else db.step_logs.push({ step_id: 'ST-' + (db.step_logs.length + 1), person_id: pid, date: today, steps: 0, distance_m: 0, duration_min: 0, source: 'goal_set', goal: sg });
      }
      saveDB(db);
      return { ok: true, person: p };
    }
    if (action === 'unlinkCarer') {
      const pid = payload.person_id || me.code;
      db.care_links = (db.care_links || []).filter(l => !(l.person_id === pid && l.user_id === payload.user_id));
      saveDB(db);
      return { ok: true, carers: personCarers(pid) };
    }
    if (action === 'dashboardSummary') {
      if (String(payload.pin) !== '123456') return { ok: false, error: 'รหัส PIN โหมดทดลองคือ 123456' };
      const min7d = addDays(-6);
      const enriched = db.persons.map(p => {
        const checks = db.health_logs.filter(l => l.person_id === p.person_id && l.type === 'checkin');
        const last = checks[checks.length - 1];
        const lastBp = db.health_logs.filter(l => l.person_id === p.person_id && l.type === 'bp').pop();
        const lastOns4 = db.health_logs.filter(l => l.person_id === p.person_id && l.type === 'ons4').pop();
        let ons4Sc = {};
        if (lastOns4) { try { ons4Sc = JSON.parse(String(lastOns4.value || '{}')); } catch (e) {} }
        const openPlans = db.care_plans.filter(pl => pl.person_id === p.person_id && pl.status !== 'เสร็จแล้ว').length;
        const overdue = !p.next_cga_date || p.next_cga_date <= today;
        const lls = (db.learning_logs || []).filter(l => l.person_id === p.person_id);
        const sls = (db.step_logs || []).filter(s => s.person_id === p.person_id);
        const tStep = sls.find(s => s.date === today);
        const avg7 = sls.length ? Math.round(sls.slice(-7).reduce((a, x) => a + (Number(x.steps) || 0), 0) / sls.slice(-7).length) : 0;
        const pMeds = (db.medications || []).filter(m => m.person_id === p.person_id);
        const pMedLogs7 = (db.med_logs || []).filter(ml => ml.person_id === p.person_id && ml.date >= min7d && ml.status === 'taken');
        const medPct7 = pMeds.length ? Math.min(100, Math.round((pMedLogs7.length / (pMeds.length * 7)) * 100)) : null;
        const pAssess = db.assessments.filter(a => a.person_id === p.person_id);
        const lastCvd = pAssess.filter(a => a.tool === 'THAI_CVD').pop();
        return Object.assign({}, p, {
          overdue_cga: overdue,
          thai_cv_risk: lastCvd ? lastCvd.result_label : '',
          last_checkin_at: last ? last.datetime : '',
          last_checkin_val: last ? last.value : 'ยังไม่เคยเช็กอิน',
          latest_bp: lastBp ? (lastBp.value + (lastBp.value2 ? '/' + lastBp.value2 : '')) : '',
          med_count: pMeds.length,
          med_pct_7d: medPct7,
          assessment_count: pAssess.length,
          open_plans: openPlans,
          learning_opened: new Set(lls.map(l => l.content_id)).size,
          learning_completed: new Set(lls.filter(l => l.status === 'completed').map(l => l.content_id)).size,
          learning_help: lls.filter(l => l.status === 'need_help').length,
          today_steps: tStep ? Number(tStep.steps) : 0,
          avg7_steps: avg7,
          ons4_life_sat: ons4Sc.life_sat != null ? ons4Sc.life_sat : '',
          ons4_worthwhile: ons4Sc.worthwhile != null ? ons4Sc.worthwhile : '',
          ons4_happy: ons4Sc.happy != null ? ons4Sc.happy : '',
          ons4_anxiety: ons4Sc.anxiety != null ? ons4Sc.anxiety : ''
        });
      });
      return {
        ok: true,
        org_name: db.settings.org_name,
        center: { lat: 16.4419, lng: 102.8360 },
        floodZone: JSON.parse(db.settings.flood_zone_geojson || '[]'),
        villages: db.villages,
        places: db.places,
        persons: enriched,
        counts: {
          total: enriched.length,
          social: enriched.filter(p => p.adl_group === 'ติดสังคม').length,
          home: enriched.filter(p => p.adl_group === 'ติดบ้าน').length,
          bedridden: enriched.filter(p => p.adl_group === 'ติดเตียง').length,
          unassessed: enriched.filter(p => !p.adl_group || p.adl_group === 'ยังไม่ประเมิน').length,
          overdue: enriched.filter(p => p.overdue_cga).length,
          carers: db.users.length,
          sosRecent: db.sos_events,
          learningRecent: (db.learning_logs || []).slice(-15).reverse()
        }
      };
    }
    if (action === 'personDetail360') {
      if (String(payload.pin) !== '123456') return { ok: false, error: 'รหัส PIN โหมดทดลองคือ 123456' };
      const pid = String(payload.person_id || '').toUpperCase();
      const p = db.persons.find(x => x.person_id === pid);
      if (!p) return { ok: false, error: 'ไม่พบข้อมูลผู้สูงอายุ ' + pid };
      const dates7 = [];
      for (let i = 6; i >= 0; i--) dates7.push(addDays(-i));
      const min7d = dates7[0];
      const hLogs = (db.health_logs || []).filter(l => l.person_id === pid);
      const sLogs = (db.step_logs || []).filter(s => s.person_id === pid).sort((a, b) => a.date < b.date ? -1 : 1);
      const stepGoal = p.adl_group === 'ติดบ้าน' ? 2500 : 5000;
      const meds = (db.medications || []).filter(m => m.person_id === pid);
      const medLogs7 = (db.med_logs || []).filter(ml => ml.person_id === pid && ml.date >= min7d);
      const medPct7 = meds.length ? Math.min(100, Math.round((medLogs7.filter(x => x.status === 'taken').length / (meds.length * 7)) * 100)) : null;
      const learning = (db.learning_logs || []).filter(l => l.person_id === pid).slice().reverse();
      const assessments = (db.assessments || []).filter(a => a.person_id === pid).slice().reverse();
      const carePlans = (db.care_plans || []).filter(cp => cp.person_id === pid);
      const visits = (db.visits || []).filter(v => v.person_id === pid).slice().reverse();
      const sosEvents = (db.sos_events || []).filter(s => s.person_id === pid).slice().reverse();
      const timeline = [];
      hLogs.forEach(l => {
        if (l.type === 'ons4') {
          let sc = {};
          try { sc = JSON.parse(String(l.value || '{}')); } catch (e) {}
          const f = k => sc[k] != null ? sc[k] : '-';
          timeline.push({ dt: l.datetime, tag: 'จิตใจ ONS4', tone: l.status === 'ควรติดตาม' ? 'gold' : 'teal', text: `พึงพอใจ ${f('life_sat')}/10 · คุณค่า ${f('worthwhile')}/10 · ความสุข ${f('happy')}/10 · กังวล ${f('anxiety')}/10` });
          return;
        }
        const tag = l.type === 'checkin' ? 'เช็กอิน' : l.type === 'bp' ? 'ความดัน' : l.type === 'befast' ? 'BEFAST' : l.type === 'sugar' ? 'น้ำตาล' : 'น้ำหนัก';
        const tone = l.type === 'befast' ? (l.status === 'วิกฤต' ? 'red' : 'teal') : (l.status && l.status !== 'ปกติ' ? 'gold' : 'teal');
        const text = l.type === 'bp' ? `ความดัน ${l.value}/${l.value2} mmHg (${l.status})` : l.type === 'befast' ? `เช็กอาการ BEFAST: ${l.value}${l.value2 ? ' · ' + l.value2 : ''}` : l.type === 'weight' ? `น้ำหนัก ${l.value} กก.` : `เช็กอิน: ${l.value}`;
        timeline.push({ dt: l.datetime, tag, tone, text });
      });
      learning.forEach(ll => timeline.push({ dt: ll.datetime, tag: 'คลังความรู้', tone: ll.status === 'need_help' ? 'gold' : 'teal', text: (ll.status === 'need_help' ? 'ขอคำอธิบายเพิ่ม: ' : 'ดูคลิป: ') + ll.title }));
      visits.forEach(v => timeline.push({ dt: v.date + ' 10:00:00', tag: 'เยี่ยมบ้าน', tone: 'navy', text: 'เยี่ยมบ้าน' + (v.bp ? ' BP ' + v.bp : '') + (v.note ? ' · ' + v.note : '') }));
      sosEvents.forEach(s => timeline.push({ dt: s.datetime, tag: 'SOS', tone: 'red', text: 'ขอความช่วยเหลือ · ' + (s.outcome || '') }));
      timeline.sort((a, b) => a.dt < b.dt ? 1 : -1);
      return {
        ok: true, person: p, carers: personCarers(pid), health_logs: hLogs, step_logs: sLogs, step_goal: stepGoal,
        medications: meds, med_logs_7d: medLogs7, dates_7d: dates7, med_pct_7d: medPct7,
        appointments: upcomingAppts(pid), learning_logs: learning, assessments, care_plans: carePlans, visits, sos_events: sosEvents, timeline
      };
    }
    if (action === 'sendCallInvite') {
      const pid = String(payload.person_id || '').toUpperCase();
      return { ok: true, sent: true, person_id: pid, call_url: db.settings.line_call_url || 'https://lin.ee/u7qIa5U' };
    }
    return { ok: false, error: 'unknown_action' };
  }

  async function call(action, payload) {
    if (DEMO) return demoCall(action, payload || {});
    const body = Object.assign({ action }, payload || {});
    try {
      if (window.__LIFF_READY && typeof liff !== 'undefined' && liff.isLoggedIn && liff.isLoggedIn() && !body.idToken) {
        body.idToken = liff.getIDToken();
      }
    } catch (e) {}
    const res = await fetch(CFG.GAS_URL, { method: 'POST', body: JSON.stringify(body) });
    return await res.json();
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function thaiDate(ymd) {
    if (!ymd) return '-';
    const p = String(ymd).slice(0, 10).split('-');
    const m = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    return p.length === 3 ? Number(p[2]) + ' ' + m[Number(p[1]) - 1] + ' ' + (Number(p[0]) + 543) : String(ymd);
  }
  function calcAge(dob) {
    if (!dob) return '';
    const b = new Date(String(dob).slice(0, 10) + 'T00:00:00');
    if (isNaN(b)) return '';
    const t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
    return age >= 0 && age < 130 ? age : '';
  }
  function adlBadge(group, score) {
    const sc = score !== '' && score !== undefined && score !== null ? ' (' + score + '/20)' : '';
    if (group === 'ติดสังคม') return `<span class="badge badge-social"><span class="shape-dot"></span>ติดสังคม${sc}</span>`;
    if (group === 'ติดบ้าน') return `<span class="badge badge-home"><span class="shape-sq"></span>ติดบ้าน${sc}</span>`;
    if (group === 'ติดเตียง') return `<span class="badge badge-bed"><span class="shape-dia"></span>ติดเตียง${sc}</span>`;
    return `<span class="badge badge-none"><span class="shape-ring"></span>ยังไม่ประเมิน</span>`;
  }

  const ICONS = {
    hospital: '<path d="M12 6v4m-2-2h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M18 11h2a2 2 0 0 1 2 2v8H2v-8a2 2 0 0 1 2-2h2"/><path d="M18 21V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.2-9.3A5 5 0 0 1 12 6.5a5 5 0 0 1 9.2 4.2C19.5 15.4 12 20 12 20z"/>',
    walk: '<circle cx="13" cy="4.5" r="1.5"/><path d="M10 21l2-6 3 2v4"/><path d="M12 15l1-5-3-2-2 3"/><path d="M13 10l3 2 2-1"/>',
    pill: '<path d="M10.5 20.5a4.95 4.95 0 0 1-7-7l9-9a4.95 4.95 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    video: '<rect x="2" y="5" width="15" height="14" rx="2"/><polygon points="22 7 17 12 22 17 22 7"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    map: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 12l2 2 4-4"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3.2 8.8-7 10-3.8-1.2-7-5-7-10V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.7-3.8"/>',
    phoneDev: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.5 15a9 9 0 1 1-2.6-9.5L23 10"/>',
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    award: '<circle cx="12" cy="8.5" r="5.5"/><path d="M8.5 13.5L7 22l5-3 5 3-1.5-8.5"/>',
    eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    tent: '<path d="M3 20L12 4l9 16H3z"/><path d="M12 12v8"/>',
    droplet: '<path d="M12 2.7l5.7 6.8a7.5 7.5 0 1 1-11.4 0L12 2.7z"/>',
    scale: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0"/><line x1="12" y1="10" x2="14" y2="8"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
  };
  function icon(name, size) {
    const s = size || 18;
    const body = ICONS[name] || ICONS.heart;
    return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function faceIcon(type, size) {
    const s = size || 40;
    const k = String(type);
    if (k === '5' || k === 'great') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#DCFCE7" stroke="#0B5D51" stroke-width="2.6"/>
        <circle cx="13.5" cy="26.5" r="3.4" fill="#86EFAC"/>
        <circle cx="34.5" cy="26.5" r="3.4" fill="#86EFAC"/>
        <path d="M13.5 19.5 Q17 15 20.5 19.5" fill="none" stroke="#0B5D51" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M27.5 19.5 Q31 15 34.5 19.5" fill="none" stroke="#0B5D51" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M14.5 26.5 Q24 38 33.5 26.5 Z" fill="#0B5D51"/>
        <path d="M18.5 31.8 Q24 35.5 29.5 31.8" fill="none" stroke="#86EFAC" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    }
    if (k === '4' || k === 'ok') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#ECFDF5" stroke="#16A34A" stroke-width="2.6"/>
        <circle cx="15" cy="26.5" r="2.8" fill="#BBF7D0"/>
        <circle cx="33" cy="26.5" r="2.8" fill="#BBF7D0"/>
        <circle cx="17" cy="19.5" r="2.7" fill="#166534"/>
        <circle cx="31" cy="19.5" r="2.7" fill="#166534"/>
        <circle cx="17.8" cy="18.6" r="0.85" fill="#FFFFFF"/>
        <circle cx="31.8" cy="18.6" r="0.85" fill="#FFFFFF"/>
        <path d="M16 28 Q24 34.5 32 28" fill="none" stroke="#166534" stroke-width="2.7" stroke-linecap="round"/>
      </svg>`;
    }
    if (k === '3' || k === 'neutral') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#F1F5F9" stroke="#64748B" stroke-width="2.6"/>
        <circle cx="17" cy="20" r="2.6" fill="#334155"/>
        <circle cx="31" cy="20" r="2.6" fill="#334155"/>
        <line x1="16.5" y1="30.5" x2="31.5" y2="30.5" stroke="#334155" stroke-width="2.7" stroke-linecap="round"/>
      </svg>`;
    }
    if (k === '2' || k === 'unwell') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#FEF3C7" stroke="#D97706" stroke-width="2.6"/>
        <path d="M13 16.5 L20 14.2" fill="none" stroke="#92400E" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M35 16.5 L28 14.2" fill="none" stroke="#92400E" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="17" cy="21" r="2.6" fill="#92400E"/>
        <circle cx="31" cy="21" r="2.6" fill="#92400E"/>
        <path d="M16.5 32.5 Q24 27 31.5 32.5" fill="none" stroke="#92400E" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M38.5 14.5 C38.5 14.5 41.5 18.2 41.5 20.2 A3 3 0 0 1 35.5 20.2 C35.5 18.2 38.5 14.5 38.5 14.5 Z" fill="#38BDF8" stroke="#0284C7" stroke-width="1.2"/>
      </svg>`;
    }
    return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#FEE4E2" stroke="#B42318" stroke-width="2.6"/>
      <path d="M12.5 16.8 L20.2 13.5" fill="none" stroke="#991B1B" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M35.5 16.8 L27.8 13.5" fill="none" stroke="#991B1B" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="17" cy="21" r="2.9" fill="#991B1B"/>
      <circle cx="31" cy="21" r="2.9" fill="#991B1B"/>
      <circle cx="17.8" cy="20" r="0.9" fill="#FFFFFF"/>
      <circle cx="31.8" cy="20" r="0.9" fill="#FFFFFF"/>
      <ellipse cx="24" cy="31.5" rx="5.2" ry="4.5" fill="#991B1B"/>
      <path d="M20.5 33.8 Q24 31.8 27.5 33.8" fill="none" stroke="#FCA5A5" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`;
  }

  function befastIcon(key, size) {
    const s = size || 46;
    if (key === 'B') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 56 56" aria-hidden="true">
        <rect x="2" y="2" width="52" height="52" rx="14" fill="#E6F4F1" stroke="#B7DFD6" stroke-width="2"/>
        <path d="M16 12 Q28 6 40 12" fill="none" stroke="#D97706" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M19 16 Q28 11 37 16" fill="none" stroke="#D97706" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="3,2"/>
        <circle cx="29" cy="20" r="4.5" fill="#0B5D51"/>
        <path d="M28 26 L23 38 L16 47 M23 38 L32 47 M17 31 L27 28 L37 32" fill="none" stroke="#0B5D51" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }
    if (key === 'E') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 56 56" aria-hidden="true">
        <rect x="2" y="2" width="52" height="52" rx="14" fill="#E6F4F1" stroke="#B7DFD6" stroke-width="2"/>
        <path d="M9 28 Q28 14 47 28 Q28 42 9 28 Z" fill="#FFFFFF" stroke="#0B5D51" stroke-width="2.6"/>
        <circle cx="26" cy="28" r="6.5" fill="#0B5D51"/>
        <circle cx="31" cy="28" r="6.5" fill="none" stroke="#D97706" stroke-width="2" stroke-dasharray="3,2"/>
        <circle cx="24.5" cy="26" r="1.8" fill="#FFFFFF"/>
      </svg>`;
    }
    if (key === 'F') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 56 56" aria-hidden="true">
        <rect x="2" y="2" width="52" height="52" rx="14" fill="#FEF3C7" stroke="#FCD34D" stroke-width="2"/>
        <circle cx="28" cy="28" r="18" fill="#FFFFFF" stroke="#92400E" stroke-width="2.4"/>
        <line x1="28" y1="8" x2="28" y2="48" stroke="#D97706" stroke-width="1.4" stroke-dasharray="3,3"/>
        <circle cx="21" cy="23" r="2.6" fill="#0B5D51"/>
        <circle cx="35" cy="25.5" r="2.6" fill="#B42318"/>
        <path d="M19 32 Q25 34 28 32" fill="none" stroke="#0B5D51" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M28 32 Q33 34 36.5 39" fill="none" stroke="#B42318" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    if (key === 'A') {
      return `<svg width="${s}" height="${s}" viewBox="0 0 56 56" aria-hidden="true">
        <rect x="2" y="2" width="52" height="52" rx="14" fill="#FEF2F2" stroke="#FECACA" stroke-width="2"/>
        <circle cx="28" cy="14" r="5.5" fill="#132A27"/>
        <path d="M21 23 C21 21 23 20 28 20 C33 20 35 21 35 23 L34 40 L22 40 Z" fill="#CBD5E1" stroke="#334155" stroke-width="2" stroke-linejoin="round"/>
        <path d="M21 23 L8 22" fill="none" stroke="#0F766E" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="8" cy="22" r="2.4" fill="#0F766E"/>
        <path d="M9 14 L12 17 L17 11" fill="none" stroke="#0F766E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M35 23 L42 38" fill="none" stroke="#B42318" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="42" cy="38" r="2.4" fill="#B42318"/>
        <path d="M46 21 V33 M42.5 29.5 L46 33.5 L49.5 29.5" fill="none" stroke="#B42318" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M25 40 V49 M31 40 V49" fill="none" stroke="#334155" stroke-width="3.4" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg width="${s}" height="${s}" viewBox="0 0 56 56" aria-hidden="true">
      <rect x="2" y="2" width="52" height="52" rx="14" fill="#E6F4F1" stroke="#B7DFD6" stroke-width="2"/>
      <path d="M12 16 h32 a5 5 0 0 1 5 5 v13 a5 5 0 0 1 -5 5 h-16 l-9 7 v-7 h-7 a5 5 0 0 1 -5 -5 v-13 a5 5 0 0 1 5 -5 z" fill="#FFFFFF" stroke="#0B5D51" stroke-width="2.4"/>
      <path d="M17 25 Q21 22 25 25 T33 25 T41 25" fill="none" stroke="#B42318" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="17" y1="32" x2="31" y2="32" stroke="#0B5D51" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`;
  }

  function openLineCall(url) {
    const target = url || 'https://lin.ee/u7qIa5U';
    try {
      if (window.__LIFF_READY && typeof liff !== 'undefined' && liff.isInClient && liff.isInClient()) {
        liff.openWindow({ url: target, external: true });
        return;
      }
    } catch (e) {}
    window.open(target, '_blank', 'noopener');
  }

  window.OnjaiAPI = {
    DEMO,
    call,
    esc,
    thaiDate,
    calcAge,
    adlBadge,
    icon,
    faceIcon,
    befastIcon,
    openLineCall,
    setDemoRole(role) {
      const db = loadDB();
      db.demoRole = role;
      saveDB(db);
    },
    getDemoRole() { return loadDB().demoRole; },
    resetDemo() { localStorage.removeItem(STORE_KEY); location.reload(); }
  };
})();
