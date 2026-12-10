/**
 * หน้าหลักศูนย์รวมผู้สูงอายุ ("วันนี้สบายดีไหม" · Unified Elder Care Hub)
 * รวมเช็กอินความรู้สึก (ไอคอนสีหน้าชัดเจน) + บันทึกความดัน/น้ำตาล/ก้าวเดิน/น้ำหนัก + การ์ดสรุป 2x2 + SOS
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.hub = async function (container, ctx) {
  const { esc, thaiDate, call, icon, faceIcon } = window.OnjaiAPI;
  const targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || (ctx.me && ctx.me.code) || '';
  let summary = null;
  let quickType = ctx.params.sub || 'bp'; // bp | sugar | steps | weight
  if (['bp', 'sugar', 'steps', 'weight'].indexOf(quickType) < 0) quickType = 'bp';
  let msg = '';
  let isAlert = false;
  let showSosModal = false;

  async function load() {
    if (ctx.dailySummary && ctx.dailySummary.ok && (!targetId || ctx.dailySummary.person_id === targetId)) {
      summary = ctx.dailySummary;
      if (summary.carers) ctx.carers = summary.carers;
      render();
      return;
    }
    container.innerHTML = '<div class="stack"><div class="skel-card" style="height:126px"></div><div class="skel-card" style="height:175px"></div></div>';
    const res = await call('getDailySummary', { person_id: targetId });
    if (!res || !res.ok) {
      container.innerHTML = `<div class="card-alert">${icon('alert', 18)} <span>${esc((res && res.error) || 'โหลดข้อมูลไม่สำเร็จ')}</span></div>`;
      return;
    }
    summary = res;
    if (ctx.updateCachedSummary) ctx.updateCachedSummary(res);
    if (res.carers) ctx.carers = res.carers;
    render();
  }

  function renderQuickForm() {
    const bp = summary.latest_bp;
    const sg = summary.latest_sugar;
    const wt = summary.latest_weight;
    const st = summary.steps || { today_steps: 0, goal: 5000 };
    const pct = st.goal ? Math.min(100, Math.round((st.today_steps / st.goal) * 100)) : 0;

    if (quickType === 'bp') {
      return `<div class="stack-sm">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div>
            <label class="small" for="hub-sys" style="display:block;margin-bottom:4px;font-weight:600">ตัวบน (Sys)</label>
            <input id="hub-sys" type="number" inputmode="numeric" placeholder="เช่น 125" value="${bp ? esc(bp.value) : ''}">
          </div>
          <div>
            <label class="small" for="hub-dia" style="display:block;margin-bottom:4px;font-weight:600">ตัวล่าง (Dia)</label>
            <input id="hub-dia" type="number" inputmode="numeric" placeholder="เช่น 78" value="${bp ? esc(bp.value2) : ''}">
          </div>
        </div>
        <div class="small">ล่าสุด: <b>${bp ? esc(bp.value) + '/' + esc(bp.value2) + ' mmHg' : 'ยังไม่เคยบันทึก'}</b>${bp && bp.datetime ? ' (' + esc(String(bp.datetime).slice(0, 16)) + ')' : ''}</div>
      </div>`;
    }
    if (quickType === 'sugar') {
      return `<div class="stack-sm">
        <div>
          <label class="small" for="hub-sugar" style="display:block;margin-bottom:4px;font-weight:600">ค่าน้ำตาลในเลือด (mg/dL)</label>
          <input id="hub-sugar" type="number" inputmode="numeric" placeholder="เช่น 110" value="${sg ? esc(sg.value) : ''}">
        </div>
        <div class="small">ล่าสุด: <b>${sg ? esc(sg.value) + ' mg/dL' : 'ยังไม่เคยบันทึก'}</b>${sg && sg.datetime ? ' (' + esc(String(sg.datetime).slice(0, 16)) + ')' : ''}</div>
      </div>`;
    }
    if (quickType === 'steps') {
      return `<div class="stack-sm">
        <div>
          <label class="small" for="hub-steps" style="display:block;margin-bottom:4px;font-weight:600">จำนวนก้าวเดินวันนี้</label>
          <input id="hub-steps" type="number" inputmode="numeric" placeholder="เช่น 4200" value="${st.today_steps || ''}">
        </div>
        <div class="small">วันนี้ <b>${Number(st.today_steps || 0).toLocaleString()}</b> / ${Number(st.goal || 5000).toLocaleString()} ก้าว (${pct}%)</div>
      </div>`;
    }
    return `<div class="stack-sm">
      <div>
        <label class="small" for="hub-weight" style="display:block;margin-bottom:4px;font-weight:600">น้ำหนักตัว (กิโลกรัม)</label>
        <input id="hub-weight" type="number" inputmode="decimal" step="0.1" placeholder="เช่น 58.5" value="${wt ? esc(wt.value) : ''}">
      </div>
      <div class="small">ล่าสุด: <b>${wt ? esc(wt.value) + ' กก.' : 'ยังไม่เคยบันทึก'}</b>${wt && wt.datetime ? ' (' + esc(String(wt.datetime).slice(0, 16)) + ')' : ''}</div>
    </div>`;
  }

  function render() {
    const ck = summary.checkin;
    const ckVal = ck ? ck.value : '';
    const ckTime = ck && ck.datetime ? String(ck.datetime).slice(11, 16) + ' น.' : '';
    const ms = summary.meds_summary || { total: 0, taken: 0, next_med: null };
    const ap = summary.next_appt;
    const st = summary.steps || { today_steps: 0, goal: 5000 };
    const stepPct = st.goal ? Math.min(100, Math.round((st.today_steps / st.goal) * 100)) : 0;
    const totalVideos = (ctx.config && ctx.config.contents && ctx.config.contents.length) || 60;
    const row = (ctx.me && ctx.me.row) || (ctx.elders && ctx.elders[0]) || {};
    const emName = row.em_name || 'ผู้ดูแลและ อสม. ประจำหมู่บ้าน';
    const callUrl = (ctx.config && ctx.config.settings && ctx.config.settings.line_call_url) || 'https://lin.ee/u7qIa5U';

    const apptBadge = ap
      ? (ap.days_left === 0 ? 'วันนี้!' : ap.days_left === 1 ? 'พรุ่งนี้' : 'อีก ' + ap.days_left + ' วัน')
      : 'ยังไม่มีนัด';

    container.innerHTML = `<div class="stack">
      ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${icon(isAlert ? 'alert' : 'checkCircle', 18)} <span>${esc(msg)}</span></div>` : ''}

      <div class="card card-accent-elder stack-sm">
        <div class="row-between">
          <h2>วันนี้สบายดีไหมคะ?</h2>
          <span class="badge ${ckVal ? 'badge-ok' : 'badge-gold'}">${ckVal ? 'เช็กอินแล้ว ' + esc(ckTime) : 'รอเช็กอินวันนี้'}</span>
        </div>
        <div class="mood-grid">
          <button type="button" class="mood-btn ${ckVal === 'สบายดี' ? 'active-ok' : ''}" data-mood="สบายดี">
            ${faceIcon('ok', 44)}
            <span>สบายดี</span>
          </button>
          <button type="button" class="mood-btn ${ckVal === 'ไม่ค่อยสบาย' ? 'active-warn' : ''}" data-mood="ไม่ค่อยสบาย">
            ${faceIcon('unwell', 44)}
            <span>ไม่ค่อยสบาย</span>
          </button>
          <button type="button" class="mood-btn ${ckVal === 'อยากให้ช่วย' ? 'active-sos' : ''}" data-mood="อยากให้ช่วย">
            ${faceIcon('help', 44)}
            <span>อยากให้ช่วย</span>
          </button>
        </div>
      </div>

      <div class="card stack-sm">
        <div class="row-between">
          <h3 style="display:flex;align-items:center;gap:6px">${icon('activity', 20)} ลงบันทึกสุขภาพด่วน</h3>
          <button type="button" id="hub-go-graph" class="small" style="color:var(--teal);font-weight:600;background:none;border:0;cursor:pointer;padding:4px 0">ดูกราฟทั้งหมด &rarr;</button>
        </div>
        <div class="seg-bar">
          <button type="button" class="seg-pill ${quickType === 'bp' ? 'active' : ''}" data-qtype="bp">ความดัน</button>
          <button type="button" class="seg-pill ${quickType === 'sugar' ? 'active' : ''}" data-qtype="sugar">น้ำตาล</button>
          <button type="button" class="seg-pill ${quickType === 'steps' ? 'active' : ''}" data-qtype="steps">ก้าวเดิน</button>
          <button type="button" class="seg-pill ${quickType === 'weight' ? 'active' : ''}" data-qtype="weight">น้ำหนัก</button>
        </div>
        ${renderQuickForm()}
        <button type="button" class="btn btn-pri btn-full" id="hub-save-log">${icon('checkCircle', 18)} บันทึกข้อมูลวันนี้</button>
      </div>

      <div class="stack-sm">
        <span class="small" style="font-weight:600">ข้อมูลดูแลประจำวัน (แตะเพื่อเปิดดูรายละเอียด)</span>
        <div class="bento-grid">
          <button type="button" class="bento-tile" id="tile-meds">
            <div class="row-between" style="width:100%">
              <span class="bento-icon" style="background:var(--teal-l);color:var(--teal)">${icon('pill', 19)}</span>
              <span class="badge ${ms.total && ms.taken >= ms.total ? 'badge-ok' : 'badge-gold'}">${ms.taken}/${ms.total} รายการ</span>
            </div>
            <div>
              <b style="font-size:16px">ยาของฉัน</b>
              <div class="small" style="margin-top:2px">${ms.total === 0 ? 'ยังไม่มีรายการยา' : (ms.next_med ? 'ถัดไป ' + esc(ms.next_med.time || ms.next_med.slot || '') : 'กินครบแล้ววันนี้')}</div>
            </div>
          </button>

          <button type="button" class="bento-tile" id="tile-appt">
            <div class="row-between" style="width:100%">
              <span class="bento-icon" style="background:var(--gold-l);color:var(--gold-t)">${icon('calendar', 19)}</span>
              <span class="badge badge-gold">${esc(apptBadge)}</span>
            </div>
            <div>
              <b style="font-size:16px">นัดหมอถัดไป</b>
              <div class="small" style="margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${ap ? esc(thaiDate(ap.date)) + ' · ' + esc(ap.place || '') : 'ยังไม่มีใบนัดในระบบ'}</div>
            </div>
          </button>

          <button type="button" class="bento-tile" id="tile-steps">
            <div class="row-between" style="width:100%">
              <span class="bento-icon" style="background:var(--teal-l);color:var(--teal)">${icon('walk', 19)}</span>
              <span class="badge badge-ok">${stepPct}%</span>
            </div>
            <div>
              <b style="font-size:16px">ก้าวเดินวันนี้</b>
              <div class="small" style="margin-top:2px">${Number(st.today_steps || 0).toLocaleString()} / ${Number(st.goal || 5000).toLocaleString()} ก้าว</div>
            </div>
          </button>

          <button type="button" class="bento-tile" id="tile-contents">
            <div class="row-between" style="width:100%">
              <span class="bento-icon" style="background:var(--indigo-l);color:var(--indigo)">${icon('video', 19)}</span>
              <span class="badge badge-social">${totalVideos} คลิป</span>
            </div>
            <div>
              <b style="font-size:16px">คลังความรู้</b>
              <div class="small" style="margin-top:2px">วิดีโอสุขภาพผู้สูงวัย</div>
            </div>
          </button>
        </div>
      </div>

      <div class="stack-sm">
        <a href="${esc(callUrl)}" target="_blank" rel="noopener" class="btn btn-pri btn-full">
          ${icon('video', 18)}
          <span>โทร / วิดีโอคอลหาพยาบาลฟรี (LINE Call)</span>
        </a>
        <button type="button" class="sos-bar" id="hub-open-sos">
          ${icon('phone', 18)}
          <span>ขอความช่วยเหลือฉุกเฉิน (แจ้ง อสม./ลูกหลาน)</span>
        </button>
      </div>
    </div>

    ${showSosModal ? `<div class="sos-modal-backdrop" id="sos-backdrop">
      <div class="sos-modal-card">
        <div style="display:flex;align-items:center;gap:8px;color:var(--red);font-family:'Prompt',sans-serif;font-size:19px;font-weight:600">
          ${icon('alert', 22)} <span>ยืนยันการขอความช่วยเหลือ</span>
        </div>
        <p class="sub">ระบบจะส่งข้อความแจ้งเตือน อสม. และผู้ติดต่อฉุกเฉิน (<b>${esc(emName)}</b>) ทันที หรือเลือกโทร/วิดีโอคอลหาพยาบาลฟรีผ่าน LINE</p>
        <a href="${esc(callUrl)}" target="_blank" rel="noopener" class="btn btn-pri btn-full">${icon('video', 18)} โทร / วิดีโอคอลหาพยาบาลฟรี</a>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:2px">
          <button type="button" class="btn btn-sec" id="sos-cancel">ยกเลิก</button>
          <button type="button" class="btn btn-red" id="sos-confirm">แจ้งช่วยด่วน</button>
        </div>
      </div>
    </div>` : ''}`;

    container.querySelectorAll('[data-mood]').forEach(btn => {
      btn.onclick = async () => {
        const mood = btn.dataset.mood;
        if (mood === 'อยากให้ช่วย') {
          showSosModal = true;
          render();
          return;
        }
        btn.disabled = true;
        const r = await call('saveCheckin', { person_id: targetId, mood });
        if (r && r.ok) {
          summary.checkin = { value: r.mood, datetime: r.datetime, status: r.status };
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
          isAlert = mood !== 'สบายดี';
          msg = mood === 'สบายดี'
            ? 'บันทึกเช็กอินแล้วว่า "สบายดี" อย่าลืมดื่มน้ำและรับประทานยาตามเวลานะคะ'
            : 'บันทึกว่า "ไม่ค่อยสบาย" แล้ว ระบบแจ้งเตือน อสม./ผู้ดูแลให้ช่วยติดตามอาการแล้วค่ะ';
        } else {
          isAlert = true;
          msg = (r && r.error) || 'บันทึกไม่สำเร็จ';
        }
        render();
      };
    });

    container.querySelectorAll('[data-qtype]').forEach(btn => {
      btn.onclick = () => {
        quickType = btn.dataset.qtype;
        msg = '';
        render();
      };
    });

    const saveBtn = container.querySelector('#hub-save-log');
    if (saveBtn) {
      saveBtn.onclick = async () => {
        saveBtn.disabled = true;
        if (quickType === 'bp') {
          const sys = Number(container.querySelector('#hub-sys').value);
          const dia = Number(container.querySelector('#hub-dia').value);
          if (!sys || !dia) { isAlert = true; msg = 'กรุณากรอกความดันตัวบนและตัวล่าง'; render(); return; }
          const r = await call('addHealthLog', { person_id: targetId, type: 'bp', value: sys, value2: dia });
          isAlert = !r.ok || !!r.alertMsg;
          msg = !r.ok ? r.error : (r.alertMsg ? 'บันทึกแล้ว · ' + r.alertMsg + ' (แจ้งผู้ดูแลแล้ว)' : 'บันทึกความดัน ' + sys + '/' + dia + ' mmHg เรียบร้อยแล้ว');
        } else if (quickType === 'sugar') {
          const val = Number(container.querySelector('#hub-sugar').value);
          if (!val) { isAlert = true; msg = 'กรุณากรอกค่าน้ำตาลในเลือด'; render(); return; }
          const r = await call('addHealthLog', { person_id: targetId, type: 'sugar', value: val });
          isAlert = !r.ok || !!r.alertMsg;
          msg = !r.ok ? r.error : (r.alertMsg ? 'บันทึกแล้ว · ' + r.alertMsg + ' (แจ้งผู้ดูแลแล้ว)' : 'บันทึกค่าน้ำตาล ' + val + ' mg/dL เรียบร้อยแล้ว');
        } else if (quickType === 'steps') {
          const val = Number(container.querySelector('#hub-steps').value);
          if (!val || val < 0) { isAlert = true; msg = 'กรุณากรอกจำนวนก้าวเดิน'; render(); return; }
          const r = await call('syncSteps', { person_id: targetId, steps: val, source: 'hub_manual' });
          isAlert = !r.ok;
          msg = r.ok ? 'บันทึกก้าวเดินวันนี้ ' + Number(r.steps || val).toLocaleString() + ' ก้าวเรียบร้อยแล้ว' : r.error;
        } else {
          const val = Number(container.querySelector('#hub-weight').value);
          if (!val) { isAlert = true; msg = 'กรุณากรอกน้ำหนักตัว'; render(); return; }
          const r = await call('addHealthLog', { person_id: targetId, type: 'weight', value: val });
          isAlert = !r.ok;
          msg = r.ok ? 'บันทึกน้ำหนัก ' + val + ' กก. เรียบร้อยแล้ว' : r.error;
        }
        const fresh = await call('getDailySummary', { person_id: targetId });
        if (fresh && fresh.ok) {
          summary = fresh;
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(fresh);
        }
        render();
      };
    }

    const goGraph = container.querySelector('#hub-go-graph');
    if (goGraph) goGraph.onclick = () => ctx.navigate('health', { pid: targetId, tab: quickType });
    const tMeds = container.querySelector('#tile-meds');
    if (tMeds) tMeds.onclick = () => ctx.navigate('meds', { pid: targetId, sub: 'meds' });
    const tAppt = container.querySelector('#tile-appt');
    if (tAppt) tAppt.onclick = () => ctx.navigate('meds', { pid: targetId, sub: 'appt' });
    const tSteps = container.querySelector('#tile-steps');
    if (tSteps) tSteps.onclick = () => ctx.navigate('health', { pid: targetId, tab: 'steps' });
    const tCont = container.querySelector('#tile-contents');
    if (tCont) tCont.onclick = () => ctx.navigate('contents', {});

    const openSos = container.querySelector('#hub-open-sos');
    if (openSos) openSos.onclick = () => { showSosModal = true; render(); };

    const sosCancel = container.querySelector('#sos-cancel');
    if (sosCancel) sosCancel.onclick = () => { showSosModal = false; render(); };

    const sosConfirm = container.querySelector('#sos-confirm');
    if (sosConfirm) {
      sosConfirm.onclick = async () => {
        sosConfirm.disabled = true;
        sosConfirm.textContent = 'กำลังแจ้งเตือน...';
        const sendSos = async (lat, lng) => {
          const r = await call('saveCheckin', { person_id: targetId, mood: 'อยากให้ช่วย', lat: lat || '', lng: lng || '' });
          showSosModal = false;
          if (r && r.ok) {
            summary.checkin = { value: 'อยากให้ช่วย', datetime: r.datetime, status: 'ฉุกเฉิน' };
            isAlert = true;
            msg = 'ส่งสัญญาณขอความช่วยเหลือถึง อสม. และผู้ดูแลเรียบร้อยแล้ว (' + (r.notified || 0) + ' รายการ) หากฉุกเฉินมากโทร 1669';
          } else {
            isAlert = true;
            msg = (r && r.error) || 'แจ้งเตือนไม่สำเร็จ กรุณาโทร 1669';
          }
          render();
        };
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            pos => sendSos(pos.coords.latitude, pos.coords.longitude),
            () => sendSos('', ''),
            { timeout: 4000 }
          );
        } else {
          await sendSos('', '');
        }
      };
    }
  }

  await load();
};
