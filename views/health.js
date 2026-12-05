/**
 * หน้าสมุดสุขภาพ (Health Book) — ก้าวเดิน (พร้อมตั้งค่าดึงอัตโนมัติ iPhone/Android + โหมดเดิน GPS) + ความดัน + น้ำตาล + น้ำหนัก
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.health = async function (container, ctx) {
  const { esc, call } = window.OnjaiAPI;
  let targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || ctx.me.code;
  let tab = ctx.params.tab === 'steps' ? 'steps' : (ctx.params.tab || 'steps'); // steps | bp | sugar | weight
  let logs = [];
  let stepData = { today_steps: 0, goal: 5000, avg7: 0, sync_token: '', logs: [] };
  let msg = '', isAlert = false, showAutoGuide = false, guideOS = 'ios';
  // Live GPS Walk Timer state
  let walk = { running: false, startMs: 0, sec: 0, distM: 0, lastPos: null, watchId: null, timerId: null };

  async function load() {
    const [hRes, sRes] = await Promise.all([
      call('getHealthLogs', { person_id: targetId }),
      call('getStepLogs', { person_id: targetId })
    ]);
    if (hRes && hRes.ok) logs = hRes.logs || [];
    if (sRes && sRes.ok) stepData = sRes;
    render();
  }

  function haversineM(lat1, lon1, lat2, lon2) {
    const R = 6371000, toRad = d => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function stopWalkTimer() {
    if (walk.timerId) { clearInterval(walk.timerId); walk.timerId = null; }
    if (walk.watchId !== null && navigator.geolocation) { navigator.geolocation.clearWatch(walk.watchId); walk.watchId = null; }
    walk.running = false;
  }

  function svgLineChart(items, unit, warnVal) {
    if (items.length < 2) return '<p class="small">บันทึกอย่างน้อย 2 ครั้งเพื่อแสดงกราฟแนวโน้ม</p>';
    const vals = items.map(x => Number(x.value)).filter(n => !isNaN(n));
    const min = Math.min(...vals, warnVal ? warnVal * 0.7 : vals[0]) - 10;
    const max = Math.max(...vals, warnVal ? warnVal * 1.05 : vals[0]) + 10;
    const W = 440, H = 150, pad = 24;
    const pts = items.map((x, i) => {
      const px = pad + (i / (items.length - 1)) * (W - pad * 2);
      const py = H - pad - ((Number(x.value) - min) / (max - min || 1)) * (H - pad * 2);
      return { px, py, val: x.value, v2: x.value2, dt: String(x.datetime).slice(5, 10) };
    });
    const linePath = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p.px.toFixed(1) + ',' + p.py.toFixed(1)).join(' ');
    let warnLine = '';
    if (warnVal) {
      const wy = H - pad - ((warnVal - min) / (max - min || 1)) * (H - pad * 2);
      warnLine = `<line x1="${pad}" y1="${wy}" x2="${W - pad}" y2="${wy}" stroke="#EA580C" stroke-dasharray="5,4" stroke-width="1.5"/><text x="${W - pad}" y="${wy - 4}" text-anchor="end" font-size="11" fill="#9A3412">เกณฑ์ ${warnVal} ${unit}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${warnLine}
      <path d="${linePath}" fill="none" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map(p => `<circle cx="${p.px}" cy="${p.py}" r="5" fill="#0F766E"/><text x="${p.px}" y="${p.py - 9}" text-anchor="middle" font-size="12" font-weight="600" fill="#1F2933">${p.val}${p.v2 ? '/' + p.v2 : ''}</text><text x="${p.px}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#52606D">${p.dt}</text>`).join('')}
    </svg>`;
  }

  function svgStepBars(list, goal) {
    const recent = (list || []).slice(-7);
    if (!recent.length) return '<p class="small">ยังไม่มีข้อมูลก้าวเดิน เริ่มบันทึกหรือเชื่อมต่ออัตโนมัติด้านบนได้เลยค่ะ</p>';
    const maxVal = Math.max(goal || 5000, ...recent.map(r => Number(r.steps) || 0), 1000);
    const W = 440, H = 165, pad = 26, bw = Math.min(38, Math.floor((W - pad * 2) / recent.length) - 10);
    const goalY = H - pad - ((goal || 5000) / maxVal) * (H - pad * 2);
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${goal ? `<line x1="${pad}" y1="${goalY}" x2="${W - pad}" y2="${goalY}" stroke="#0F766E" stroke-dasharray="5,4" stroke-width="1.5"/><text x="${W - pad}" y="${goalY - 4}" text-anchor="end" font-size="11" fill="#0F766E">เป้า ${goal.toLocaleString()} ก้าว</text>` : ''}
      ${recent.map((r, i) => {
        const st = Number(r.steps) || 0;
        const bh = Math.max(4, (st / maxVal) * (H - pad * 2));
        const x = pad + i * ((W - pad * 2) / recent.length) + 6;
        const y = H - pad - bh;
        const col = st >= (goal || 5000) ? '#0F766E' : '#38BDF8';
        return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="6" fill="${col}"/>
          <text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="600" fill="#1F2933">${st >= 1000 ? (st / 1000).toFixed(1) + 'k' : st}</text>
          <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#52606D">${String(r.date).slice(5, 10)}</text>`;
      }).join('')}
    </svg>`;
  }

  function renderStepsTab() {
    const goal = stepData.goal || 5000;
    const todaySt = stepData.today_steps || 0;
    const pct = Math.min(100, Math.round((todaySt / goal) * 100));
    const estWalkSteps = Math.max(Math.round(walk.distM / 0.65), Math.round(walk.sec * 1.4));
    const gasUrl = (window.ONJAI_CONFIG && window.ONJAI_CONFIG.GAS_URL) || 'https://script.google.com/macros/s/.../exec';
    const token = stepData.sync_token || 'SK-DEMO1234';
    const androidJson = JSON.stringify({ action: 'syncSteps', sync_token: token, steps: '{steps}', source: 'android_macrodroid' });

    return `<div class="stack">
      <div class="card-soft stack-sm">
        <div class="row-between">
          <div>
            <span class="small" style="color:var(--teal-d);font-weight:600">ก้าวเดินวันนี้</span>
            <div style="font-family:'Prompt',sans-serif;font-size:32px;font-weight:600;color:var(--teal);line-height:1.15">${todaySt.toLocaleString()} <span style="font-size:16px;font-weight:400;color:var(--mute)">/ ${goal.toLocaleString()} ก้าว</span></div>
          </div>
          <span class="badge ${pct >= 100 ? 'badge-ok' : 'badge-social'}">${pct}%</span>
        </div>
        <div class="bar"><div style="width:${pct}%"></div></div>
        <div class="row-between small">
          <span>เฉลี่ย 7 วัน: <b>${(stepData.avg7 || 0).toLocaleString()} ก้าว/วัน</b></span>
          <span>ส่งสรุปเข้า LINE อัตโนมัติ 20:00 น.</span>
        </div>
      </div>

      ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${esc(msg)}</div>` : ''}

      <div class="card stack-sm">
        <h3>1. โหมดเริ่มเดินออกกำลังกาย (ใช้ได้ทุกเครื่องทันที)</h3>
        <p class="small">กดเริ่มก่อนออกเดิน ระบบจะจับเวลา วัดระยะทาง GPS และคำนวณก้าวให้โดยอัตโนมัติ</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;background:var(--bg);padding:12px;border-radius:12px">
          <div><span class="small">เวลาที่เดิน</span><div id="wk-time" style="font-family:'Prompt',sans-serif;font-size:24px;font-weight:600;color:var(--teal)">${Math.floor(walk.sec / 60)}:${String(walk.sec % 60).padStart(2, '0')}</div></div>
          <div><span class="small">ประมาณก้าว / ระยะทาง</span><div id="wk-est" style="font-family:'Prompt',sans-serif;font-size:24px;font-weight:600;color:var(--indigo)">${walk.running ? estWalkSteps.toLocaleString() : 0} ก้าว</div></div>
        </div>
        <button type="button" class="btn ${walk.running ? 'btn-red' : 'btn-pri'} btn-full" id="wk-toggle">${walk.running ? '■ หยุดและบันทึกก้าวเดิน' : '▶ กดเริ่มเดินออกกำลังกาย'}</button>
      </div>

      <div class="card stack-sm">
        <h3>2. กรอกยอดก้าวประจำวัน (จากนาฬิกาหรือแอปสุขภาพ)</h3>
        <div style="display:flex;gap:8px">
          <input id="st-inp" type="number" inputmode="numeric" placeholder="เช่น 4200" style="flex:1">
          <button type="button" class="btn btn-pri" id="st-save">บันทึก</button>
        </div>
        <div class="pills">
          ${[1500, 3000, 5000, 7000].map(n => `<button type="button" class="pill" data-qstep="${n}">${n.toLocaleString()} ก้าว</button>`).join('')}
        </div>
      </div>

      <div class="card stack-sm">
        <h3>กราฟก้าวเดิน 7 วันล่าสุด</h3>
        ${svgStepBars(stepData.logs, goal)}
      </div>

      <div class="card stack-sm" style="border-color:var(--indigo)">
        <div class="row-between">
          <div>
            <h3>3. ตั้งค่าดึงก้าวอัตโนมัติทุกวัน 20:00 น.</h3>
            <p class="small">ดึงจาก Apple Health (iPhone) หรือ Android อัตโนมัติ ไม่ต้องมากรอกเองทุกวัน</p>
          </div>
          <button type="button" class="btn btn-sec btn-sm" id="st-toggle-guide">${showAutoGuide ? 'ซ่อน' : 'ดูวิธีตั้งค่า'}</button>
        </div>

        ${showAutoGuide ? `<div class="stack-sm" style="margin-top:8px;padding-top:10px;border-top:1px solid var(--line)">
          <div class="card-carer stack-sm" style="padding:12px">
            <span class="small"><b>รหัสเชื่อมต่อประจำตัว (Sync Token) ของคุณ:</b></span>
            <div class="row-between">
              <code style="font-size:20px;font-weight:700;color:var(--indigo)">${esc(token)}</code>
              <button type="button" class="btn btn-carer btn-sm" id="cp-token">คัดลอกรหัส</button>
            </div>
            <button type="button" class="btn btn-sec btn-sm btn-full" id="cp-url">คัดลอกลิงก์รับข้อมูล (Webhook URL)</button>
          </div>

          <div class="tabs">
            <button type="button" class="tab-btn ${guideOS === 'ios' ? 'active' : ''}" data-os="ios">📱 iPhone (Apple Health)</button>
            <button type="button" class="tab-btn ${guideOS === 'android' ? 'active' : ''}" data-os="android">🤖 Android (ฟรี)</button>
          </div>

          ${guideOS === 'ios' ? `<ol style="margin:4px 0;padding-left:20px;font-size:15px;line-height:1.7">
            <li>เปิดแอป <b>คำสั่งลัด (Shortcuts)</b> ที่มีติดเครื่อง iPhone → แท็บ <b>การทำงานอัตโนมัติ (Automation)</b> → กด <b>+</b></li>
            <li>เลือก <b>เวลาของวัน (Time of Day)</b> → ตั้ง <b>19:55 น. ทุกวัน</b> → เลือก <b>สั่งทำงานทันที (Run Immediately)</b></li>
            <li>เพิ่มคำสั่ง <b>ค้นหาตัวอย่างสุขภาพ (Find Health Samples)</b>: ประเภท = <b>จำนวนก้าว (Steps)</b>, วันที่เริ่มต้น = <b>วันนี้</b> → เพิ่มคำสั่ง <b>คำนวณสถิติ (Calculate Statistics)</b> เลือก <b>ผลรวม (Sum)</b></li>
            <li>เพิ่มคำสั่ง <b>รับเนื้อหาของ URL (Get Contents of URL)</b>:
              <br>• URL: วางลิงก์ที่คัดลอกด้านบน
              <br>• วิธีการ: <b>POST</b> · เนื้อหาคำขอ: <b>JSON</b>
              <br>• ใส่ 4 ช่อง: <code>action</code> = <code>syncSteps</code>, <code>sync_token</code> = <code>${esc(token)}</code>, <code>steps</code> = (ผลรวมก้าว), <code>source</code> = <code>apple_health</code>
            </li>
            <li>กดเสร็จสิ้น! ทุกวัน 19:55 น. iPhone จะส่งยอดก้าวเข้าฐานข้อมูล และ 20:00 น. LINE <b>สุขสูงวัย</b> จะส่งการ์ดสรุปให้เองทุกวันค่ะ</li>
          </ol>` : `<ol style="margin:4px 0;padding-left:20px;font-size:15px;line-height:1.7">
            <li>โหลดแอปฟรี <b>MacroDroid</b> จาก Play Store (อนุญาตสิทธิ์ Physical Activity เพื่ออ่านตัวนับก้าวในเครื่อง)</li>
            <li>กด <b>Add Macro</b> → ช่อง <b>Triggers</b> เลือก <b>Date/Time > Day/Time</b> ตั้งเวลา <b>19:55 น. ทุกวัน</b></li>
            <li>ช่อง <b>Actions</b> เลือก <b>Web Interactions > HTTP Request</b>:
              <br>• Method: <b>POST</b> · URL: วางลิงก์ที่คัดลอกด้านบน
              <br>• Content Type: <code>text/plain</code>
              <br>• Body Text: กดคัดลอกด้านล่างไปวางได้เลย (ตัวแปร <code>{steps}</code> จะดึงยอดก้าวของเครื่องให้อัตโนมัติ!)
            </li>
            <li>กดบันทึก Macro → ทุกวัน 19:55 น. Android จะส่งยอดก้าวเข้า Google Sheet และ 20:00 น. LINE จะส่งการ์ดสรุปให้ทันทีค่ะ</li>
          </ol>
          <button type="button" class="btn btn-sec btn-sm btn-full" id="cp-android-json">คัดลอก Body สำหรับ Android MacroDroid</button>
          <pre style="font-size:12px;background:var(--bg);padding:10px;border-radius:10px;overflow-x:auto;margin:0">${esc(androidJson)}</pre>`}
        </div>` : ''}
      </div>
    </div>`;
  }

  function render() {
    const elderSelector = ctx.me.role !== 'elder' && ctx.elders.length > 1
      ? `<div class="field"><label for="hl-elder">เลือกผู้สูงอายุ</label><select id="hl-elder">${ctx.elders.map(e => `<option value="${esc(e.person_id)}" ${e.person_id === targetId ? 'selected' : ''}>${esc(e.name)} (${esc(e.person_id)})</option>`).join('')}</select></div>` : '';

    const filtered = logs.filter(l => l.type === tab).slice(-7);
    const meta = {
      bp: { title: 'ความดันโลหิต', unit: 'mmHg', warn: 140 },
      sugar: { title: 'น้ำตาลในเลือด', unit: 'mg/dL', warn: 140 },
      weight: { title: 'น้ำหนักตัว', unit: 'กก.', warn: null }
    }[tab];

    container.innerHTML = `<div class="stack">
      <div><h1>สมุดสุขภาพ</h1><p class="sub">ติดตามก้าวเดิน ความดัน น้ำตาล น้ำหนัก พร้อมแจ้งเตือนอัตโนมัติ</p></div>
      ${elderSelector}
      <div class="tabs" style="grid-template-columns:repeat(4,1fr)">
        <button type="button" class="tab-btn ${tab === 'steps' ? 'active' : ''}" data-tab="steps" style="font-size:15px">ก้าวเดิน</button>
        <button type="button" class="tab-btn ${tab === 'bp' ? 'active' : ''}" data-tab="bp" style="font-size:15px">ความดัน</button>
        <button type="button" class="tab-btn ${tab === 'sugar' ? 'active' : ''}" data-tab="sugar" style="font-size:15px">น้ำตาล</button>
        <button type="button" class="tab-btn ${tab === 'weight' ? 'active' : ''}" data-tab="weight" style="font-size:15px">น้ำหนัก</button>
      </div>

      ${tab === 'steps' ? renderStepsTab() : `
      <div class="card stack">
        <h2>บันทึก${meta.title}</h2>
        ${tab === 'bp' ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="field"><label for="hl-v1">ตัวบน (SYS)</label><input id="hl-v1" type="number" inputmode="numeric" placeholder="125"></div>
            <div class="field"><label for="hl-v2">ตัวล่าง (DIA)</label><input id="hl-v2" type="number" inputmode="numeric" placeholder="80"></div>
          </div>` : `
          <div class="field"><label for="hl-v1">${meta.title} (${meta.unit})</label><input id="hl-v1" type="number" step="0.1" inputmode="decimal" placeholder="${tab === 'sugar' ? '115' : '56.5'}"></div>`}
        <button type="button" class="btn btn-pri btn-full" id="hl-save">บันทึกค่า</button>
        ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${esc(msg)}</div>` : ''}
      </div>

      <div class="card stack-sm">
        <h3>กราฟแนวโน้มล่าสุด (${meta.title})</h3>
        ${svgLineChart(filtered, meta.unit, meta.warn)}
      </div>

      <div class="card stack-sm">
        <h3>ประวัติการบันทึก</h3>
        ${filtered.length ? filtered.slice().reverse().map(l => `
          <div class="kv-row">
            <span>${esc(String(l.datetime).slice(0, 16))}</span>
            <span>${esc(l.value)}${l.value2 ? '/' + esc(l.value2) : ''} ${meta.unit}
              <span class="badge ${l.status === 'ปกติ' || !l.status ? 'badge-ok' : l.status.includes('วิกฤต') ? 'badge-high' : 'badge-warn'}">${esc(l.status || 'ปกติ')}</span>
            </span>
          </div>`).join('') : '<p class="small">ยังไม่มีข้อมูลในหมวดนี้</p>'}
      </div>`}
    </div>`;

    const sel = container.querySelector('#hl-elder');
    if (sel) sel.onchange = () => { stopWalkTimer(); targetId = sel.value; msg = ''; load(); };
    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { stopWalkTimer(); tab = b.dataset.tab; msg = ''; render(); });

    if (tab === 'steps') {
      const wkBtn = container.querySelector('#wk-toggle');
      if (wkBtn) wkBtn.onclick = async () => {
        if (walk.running) {
          const durMin = Math.max(1, Math.round(walk.sec / 60));
          const estSteps = Math.max(Math.round(walk.distM / 0.65), Math.round(walk.sec * 1.4));
          const distM = Math.round(walk.distM);
          stopWalkTimer();
          walk.sec = 0; walk.distM = 0; walk.lastPos = null;
          const r = await call('syncSteps', { person_id: targetId, steps: estSteps, distance_m: distM, duration_min: durMin, source: 'liff_walk', add_mode: true });
          if (r.ok) { msg = `บันทึกการเดินเพิ่ม ${estSteps.toLocaleString()} ก้าวแล้ว (รวมวันนี้ ${r.steps.toLocaleString()} ก้าว) 🎉`; isAlert = false; await load(); }
        } else {
          walk.running = true; walk.startMs = Date.now(); walk.sec = 0; walk.distM = 0; walk.lastPos = null;
          render();
          walk.timerId = setInterval(() => {
            walk.sec = Math.floor((Date.now() - walk.startMs) / 1000);
            const est = Math.max(Math.round(walk.distM / 0.65), Math.round(walk.sec * 1.4));
            const tEl = container.querySelector('#wk-time'), eEl = container.querySelector('#wk-est');
            if (tEl) tEl.textContent = Math.floor(walk.sec / 60) + ':' + String(walk.sec % 60).padStart(2, '0');
            if (eEl) eEl.textContent = est.toLocaleString() + ' ก้าว';
          }, 1000);
          if (navigator.geolocation) {
            walk.watchId = navigator.geolocation.watchPosition(p => {
              if (walk.lastPos) {
                const d = haversineM(walk.lastPos.lat, walk.lastPos.lng, p.coords.latitude, p.coords.longitude);
                if (d > 2 && d < 60) walk.distM += d;
              }
              walk.lastPos = { lat: p.coords.latitude, lng: p.coords.longitude };
            }, () => {}, { enableHighAccuracy: true });
          }
        }
      };

      const stSave = container.querySelector('#st-save');
      if (stSave) stSave.onclick = async () => {
        const val = parseInt(container.querySelector('#st-inp').value, 10);
        if (!val || val < 0) { msg = 'กรุณากรอกจำนวนก้าวให้ถูกต้อง'; isAlert = true; return render(); }
        const r = await call('syncSteps', { person_id: targetId, steps: val, source: 'liff_manual' });
        if (r.ok) { msg = `บันทึกก้าวเดินวันนี้ ${r.steps.toLocaleString()} ก้าวเรียบร้อยค่ะ`; isAlert = false; await load(); }
      };
      container.querySelectorAll('[data-qstep]').forEach(b => b.onclick = async () => {
        const val = parseInt(b.dataset.qstep, 10);
        const r = await call('syncSteps', { person_id: targetId, steps: val, source: 'liff_quick' });
        if (r.ok) { msg = `บันทึกก้าวเดินวันนี้ ${r.steps.toLocaleString()} ก้าวเรียบร้อยค่ะ`; isAlert = false; await load(); }
      });
      const tg = container.querySelector('#st-toggle-guide');
      if (tg) tg.onclick = () => { showAutoGuide = !showAutoGuide; render(); };
      container.querySelectorAll('[data-os]').forEach(b => b.onclick = () => { guideOS = b.dataset.os; render(); });
      const copyTxt = (txt, label) => {
        navigator.clipboard && navigator.clipboard.writeText(txt);
        msg = 'คัดลอก ' + label + ' แล้วค่ะ'; isAlert = false; render();
      };
      const cpTk = container.querySelector('#cp-token');
      if (cpTk) cpTk.onclick = () => copyTxt(stepData.sync_token || '', 'Sync Token');
      const cpUrl = container.querySelector('#cp-url');
      if (cpUrl) cpUrl.onclick = () => copyTxt((window.ONJAI_CONFIG && window.ONJAI_CONFIG.GAS_URL) || '', 'Webhook URL');
      const cpAj = container.querySelector('#cp-android-json');
      if (cpAj) cpAj.onclick = () => copyTxt(JSON.stringify({ action: 'syncSteps', sync_token: stepData.sync_token || '', steps: '{steps}', source: 'android_macrodroid' }), 'JSON สำหรับ MacroDroid');
    } else {
      const saveBtn = container.querySelector('#hl-save');
      if (saveBtn) saveBtn.onclick = async () => {
        const v1 = container.querySelector('#hl-v1').value;
        const v2El = container.querySelector('#hl-v2');
        const v2 = v2El ? v2El.value : '';
        if (!v1) { msg = 'กรุณากรอกค่าตัวเลขก่อนบันทึก'; isAlert = true; return render(); }
        const r = await call('addHealthLog', { person_id: targetId, type: tab, value: v1, value2: v2 });
        if (!r.ok) { msg = r.error; isAlert = true; return render(); }
        isAlert = !!r.alertMsg;
        msg = r.alertMsg ? `บันทึกแล้ว · ผล: ${r.alertMsg} (ระบบแจ้งผู้ดูแลแล้ว)` : `บันทึกแล้ว · ผลอยู่ในเกณฑ์${r.status}`;
        await load();
      };
    }
  }

  await load();
};
