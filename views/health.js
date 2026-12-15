/**
 * หน้าสมุดสุขภาพ (Health Book) — ก้าวเดิน (Progress Ring + โหมดเดิน GPS + ตั้งค่าดึงอัตโนมัติ iPhone/Android) + ความดัน + น้ำตาล + น้ำหนัก
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.health = async function (container, ctx) {
  const { esc, call, icon, befastIcon, openLineCall } = window.OnjaiAPI;
  let targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || ctx.me.code;
  let tab = ['bp', 'befast', 'weight', 'steps', 'ons4'].indexOf(ctx.params.tab) >= 0 ? ctx.params.tab : 'bp';
  const fromOns4 = ctx.params.sub === 'from_ons4';
  const PHYS_TABS = [
    { id: 'bp', label: 'ความดัน', full: 'วัดความดันโลหิต' },
    { id: 'befast', label: 'BEFAST', full: 'เช็กอาการ BEFAST' },
    { id: 'weight', label: 'น้ำหนัก', full: 'ชั่งน้ำหนักตัว' },
    { id: 'steps', label: 'ก้าวเดิน', full: 'บันทึกก้าวเดิน' }
  ];
  let autoTimer = null;
  let logs = [];
  let stepData = { today_steps: 0, goal: 5000, avg7: 0, sync_token: '', logs: [] };
  let msg = fromOns4 ? 'ประเมินจิตใจวันนี้เรียบร้อยแล้ว · เรามาบันทึกสุขภาพตามลำดับต่อกันค่ะ (ข้ามได้ไม่บังคับ)' : '';
  let isAlert = false, showAutoGuide = false, guideOS = 'ios';
  let walk = { running: false, startMs: 0, sec: 0, distM: 0, lastPos: null, watchId: null, timerId: null };
  let bfAnswers = {}, bfOnset = 'เพิ่งเป็นเมื่อสักครู่';
  const BF_ITEMS = [
    { key: 'B', code: 'B · การทรงตัว', q: 'เดินเซ ทรงตัวไม่อยู่ หรือเวียนหัวบ้านหมุนเฉียบพลัน?' },
    { key: 'E', code: 'E · การมองเห็น', q: 'ตามัว มองเห็นภาพซ้อน หรือมองไม่เห็นเฉียบพลัน?' },
    { key: 'F', code: 'F · ใบหน้า', q: 'ยิ้มแล้วมุมปากตก หรือหน้าเบี้ยวข้างใดข้างหนึ่ง?' },
    { key: 'A', code: 'A · แขนขาอ่อนแรง', q: 'ยกแขนไม่ขึ้น แขนหรือขาอ่อนแรง/ชาครึ่งซีก?' },
    { key: 'S', code: 'S · การพูด', q: 'พูดไม่ชัด ลิ้นแข็ง นึกคำไม่ออก หรือฟังไม่เข้าใจ?' }
  ];
  function nowLocalStr() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':00';
  }
  function todayYmdLocal() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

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

  function cancelAutoAdvance() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  }
  function stopWalkTimer() {
    if (walk.timerId) { clearInterval(walk.timerId); walk.timerId = null; }
    if (walk.watchId !== null && navigator.geolocation) { navigator.geolocation.clearWatch(walk.watchId); walk.watchId = null; }
    walk.running = false;
  }
  if (ctx.onCleanup) {
    ctx.onCleanup(stopWalkTimer);
    ctx.onCleanup(cancelAutoAdvance);
  }
  function getHealthDoneMap() {
    const today = todayYmdLocal();
    const s = ctx.dailySummary || {};
    return {
      bp: logs.some(l => l.type === 'bp' && String(l.datetime).slice(0, 10) === today) || !!(s.latest_bp && String(s.latest_bp.datetime || '').slice(0, 10) === today),
      befast: logs.some(l => l.type === 'befast' && String(l.datetime).slice(0, 10) === today) || !!(s.today_befast && String(s.today_befast.datetime || '').slice(0, 10) === today),
      weight: logs.some(l => l.type === 'weight' && String(l.datetime).slice(0, 10) === today) || !!(s.latest_weight && String(s.latest_weight.datetime || '').slice(0, 10) === today),
      steps: (Number(stepData.today_steps) || 0) > 0 || !!(s.steps && Number(s.steps.today_steps || 0) > 0),
      ons4: logs.some(l => l.type === 'ons4' && String(l.datetime).slice(0, 10) === today) || !!(s.today_ons4 && String(s.today_ons4.datetime || '').slice(0, 10) === today)
    };
  }
  function findNextPhys(afterId) {
    const done = getHealthDoneMap();
    const ids = PHYS_TABS.map(t => t.id);
    const startIdx = afterId ? ids.indexOf(afterId) + 1 : 0;
    for (let i = startIdx; i < ids.length; i++) {
      if (!done[ids[i]]) return PHYS_TABS[i];
    }
    for (let i = 0; i < Math.min(startIdx, ids.length); i++) {
      if (!done[ids[i]]) return PHYS_TABS[i];
    }
    return null;
  }
  function scheduleHealthNext(currentId, baseMsg, alertFlag) {
    cancelAutoAdvance();
    const nextTab = findNextPhys(currentId);
    isAlert = !!alertFlag;
    if (nextTab && !alertFlag) {
      msg = baseMsg + ' · กำลังพาไปต่อที่ "' + nextTab.label + '" (ข้ามได้ค่ะ)';
      render();
      autoTimer = setTimeout(() => {
        autoTimer = null;
        if (ctx.isStale && ctx.isStale()) return;
        tab = nextTab.id;
        render();
      }, 1100);
    } else if (!nextTab && !alertFlag) {
      msg = baseMsg + ' · บันทึกสุขภาพครบทุกด้านสำหรับวันนี้แล้วค่ะ เก่งมากเลย!';
      render();
    } else {
      msg = baseMsg;
      render();
    }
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
      warnLine = `<line x1="${pad}" y1="${wy}" x2="${W - pad}" y2="${wy}" stroke="#D97706" stroke-dasharray="5,4" stroke-width="1.5"/><text x="${W - pad}" y="${wy - 4}" text-anchor="end" font-size="11" fill="#92400E">เกณฑ์ ${warnVal} ${unit}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${warnLine}
      <path d="${linePath}" fill="none" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map(p => `<circle cx="${p.px}" cy="${p.py}" r="5" fill="#0F766E"/><text x="${p.px}" y="${p.py - 9}" text-anchor="middle" font-size="12" font-weight="600" fill="#132A27">${p.val}${p.v2 ? '/' + p.v2 : ''}</text><text x="${p.px}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#4B6360">${p.dt}</text>`).join('')}
    </svg>`;
  }

  function svgStepBars(list, goal) {
    const recent = (list || []).slice(-7);
    if (!recent.length) return '<p class="small">ยังไม่มีข้อมูลก้าวเดิน เริ่มบันทึกหรือเชื่อมต่ออัตโนมัติด้านบนได้เลยค่ะ</p>';
    const maxVal = Math.max(goal || 5000, ...recent.map(r => Number(r.steps) || 0), 1000);
    const W = 440, H = 165, pad = 26, bw = Math.min(38, Math.floor((W - pad * 2) / recent.length) - 10);
    const goalY = H - pad - ((goal || 5000) / maxVal) * (H - pad * 2);
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${goal ? `<line x1="${pad}" y1="${goalY}" x2="${W - pad}" y2="${goalY}" stroke="#D97706" stroke-dasharray="5,4" stroke-width="1.5"/><text x="${W - pad}" y="${goalY - 4}" text-anchor="end" font-size="11" fill="#92400E">เป้า ${goal.toLocaleString()} ก้าว</text>` : ''}
      ${recent.map((r, i) => {
        const st = Number(r.steps) || 0;
        const bh = Math.max(4, (st / maxVal) * (H - pad * 2));
        const x = pad + i * ((W - pad * 2) / recent.length) + 6;
        const y = H - pad - bh;
        const col = st >= (goal || 5000) ? '#0B5D51' : '#149184';
        return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="6" fill="${col}"/>
          <text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="600" fill="#132A27">${st >= 1000 ? (st / 1000).toFixed(1) + 'k' : st}</text>
          <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#4B6360">${String(r.date).slice(5, 10)}</text>`;
      }).join('')}
    </svg>`;
  }

  function renderStepsTab() {
    const goal = stepData.goal || 5000;
    const todaySt = stepData.today_steps || 0;
    const pct = Math.min(100, Math.round((todaySt / goal) * 100));
    const dashOff = Math.round(201 * (1 - pct / 100));
    const estWalkSteps = Math.max(Math.round(walk.distM / 0.65), Math.round(walk.sec * 1.4));
    const token = stepData.sync_token || 'SK-DEMO1234';
    const androidJson = JSON.stringify({ action: 'syncSteps', sync_token: token, steps: '{steps}', source: 'android_macrodroid' });

    return `<div class="stack">
      <div class="card-soft stack-sm">
        <div class="row-between">
          <div>
            <span class="small" style="color:var(--teal-d);font-weight:600;display:flex;align-items:center;gap:5px">${icon('walk', 16)} ก้าวเดินวันนี้</span>
            <div style="font-family:'Prompt',sans-serif;font-size:34px;font-weight:600;color:var(--teal-d);line-height:1.15;margin-top:2px">${todaySt.toLocaleString()}</div>
            <div class="small">เป้าหมายประจำวัน ${goal.toLocaleString()} ก้าว</div>
            <span class="badge ${pct >= 100 ? 'badge-ok' : 'badge-gold'}" style="margin-top:6px">
              ${pct >= 100 ? icon('award', 14) + ' ถึงเป้าหมายแล้ววันนี้' : icon('award', 14) + ' เฉลี่ย 7 วัน ' + (stepData.avg7 || 0).toLocaleString() + ' ก้าว'}
            </span>
          </div>
          <svg width="82" height="82" viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="32" fill="none" stroke="#DCECE8" stroke-width="9"/>
            <circle cx="40" cy="40" r="32" fill="none" stroke="#0F766E" stroke-width="9" stroke-linecap="round" stroke-dasharray="201" stroke-dashoffset="${dashOff}" transform="rotate(-90 40 40)"/>
            <text x="40" y="45" text-anchor="middle" font-size="16" font-weight="700" fill="#0B5D51">${pct}%</text>
          </svg>
        </div>
        <div class="small" style="padding-top:8px;border-top:1px solid var(--teal-b);display:flex;align-items:center;gap:6px">
          ${icon('shield', 15)} <span>ระบบส่งสรุปก้าวเดินเข้าแชท LINE อัตโนมัติทุกวันเวลา 20:00 น.</span>
        </div>
      </div>

      ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${icon(isAlert ? 'alert' : 'checkCircle', 18)} <span>${esc(msg)}</span></div>` : ''}

      <div class="card card-accent-elder stack-sm">
        <h3 style="display:flex;align-items:center;gap:8px">${icon('walk', 20)} โหมดเริ่มเดินออกกำลังกาย</h3>
        <p class="small">กดเริ่มก่อนออกเดิน ระบบจับเวลา วัดระยะทาง GPS และคำนวณก้าวเดินให้โดยอัตโนมัติ</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;background:var(--bg);padding:12px;border-radius:12px;border:1px solid var(--line)">
          <div><span class="small">เวลาที่เดิน</span><div id="wk-time" style="font-family:'Prompt',sans-serif;font-size:24px;font-weight:600;color:var(--teal-d)">${Math.floor(walk.sec / 60)}:${String(walk.sec % 60).padStart(2, '0')}</div></div>
          <div><span class="small">ประมาณก้าว</span><div id="wk-est" style="font-family:'Prompt',sans-serif;font-size:24px;font-weight:600;color:var(--indigo)">${walk.running ? estWalkSteps.toLocaleString() : 0} ก้าว</div></div>
        </div>
        <button type="button" class="btn ${walk.running ? 'btn-red' : 'btn-pri'} btn-full" id="wk-toggle">${walk.running ? icon('stop', 18) + ' หยุดและบันทึกก้าวเดิน' : icon('play', 18) + ' กดเริ่มเดินออกกำลังกาย'}</button>
      </div>

      <div class="card stack-sm">
        <h3>กรอกยอดก้าวประจำวัน</h3>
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

      <div class="card card-accent-carer stack-sm">
        <div class="row-between">
          <div>
            <h3 style="display:flex;align-items:center;gap:8px">${icon('phoneDev', 20)} ตั้งค่าดึงก้าวอัตโนมัติ 20:00 น.</h3>
            <p class="small">เชื่อม Apple Health (iPhone) หรือ Android ไม่ต้องกรอกเองทุกวัน</p>
          </div>
          <button type="button" class="btn btn-sec btn-sm" id="st-toggle-guide">${showAutoGuide ? 'ซ่อน' : 'วิธีตั้งค่า'}</button>
        </div>

        ${showAutoGuide ? `<div class="stack-sm" style="margin-top:8px;padding-top:12px;border-top:1px solid var(--line)">
          <div class="card-carer stack-sm" style="padding:12px">
            <span class="small"><b>รหัสเชื่อมต่อประจำตัว (Sync Token):</b></span>
            <div class="row-between">
              <code style="font-size:20px;font-weight:700;color:var(--indigo)">${esc(token)}</code>
              <button type="button" class="btn btn-carer btn-sm" id="cp-token">${icon('copy', 15)} คัดลอกรหัส</button>
            </div>
            <button type="button" class="btn btn-sec btn-sm btn-full" id="cp-url">${icon('copy', 15)} คัดลอกลิงก์รับข้อมูล (Webhook URL)</button>
          </div>

          <div class="tabs">
            <button type="button" class="tab-btn ${guideOS === 'ios' ? 'active' : ''}" data-os="ios">${icon('phoneDev', 16)} iPhone (Apple Health)</button>
            <button type="button" class="tab-btn ${guideOS === 'android' ? 'active' : ''}" data-os="android">${icon('phoneDev', 16)} Android (ฟรี)</button>
          </div>

          ${guideOS === 'ios' ? `<ol style="margin:4px 0;padding-left:20px;font-size:15px;line-height:1.7">
            <li>เปิดแอป <b>คำสั่งลัด (Shortcuts)</b> ที่ติดมากับ iPhone → แท็บ <b>การทำงานอัตโนมัติ (Automation)</b> → กด <b>+</b></li>
            <li>เลือก <b>เวลาของวัน (Time of Day)</b> → ตั้ง <b>19:55 น. ทุกวัน</b> → เลือก <b>สั่งทำงานทันที (Run Immediately)</b></li>
            <li>เพิ่มคำสั่ง <b>ค้นหาตัวอย่างสุขภาพ (Find Health Samples)</b>: ประเภท = <b>จำนวนก้าว (Steps)</b>, วันที่เริ่มต้น = <b>วันนี้</b> → เพิ่มคำสั่ง <b>คำนวณสถิติ (Calculate Statistics)</b> เลือก <b>ผลรวม (Sum)</b></li>
            <li>เพิ่มคำสั่ง <b>รับเนื้อหาของ URL (Get Contents of URL)</b>:
              <br>URL: วางลิงก์ที่คัดลอกด้านบน · วิธีการ: <b>POST</b> · เนื้อหาคำขอ: <b>JSON</b>
              <br>ใส่ 4 ช่อง: <code>action</code> = <code>syncSteps</code>, <code>sync_token</code> = <code>${esc(token)}</code>, <code>steps</code> = (ผลรวมก้าว), <code>source</code> = <code>apple_health</code>
            </li>
            <li>กดเสร็จสิ้น ทุกวัน 19:55 น. iPhone จะส่งยอดก้าวเข้าฐานข้อมูล และ 20:00 น. LINE <b>สุขสูงวัย</b> จะส่งการ์ดสรุปให้โดยอัตโนมัติ</li>
          </ol>` : `<ol style="margin:4px 0;padding-left:20px;font-size:15px;line-height:1.7">
            <li>ติดตั้งแอปฟรี <b>MacroDroid</b> จาก Play Store (อนุญาตสิทธิ์ Physical Activity เพื่ออ่านตัวนับก้าวในเครื่อง)</li>
            <li>กด <b>Add Macro</b> → ช่อง <b>Triggers</b> เลือก <b>Date/Time > Day/Time</b> ตั้งเวลา <b>19:55 น. ทุกวัน</b></li>
            <li>ช่อง <b>Actions</b> เลือก <b>Web Interactions > HTTP Request</b>:
              <br>Method: <b>POST</b> · URL: วางลิงก์ที่คัดลอกด้านบน · Content Type: <code>text/plain</code>
              <br>Body Text: คัดลอกด้านล่างไปวาง (ตัวแปร <code>{steps}</code> จะดึงยอดก้าวของเครื่องให้อัตโนมัติ)
            </li>
            <li>กดบันทึก Macro ทุกวัน 19:55 น. Android จะส่งยอดก้าวเข้า Google Sheet และ 20:00 น. LINE จะส่งการ์ดสรุปให้โดยอัตโนมัติ</li>
          </ol>
          <button type="button" class="btn btn-sec btn-sm btn-full" id="cp-android-json">${icon('copy', 15)} คัดลอก Body สำหรับ Android MacroDroid</button>
          <pre style="font-size:12px;background:var(--bg);padding:10px;border-radius:10px;overflow-x:auto;margin:0;border:1px solid var(--line)">${esc(androidJson)}</pre>`}
        </div>` : ''}
      </div>
    </div>`;
  }

  function render() {
    const elderSelector = ctx.me.role !== 'elder' && ctx.elders.length > 1
      ? `<div class="field"><label for="hl-elder">เลือกผู้สูงอายุ</label><select id="hl-elder">${ctx.elders.map(e => `<option value="${esc(e.person_id)}" ${e.person_id === targetId ? 'selected' : ''}>${esc(e.name)} (${esc(e.person_id)})</option>`).join('')}</select></div>` : '';

    const filtered = logs.filter(l => l.type === tab).slice(-7);
    const meta = {
      bp: { title: 'ความดันโลหิต', unit: 'mmHg', warn: 140, ic: 'activity' },
      weight: { title: 'น้ำหนักตัว', unit: 'กก.', warn: null, ic: 'scale' }
    }[tab];
    const callUrl = (ctx.config && ctx.config.settings && ctx.config.settings.line_call_url) || 'https://lin.ee/u7qIa5U';
    const posBf = BF_ITEMS.filter(it => bfAnswers[it.key] === 'yes');

    const befastTabHtml = `<div class="stack">
      ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${icon(isAlert ? 'alert' : 'checkCircle', 18)} <span>${esc(msg)}</span></div>` : ''}
      <div class="card card-accent-elder stack-sm">
        <h2 style="display:flex;align-items:center;gap:8px">${icon('alert', 20)} ประเมินสัญญาณเตือน BEFAST</h2>
        ${posBf.length ? `
          <div class="bf-alert-box">
            <div class="row-between" style="flex-wrap:wrap;gap:6px">
              <b style="color:var(--red);font-size:17px">T · เวลาคือชีวิต! พบอาการ ${posBf.length} ข้อ</b>
              <span class="badge badge-bed">Golden Hour 4.5 ชม.</span>
            </div>
            <div class="small" style="color:#7F1D1D">อาการที่พบ: <b>${posBf.map(x => esc(x.code)).join(', ')}</b></div>
            <div class="time-pills">
              ${['เพิ่งเป็นเมื่อสักครู่', 'ไม่เกิน 1 ชม.', '1–4 ชม.', 'มากกว่า 4 ชม.'].map(t => `<button type="button" class="time-pill ${bfOnset === t ? 'active' : ''}" data-onset="${esc(t)}">${esc(t)}</button>`).join('')}
            </div>
            <a href="tel:1669" class="btn btn-red btn-full">${icon('phone', 18)} โทร 1669 เรียกรถฉุกเฉินทันที</a>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button type="button" class="btn btn-red btn-sm" id="hl-bf-alert" style="background:#991B1B">แจ้ง อสม./ญาติด่วน</button>
              <button type="button" class="btn btn-pri btn-sm" id="hl-bf-call">${icon('video', 15)} วิดีโอคอลพยาบาล</button>
            </div>
          </div>
        ` : `<button type="button" class="btn btn-pri btn-full" id="hl-bf-ok">${icon('checkCircle', 18)} วันนี้ปกติครบทั้ง 5 ข้อ</button>`}
        <div class="stack-sm">
          ${BF_ITEMS.map(it => {
            const v = bfAnswers[it.key];
            return `<div class="bf-card ${v === 'ok' ? 'is-ok' : v === 'yes' ? 'is-yes' : ''}">
              <div style="flex-shrink:0">${befastIcon(it.key, 48)}</div>
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:15px;color:${v === 'yes' ? 'var(--red)' : 'var(--teal-d)'}">${esc(it.code)}</div>
                <div style="font-size:14.5px;line-height:1.45;margin-top:2px">${esc(it.q)}</div>
                <div class="yn-grid">
                  <button type="button" class="yn-btn ${v === 'ok' ? 'ok-on' : ''}" data-bf="${it.key}" data-val="ok">ปกติ</button>
                  <button type="button" class="yn-btn ${v === 'yes' ? 'yes-on' : ''}" data-bf="${it.key}" data-val="yes">มีอาการ</button>
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="card stack-sm">
        <h3>ประวัติการเช็ก BEFAST ล่าสุด</h3>
        ${filtered.length ? filtered.slice().reverse().map(l => `<div class="kv-row">
          <span>${esc(String(l.datetime).slice(0, 16))}</span>
          <span><b>${esc(l.value)}</b> <span class="badge ${l.status === 'ปกติ' || !l.status ? 'badge-ok' : 'badge-high'}">${esc(l.status || 'ปกติ')}</span></span>
        </div>`).join('') : '<p class="small">ยังไม่มีประวัติการเช็ก BEFAST</p>'}
      </div>
    </div>`;

    function parseOns4(v) {
      if (!v) return null;
      if (typeof v === 'object') return v;
      try { return JSON.parse(String(v)); } catch (e) { return null; }
    }
    function svgOns4Chart(list, key, color, warnHigh) {
      const ptsData = list.map(l => {
        const sc = parseOns4(l.value);
        const n = sc && sc[key] !== null && sc[key] !== undefined && sc[key] !== '' ? Number(sc[key]) : null;
        return n === null || isNaN(n) ? null : { dt: String(l.datetime).slice(5, 10), val: n };
      }).filter(Boolean).slice(-7);
      if (ptsData.length < 2) return '<p class="small">บันทึกอย่างน้อย 2 วันเพื่อแสดงกราฟแนวโน้ม</p>';
      const W = 440, H = 135, pad = 24;
      const pts = ptsData.map((x, i) => ({
        px: pad + (i / (ptsData.length - 1)) * (W - pad * 2),
        py: H - pad - (x.val / 10) * (H - pad * 2),
        val: x.val, dt: x.dt
      }));
      const path = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p.px.toFixed(1) + ',' + p.py.toFixed(1)).join(' ');
      const warnY = H - pad - ((warnHigh ? 7 : 3) / 10) * (H - pad * 2);
      return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
        <line x1="${pad}" y1="${warnY}" x2="${W - pad}" y2="${warnY}" stroke="#D97706" stroke-dasharray="4,4" stroke-width="1.3"/>
        <text x="${W - pad}" y="${warnY - 4}" text-anchor="end" font-size="10.5" fill="#92400E">${warnHigh ? 'เกณฑ์ติดตาม ≥ 7' : 'เกณฑ์ติดตาม ≤ 3'}</text>
        <path d="${path}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        ${pts.map(p => `<circle cx="${p.px}" cy="${p.py}" r="4.5" fill="${color}"/><text x="${p.px}" y="${p.py - 8}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#132A27">${p.val}</text><text x="${p.px}" y="${H - 4}" text-anchor="middle" font-size="10.5" fill="#4B6360">${p.dt}</text>`).join('')}
      </svg>`;
    }

    const ons4Logs = logs.filter(l => l.type === 'ons4');
    const latestOns4 = ons4Logs.length ? ons4Logs[ons4Logs.length - 1] : (ctx.dailySummary && ctx.dailySummary.today_ons4 ? { value: ctx.dailySummary.today_ons4.scores, datetime: ctx.dailySummary.today_ons4.datetime, status: ctx.dailySummary.today_ons4.status } : null);
    const latestSc = latestOns4 ? (parseOns4(latestOns4.value) || {}) : null;
    const hDoneMap = getHealthDoneMap();
    const physDoneCount = PHYS_TABS.filter(t => hDoneMap[t.id]).length;
    const nextPhys = findNextPhys('');
    const physPct = Math.round((physDoneCount / PHYS_TABS.length) * 100);
    const ONS4_DOMAINS = [
      { key: 'life_sat', label: '1. ความพึงพอใจในชีวิต', color: '#0F766E', rev: false },
      { key: 'worthwhile', label: '2. สิ่งที่ทำมีคุณค่า', color: '#2563EB', rev: false },
      { key: 'happy', label: '3. ความสุข', color: '#6D28D9', rev: false },
      { key: 'anxiety', label: '4. ความวิตกกังวล (ยิ่งน้อยยิ่งดี)', color: '#D97706', rev: true }
    ];
    const ons4TabHtml = `<div class="stack">
      <div class="card card-accent-elder stack-sm">
        <div class="row-between" style="gap:8px;flex-wrap:wrap">
          <h3>สุขภาวะทางใจล่าสุด (ONS4 · 0–10)</h3>
          <button type="button" class="btn btn-pri btn-sm" id="hl-go-ons4">${hDoneMap.ons4 ? 'แก้ไขคะแนนจิตใจวันนี้' : 'ประเมินจิตใจวันนี้'}</button>
        </div>
        <p class="small">ประเมินแยก 4 ด้าน ไม่มีคะแนนรวม (ด้านที่ 1–3 คะแนนยิ่งสูงยิ่งดี · ด้านที่ 4 ความวิตกกังวล คะแนนยิ่งน้อยยิ่งดี)</p>
        ${latestSc ? `<div class="ons4-sum-grid">
          ${ONS4_DOMAINS.map(dm => {
            const v = latestSc[dm.key];
            const has = v !== null && v !== undefined && v !== '';
            const warn = has && (dm.rev ? Number(v) >= 7 : Number(v) <= 3);
            return `<div class="ons4-sum-tile ${warn ? 'warn' : ''}">
              <div class="small">${esc(dm.label)}</div>
              <div style="font-family:'Prompt',sans-serif;font-size:20px;font-weight:700;color:${warn ? 'var(--red)' : dm.color}">${has ? esc(v) + ' / 10' : 'ข้าม'}</div>
            </div>`;
          }).join('')}
        </div>` : '<p class="small">ยังไม่มีข้อมูลประเมินสุขภาวะทางใจ กดปุ่ม "ประเมินจิตใจวันนี้" เพื่อเริ่มทำได้เลยค่ะ</p>'}
      </div>
      ${ONS4_DOMAINS.map(dm => `<div class="card stack-sm">
        <h3 style="font-size:15.5px;color:${dm.color}">${esc(dm.label)}</h3>
        ${svgOns4Chart(ons4Logs, dm.key, dm.color, dm.rev)}
      </div>`).join('')}
      <div class="card stack-sm">
        <h3>ประวัติการประเมินจิตใจ (ONS4)</h3>
        ${ons4Logs.length ? ons4Logs.slice().reverse().slice(0, 10).map(l => {
          const sc = parseOns4(l.value) || {};
          const f = k => (sc[k] !== null && sc[k] !== undefined && sc[k] !== '') ? sc[k] : '-';
          return `<div class="kv-row" style="align-items:flex-start;gap:8px">
            <span class="small">${esc(String(l.datetime).slice(0, 16))}</span>
            <span style="text-align:right;font-size:13.5px">พึงพอใจ <b>${f('life_sat')}</b> · คุณค่า <b>${f('worthwhile')}</b> · สุข <b>${f('happy')}</b> · กังวล <b>${f('anxiety')}</b>
              <br><span class="badge ${l.status === 'ควรติดตาม' ? 'badge-gold' : 'badge-ok'}">${esc(l.status || 'ปกติ')}</span>
            </span>
          </div>`;
        }).join('') : '<p class="small">ยังไม่มีประวัติการประเมินจิตใจ</p>'}
      </div>
    </div>`;

    const allHealthTabs = PHYS_TABS.concat([{ id: 'ons4', label: 'จิตใจ' }]);

    container.innerHTML = `<div class="stack">
      <div>
        <h1 style="display:flex;align-items:center;gap:8px">${icon('activity', 24)} สมุดสุขภาพ</h1>
        <p class="sub">บันทึกตามลำดับ: ความดัน &rarr; BEFAST &rarr; น้ำหนัก &rarr; ก้าวเดิน (ดู/แก้จิตใจได้ที่แท็บจิตใจ)</p>
      </div>
      ${elderSelector}

      <div class="guide-bar">
        <div class="guide-top">
          <span style="font-family:'Prompt',sans-serif;font-size:13.5px;font-weight:600;color:var(--teal-d)">
            ${physDoneCount === 4
              ? 'เยี่ยมมาก! บันทึกสุขภาพครบทั้ง 4 ด้านสำหรับวันนี้แล้วค่ะ'
              : (physDoneCount === 0
                ? 'แนะนำเริ่มที่: ' + esc(nextPhys.full)
                : 'บันทึกแล้ว ' + physDoneCount + '/4 ด้าน · ถัดไปแนะนำ: ' + esc(nextPhys.full))}
          </span>
          ${nextPhys && nextPhys.id !== tab
            ? `<button type="button" class="btn btn-pri btn-sm" id="hl-guide-jump" style="min-height:30px;padding:0 10px;font-size:12.5px">ไปทำเลย</button>`
            : `<span class="badge ${physDoneCount === 4 ? 'badge-ok' : 'badge-social'}">${physDoneCount}/4</span>`}
        </div>
        <div class="guide-track"><div class="guide-fill" style="width:${physPct}%"></div></div>
        <div class="small">${hDoneMap.ons4
          ? 'ด้านจิตใจประเมินวันนี้เรียบร้อยแล้ว · หากต้องการแก้ไขแตะแท็บ "จิตใจ" ได้ตลอดค่ะ'
          : 'ทำเท่าที่สะดวกได้เลยค่ะ หากยังไม่พร้อมสามารถข้ามบางหัวข้อไว้ก่อนได้'}</div>
      </div>

      <div class="tabs" style="grid-template-columns:repeat(5,1fr);gap:4px">
        ${allHealthTabs.map(t => `<button type="button" class="tab-btn ${tab === t.id ? 'active' : ''}" data-tab="${t.id}" style="font-size:12.5px;padding:8px 2px;display:flex;align-items:center;justify-content:center;gap:3px">
          ${hDoneMap[t.id] ? `<span class="done-dot">${icon('check', 10)}</span>` : ''}
          <span>${esc(t.label)}</span>
        </button>`).join('')}
      </div>

      ${tab === 'steps' ? renderStepsTab() : tab === 'befast' ? befastTabHtml : tab === 'ons4' ? ons4TabHtml : `
      <div class="card card-accent-elder stack">
        <h2 style="display:flex;align-items:center;gap:8px">${icon(meta.ic, 20)} บันทึก${meta.title}</h2>
        ${tab === 'bp' ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="field"><label for="hl-v1">ตัวบน (SYS)</label><input id="hl-v1" type="number" inputmode="numeric" placeholder="125"></div>
            <div class="field"><label for="hl-v2">ตัวล่าง (DIA)</label><input id="hl-v2" type="number" inputmode="numeric" placeholder="80"></div>
          </div>` : `
          <div class="field"><label for="hl-v1">${meta.title} (${meta.unit})</label><input id="hl-v1" type="number" step="0.1" inputmode="decimal" placeholder="56.5"></div>`}
        <button type="button" class="btn btn-pri btn-full" id="hl-save">${icon('checkCircle', 18)} บันทึกข้อมูลวันนี้</button>
        ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${icon(isAlert ? 'alert' : 'checkCircle', 18)} <span>${esc(msg)}</span></div>` : ''}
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
    if (sel) sel.onchange = () => { stopWalkTimer(); cancelAutoAdvance(); targetId = sel.value; msg = ''; load(); };
    const hlJump = container.querySelector('#hl-guide-jump');
    if (hlJump && nextPhys) hlJump.onclick = () => { stopWalkTimer(); cancelAutoAdvance(); tab = nextPhys.id; msg = ''; render(); };
    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { stopWalkTimer(); cancelAutoAdvance(); tab = b.dataset.tab; msg = ''; render(); });

    const applyOptimisticSteps = (val, addMode) => {
      const todayStr = todayYmdLocal();
      const nextTotal = addMode ? (Number(stepData.today_steps) || 0) + val : Math.max(Number(stepData.today_steps) || 0, val);
      stepData.today_steps = nextTotal;
      const ex = (stepData.logs || []).find(r => String(r.date).slice(0, 10) === todayStr);
      if (ex) ex.steps = nextTotal;
      else (stepData.logs = stepData.logs || []).push({ date: todayStr, steps: nextTotal });
      if (ctx.dailySummary && ctx.dailySummary.steps) {
        ctx.dailySummary.steps.today_steps = nextTotal;
        if (ctx.updateCachedSummary) ctx.updateCachedSummary(ctx.dailySummary);
      }
      return nextTotal;
    };

    if (tab === 'steps') {
      const wkBtn = container.querySelector('#wk-toggle');
      if (wkBtn) wkBtn.onclick = async () => {
        if (walk.running) {
          const durMin = Math.max(1, Math.round(walk.sec / 60));
          const estSteps = Math.max(Math.round(walk.distM / 0.65), Math.round(walk.sec * 1.4));
          const distM = Math.round(walk.distM);
          stopWalkTimer();
          walk.sec = 0; walk.distM = 0; walk.lastPos = null;
          const totalNow = applyOptimisticSteps(estSteps, true);
          scheduleHealthNext('steps', `บันทึกการเดินเพิ่ม ${estSteps.toLocaleString()} ก้าวแล้ว (รวมวันนี้ ${totalNow.toLocaleString()} ก้าว)`, false);
          const r = await call('syncSteps', { person_id: targetId, steps: estSteps, distance_m: distM, duration_min: durMin, source: 'liff_walk', add_mode: true });
          if (!r || !r.ok) { cancelAutoAdvance(); msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; isAlert = true; render(); }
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
        const totalNow = applyOptimisticSteps(val, false);
        scheduleHealthNext('steps', `บันทึกก้าวเดินวันนี้ ${totalNow.toLocaleString()} ก้าวเรียบร้อยค่ะ`, false);
        const r = await call('syncSteps', { person_id: targetId, steps: val, source: 'liff_manual' });
        if (!r || !r.ok) { cancelAutoAdvance(); msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; isAlert = true; render(); }
      };
      container.querySelectorAll('[data-qstep]').forEach(b => b.onclick = async () => {
        const val = parseInt(b.dataset.qstep, 10);
        const totalNow = applyOptimisticSteps(val, false);
        scheduleHealthNext('steps', `บันทึกก้าวเดินวันนี้ ${totalNow.toLocaleString()} ก้าวเรียบร้อยค่ะ`, false);
        const r = await call('syncSteps', { person_id: targetId, steps: val, source: 'liff_quick' });
        if (!r || !r.ok) { cancelAutoAdvance(); msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; isAlert = true; render(); }
      });
      const tg = container.querySelector('#st-toggle-guide');
      if (tg) tg.onclick = () => { showAutoGuide = !showAutoGuide; render(); };
      container.querySelectorAll('[data-os]').forEach(b => b.onclick = () => { guideOS = b.dataset.os; render(); });
      const copyTxt = (txt, label) => {
        navigator.clipboard && navigator.clipboard.writeText(txt);
        msg = 'คัดลอก ' + label + ' เรียบร้อยแล้ว'; isAlert = false; render();
      };
      const cpTk = container.querySelector('#cp-token');
      if (cpTk) cpTk.onclick = () => copyTxt(stepData.sync_token || '', 'Sync Token');
      const cpUrl = container.querySelector('#cp-url');
      if (cpUrl) cpUrl.onclick = () => copyTxt((window.ONJAI_CONFIG && window.ONJAI_CONFIG.GAS_URL) || '', 'Webhook URL');
      const cpAj = container.querySelector('#cp-android-json');
      if (cpAj) cpAj.onclick = () => copyTxt(JSON.stringify({ action: 'syncSteps', sync_token: stepData.sync_token || '', steps: '{steps}', source: 'android_macrodroid' }), 'JSON สำหรับ MacroDroid');
    } else if (tab === 'befast') {
      container.querySelectorAll('[data-bf]').forEach(b => b.onclick = () => { bfAnswers[b.dataset.bf] = b.dataset.val; msg = ''; render(); });
      container.querySelectorAll('[data-onset]').forEach(b => b.onclick = () => { bfOnset = b.dataset.onset; render(); });
      const bfOk = container.querySelector('#hl-bf-ok');
      if (bfOk) bfOk.onclick = async () => {
        BF_ITEMS.forEach(it => { bfAnswers[it.key] = 'ok'; });
        const dt = nowLocalStr();
        logs.push({ person_id: targetId, datetime: dt, type: 'befast', value: 'ปกติ 0/5', value2: '', status: 'ปกติ' });
        if (ctx.dailySummary) {
          ctx.dailySummary.today_befast = { value: 'ปกติ 0/5', datetime: dt, status: 'ปกติ' };
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(ctx.dailySummary);
        }
        scheduleHealthNext('befast', 'บันทึกผล BEFAST วันนี้แล้ว: ปกติครบทั้ง 5 ข้อ (0/5)', false);
        const r = await call('saveBefast', { person_id: targetId, symptoms: [], onset: '' });
        if (!r || !r.ok) { cancelAutoAdvance(); msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; isAlert = true; render(); }
      };
      const bfAlert = container.querySelector('#hl-bf-alert');
      if (bfAlert) bfAlert.onclick = async () => {
        const syms = BF_ITEMS.filter(it => bfAnswers[it.key] === 'yes').map(it => it.key);
        bfAlert.disabled = true; bfAlert.textContent = 'กำลังแจ้งด่วน...';
        const r = await call('saveBefast', { person_id: targetId, symptoms: syms, onset: bfOnset });
        if (r && r.ok) {
          logs.push({ person_id: targetId, datetime: r.datetime, type: 'befast', value: r.value, value2: bfOnset, status: 'วิกฤต' });
          msg = 'ส่งแจ้งเตือนฉุกเฉิน BEFAST ถึง อสม./ผู้ดูแลแล้ว (' + (r.notified || 0) + ' รายการ) กรุณาโทร 1669 ทันที';
        } else {
          msg = (r && r.error) || 'แจ้งเตือนไม่สำเร็จ กรุณาโทร 1669 ทันที';
        }
        isAlert = true;
        render();
      };
      const bfCall = container.querySelector('#hl-bf-call');
      if (bfCall) bfCall.onclick = () => openLineCall(callUrl);
    } else if (tab === 'ons4') {
      const goOns4 = container.querySelector('#hl-go-ons4');
      if (goOns4) goOns4.onclick = () => ctx.navigate('hub', { pid: targetId, sub: 'ons4' });
    } else {
      const saveBtn = container.querySelector('#hl-save');
      if (saveBtn) saveBtn.onclick = async () => {
        const v1 = container.querySelector('#hl-v1').value;
        const v2El = container.querySelector('#hl-v2');
        const v2 = v2El ? v2El.value : '';
        if (!v1) { msg = 'กรุณากรอกค่าตัวเลขก่อนบันทึก'; isAlert = true; return render(); }
        const n1 = Number(v1), n2 = v2 !== '' ? Number(v2) : '';
        let st = 'ปกติ', alertText = '';
        if (tab === 'bp') {
          if (n1 >= 180 || (n2 !== '' && n2 >= 120)) { st = 'วิกฤต'; alertText = 'ความดันสูงวิกฤต (' + n1 + '/' + n2 + ' mmHg)'; }
          else if (n1 >= 140 || (n2 !== '' && n2 >= 90)) { st = 'สูงกว่าเกณฑ์'; alertText = 'ความดันสูงกว่าเกณฑ์ (' + n1 + '/' + n2 + ' mmHg)'; }
        }
        const dt = nowLocalStr();
        logs.push({ person_id: targetId, datetime: dt, type: tab, value: n1, value2: n2, status: st });
        if (ctx.dailySummary) {
          if (tab === 'bp') ctx.dailySummary.latest_bp = { value: n1, value2: n2, datetime: dt, status: st };
          if (tab === 'weight') ctx.dailySummary.latest_weight = { value: n1, datetime: dt };
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(ctx.dailySummary);
        }
        scheduleHealthNext(tab, alertText ? `บันทึกแล้ว · ${alertText} (ระบบแจ้งผู้ดูแลแล้ว)` : `บันทึกเรียบร้อย · ผลอยู่ในเกณฑ์${st}`, !!alertText);
        const r = await call('addHealthLog', { person_id: targetId, type: tab, value: v1, value2: v2 });
        if (!r || !r.ok) { cancelAutoAdvance(); msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; isAlert = true; render(); }
      };
    }
  }

  await load();
};
