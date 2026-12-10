/**
 * หน้าหลักศูนย์รวมผู้สูงอายุ ("วันนี้สบายดีไหม" · Unified Elder Care Hub)
 * เช็กอิน 5 ระดับ (แถว 3+2 ปุ่มใหญ่) + บันทึกเร็วทันที Optimistic UI (ความดัน/ก้าวเดิน/น้ำหนัก/BEFAST) + การ์ดสรุป 2x2 + LINE Call & SOS
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.hub = async function (container, ctx) {
  const { esc, thaiDate, call, icon, faceIcon, befastIcon, openLineCall } = window.OnjaiAPI;
  const targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || (ctx.me && ctx.me.code) || '';

  const MOODS = [
    { lvl: 5, cls: 'active-m5', label: 'ดีมาก' },
    { lvl: 4, cls: 'active-m4', label: 'สบายดี' },
    { lvl: 3, cls: 'active-m3', label: 'เฉยๆ' },
    { lvl: 2, cls: 'active-m2', label: 'ไม่ค่อยสบาย' },
    { lvl: 1, cls: 'active-m1', label: 'อยากให้ช่วย' }
  ];

  const BF_ITEMS = [
    { key: 'B', code: 'B · การทรงตัว', q: 'เดินเซ ทรงตัวไม่อยู่ หรือเวียนหัวบ้านหมุนเฉียบพลัน?' },
    { key: 'E', code: 'E · การมองเห็น', q: 'ตามัว มองเห็นภาพซ้อน หรือมองไม่เห็นเฉียบพลัน?' },
    { key: 'F', code: 'F · ใบหน้า', q: 'ยิ้มแล้วมุมปากตก หรือหน้าเบี้ยวข้างใดข้างหนึ่ง?' },
    { key: 'A', code: 'A · แขนขาอ่อนแรง', q: 'ยกแขนไม่ขึ้น แขนหรือขาอ่อนแรง/ชาครึ่งซีก?' },
    { key: 'S', code: 'S · การพูด', q: 'พูดไม่ชัด ลิ้นแข็ง นึกคำไม่ออก หรือฟังไม่เข้าใจ?' }
  ];

  let summary = null;
  let quickType = ctx.params.sub || 'bp'; // bp | steps | weight | befast
  if (['bp', 'steps', 'weight', 'befast'].indexOf(quickType) < 0) quickType = 'bp';
  let bfAnswers = {};
  let bfOnset = 'เพิ่งเป็นเมื่อสักครู่';
  let msg = '';
  let isAlert = false;
  let showSosModal = false;

  function nowLocalStr() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':00';
  }

  async function load() {
    if (ctx.dailySummary && ctx.dailySummary.ok && (!targetId || ctx.dailySummary.person_id === targetId)) {
      summary = ctx.dailySummary;
      if (summary.carers) ctx.carers = summary.carers;
      render();
      return;
    }
    container.innerHTML = '<div class="stack"><div class="skel-card" style="height:135px"></div><div class="skel-card" style="height:175px"></div></div>';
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

  function renderBefastPanel(callUrl) {
    const pos = BF_ITEMS.filter(it => bfAnswers[it.key] === 'yes');
    const hasRisk = pos.length > 0;
    return `<div class="stack-sm">
      ${hasRisk ? `
        <div class="bf-alert-box">
          <div class="row-between" style="flex-wrap:wrap;gap:6px">
            <b style="color:var(--red);font-size:17px">T · เวลาคือชีวิต! พบอาการ ${pos.length} ข้อ</b>
            <span class="badge badge-bed">Golden Hour 4.5 ชม.</span>
          </div>
          <div class="small" style="color:#7F1D1D">อาการที่พบ: <b>${pos.map(x => esc(x.code)).join(', ')}</b></div>
          <div>
            <div class="small" style="color:#991B1B;font-weight:600;margin-bottom:6px">เริ่มมีอาการตั้งแต่เมื่อไหร่?</div>
            <div class="time-pills">
              ${['เพิ่งเป็นเมื่อสักครู่', 'ไม่เกิน 1 ชม.', '1–4 ชม.', 'มากกว่า 4 ชม.'].map(t => `
                <button type="button" class="time-pill ${bfOnset === t ? 'active' : ''}" data-onset="${esc(t)}">${esc(t)}</button>
              `).join('')}
            </div>
          </div>
          <a href="tel:1669" class="btn btn-red btn-full">${icon('phone', 18)} โทร 1669 เรียกรถฉุกเฉินทันที</a>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button type="button" class="btn btn-red btn-sm" id="bf-send-alert" style="background:#991B1B">แจ้ง อสม./ญาติด่วน</button>
            <button type="button" class="btn btn-pri btn-sm" id="bf-video-call">${icon('video', 15)} วิดีโอคอลพยาบาล</button>
          </div>
        </div>
      ` : `
        <p class="small">ประเมินอาการเตือนโรคหลอดเลือดสมองด้วยตนเอง หากพบอาการแม้เพียง 1 ข้อ ระบบจะแสดงปุ่มขอความช่วยเหลือทันที</p>
        <button type="button" class="btn btn-pri btn-full" id="bf-all-ok">${icon('checkCircle', 18)} วันนี้ปกติครบทั้ง 5 ข้อ</button>
      `}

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
    </div>`;
  }

  function renderQuickForm(callUrl) {
    const bp = summary.latest_bp;
    const wt = summary.latest_weight;
    const st = summary.steps || { today_steps: 0, goal: 5000 };
    const pct = st.goal ? Math.min(100, Math.round((st.today_steps / st.goal) * 100)) : 0;

    if (quickType === 'befast') return renderBefastPanel(callUrl);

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
        <button type="button" class="btn btn-pri btn-full" id="hub-save-log">${icon('checkCircle', 18)} บันทึกข้อมูลวันนี้</button>
      </div>`;
    }
    if (quickType === 'steps') {
      return `<div class="stack-sm">
        <div>
          <label class="small" for="hub-steps" style="display:block;margin-bottom:4px;font-weight:600">จำนวนก้าวเดินวันนี้</label>
          <input id="hub-steps" type="number" inputmode="numeric" placeholder="เช่น 4200" value="${st.today_steps || ''}">
        </div>
        <div class="small">วันนี้ <b>${Number(st.today_steps || 0).toLocaleString()}</b> / ${Number(st.goal || 5000).toLocaleString()} ก้าว (${pct}%)</div>
        <button type="button" class="btn btn-pri btn-full" id="hub-save-log">${icon('checkCircle', 18)} บันทึกข้อมูลวันนี้</button>
      </div>`;
    }
    return `<div class="stack-sm">
      <div>
        <label class="small" for="hub-weight" style="display:block;margin-bottom:4px;font-weight:600">น้ำหนักตัว (กิโลกรัม)</label>
        <input id="hub-weight" type="number" inputmode="decimal" step="0.1" placeholder="เช่น 58.5" value="${wt ? esc(wt.value) : ''}">
      </div>
      <div class="small">ล่าสุด: <b>${wt ? esc(wt.value) + ' กก.' : 'ยังไม่เคยบันทึก'}</b>${wt && wt.datetime ? ' (' + esc(String(wt.datetime).slice(0, 16)) + ')' : ''}</div>
      <button type="button" class="btn btn-pri btn-full" id="hub-save-log">${icon('checkCircle', 18)} บันทึกข้อมูลวันนี้</button>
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
          <h2>วันนี้รู้สึกอย่างไรคะ?</h2>
          <span class="badge ${ckVal ? 'badge-ok' : 'badge-gold'}">${ckVal ? esc(ckVal) + (ckTime ? ' · ' + esc(ckTime) : '') : 'รอเช็กอินวันนี้'}</span>
        </div>
        <div class="mood-grid-top3">
          ${MOODS.slice(0, 3).map(m => `<button type="button" class="mood-btn ${ckVal === m.label ? m.cls : ''}" data-mood="${esc(m.label)}" data-lvl="${m.lvl}">
            ${faceIcon(m.lvl, 40)}
            <span>${esc(m.label)}</span>
          </button>`).join('')}
        </div>
        <div class="mood-grid-bot2">
          ${MOODS.slice(3).map(m => `<button type="button" class="mood-btn mood-btn-wide ${ckVal === m.label ? m.cls : ''}" data-mood="${esc(m.label)}" data-lvl="${m.lvl}">
            ${faceIcon(m.lvl, 36)}
            <span>${esc(m.label)}</span>
          </button>`).join('')}
        </div>
      </div>

      <div class="card stack-sm">
        <div class="row-between">
          <h3 style="display:flex;align-items:center;gap:6px">${icon('activity', 20)} ลงบันทึกสุขภาพและเช็กอาการ</h3>
          <button type="button" id="hub-go-graph" class="small" style="color:var(--teal);font-weight:600;background:none;border:0;cursor:pointer;padding:4px 0">ดูกราฟทั้งหมด &rarr;</button>
        </div>
        <div class="seg-bar">
          <button type="button" class="seg-pill ${quickType === 'bp' ? 'active' : ''}" data-qtype="bp">ความดัน</button>
          <button type="button" class="seg-pill ${quickType === 'steps' ? 'active' : ''}" data-qtype="steps">ก้าวเดิน</button>
          <button type="button" class="seg-pill ${quickType === 'weight' ? 'active' : ''}" data-qtype="weight">น้ำหนัก</button>
          <button type="button" class="seg-pill befast-pill ${quickType === 'befast' ? 'active' : ''}" data-qtype="befast">BEFAST</button>
        </div>
        ${renderQuickForm(callUrl)}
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
        <button type="button" class="btn btn-pri btn-full" id="hub-line-call">
          ${icon('video', 18)}
          <span>โทร / วิดีโอคอลหาพยาบาลฟรี (LINE Call)</span>
        </button>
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
        <button type="button" class="btn btn-pri btn-full" id="sos-line-call">${icon('video', 18)} โทร / วิดีโอคอลหาพยาบาลฟรี</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:2px">
          <button type="button" class="btn btn-sec" id="sos-cancel">ยกเลิก</button>
          <button type="button" class="btn btn-red" id="sos-confirm">แจ้งช่วยด่วน</button>
        </div>
      </div>
    </div>` : ''}`;

    // 5-Level Check-in with Instant Optimistic UI (single backend call)
    container.querySelectorAll('[data-mood]').forEach(btn => {
      btn.onclick = async () => {
        const mood = btn.dataset.mood;
        const level = Number(btn.dataset.lvl);
        if (mood === 'อยากให้ช่วย') {
          showSosModal = true;
          render();
          return;
        }
        const localDt = nowLocalStr();
        summary.checkin = { value: mood, datetime: localDt, status: mood === 'ไม่ค่อยสบาย' ? 'เตือน' : 'ปกติ' };
        if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
        isAlert = mood === 'ไม่ค่อยสบาย';
        msg = mood === 'ไม่ค่อยสบาย'
          ? 'บันทึกว่า "ไม่ค่อยสบาย" แล้ว กำลังแจ้งเตือน อสม./ผู้ดูแลให้ช่วยติดตามอาการค่ะ'
          : 'บันทึกความรู้สึก "' + mood + '" เรียบร้อยแล้วค่ะ';
        render();

        const r = await call('saveCheckin', { person_id: targetId, mood, level });
        if (r && r.ok) {
          summary.checkin = { value: r.mood, datetime: r.datetime, status: r.status };
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
        } else {
          isAlert = true;
          msg = (r && r.error) || 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
          render();
        }
      };
    });

    container.querySelectorAll('[data-qtype]').forEach(btn => {
      btn.onclick = () => { quickType = btn.dataset.qtype; msg = ''; render(); };
    });

    // BEFAST handlers
    container.querySelectorAll('[data-bf]').forEach(btn => {
      btn.onclick = () => { bfAnswers[btn.dataset.bf] = btn.dataset.val; msg = ''; render(); };
    });
    container.querySelectorAll('[data-onset]').forEach(btn => {
      btn.onclick = () => { bfOnset = btn.dataset.onset; render(); };
    });
    const bfAllOk = container.querySelector('#bf-all-ok');
    if (bfAllOk) {
      bfAllOk.onclick = async () => {
        BF_ITEMS.forEach(it => { bfAnswers[it.key] = 'ok'; });
        isAlert = false;
        msg = 'บันทึกผล BEFAST วันนี้แล้ว: ปกติครบทั้ง 5 ข้อ (0/5)';
        render();
        const r = await call('saveBefast', { person_id: targetId, symptoms: [], onset: '' });
        if (!r || !r.ok) { isAlert = true; msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; render(); }
      };
    }
    const bfSend = container.querySelector('#bf-send-alert');
    if (bfSend) {
      bfSend.onclick = async () => {
        const syms = BF_ITEMS.filter(it => bfAnswers[it.key] === 'yes').map(it => it.key);
        bfSend.disabled = true;
        bfSend.textContent = 'กำลังแจ้งด่วน...';
        const r = await call('saveBefast', { person_id: targetId, symptoms: syms, onset: bfOnset });
        isAlert = true;
        msg = (r && r.ok)
          ? 'ส่งสัญญาณฉุกเฉิน BEFAST ถึง อสม. และผู้ดูแลแล้ว (' + (r.notified || 0) + ' รายการ) กรุณาโทร 1669 ทันที'
          : ((r && r.error) || 'แจ้งเตือนไม่สำเร็จ กรุณาโทร 1669 ทันที');
        render();
      };
    }
    const bfVid = container.querySelector('#bf-video-call');
    if (bfVid) bfVid.onclick = () => openLineCall(callUrl);

    // Instant Optimistic Save for BP / Steps / Weight (1 single API call, zero 2nd round-trip!)
    const saveBtn = container.querySelector('#hub-save-log');
    if (saveBtn) {
      saveBtn.onclick = async () => {
        const localDt = nowLocalStr();
        if (quickType === 'bp') {
          const sys = Number(container.querySelector('#hub-sys').value);
          const dia = Number(container.querySelector('#hub-dia').value);
          if (!sys || !dia) { isAlert = true; msg = 'กรุณากรอกความดันตัวบนและตัวล่าง'; render(); return; }
          const high = sys >= 140 || dia >= 90;
          summary.latest_bp = { value: sys, value2: dia, datetime: localDt, status: high ? 'สูงกว่าเกณฑ์' : 'ปกติ' };
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
          isAlert = high;
          msg = high
            ? 'บันทึกความดัน ' + sys + '/' + dia + ' mmHg แล้ว · สูงกว่าเกณฑ์ (ระบบแจ้งผู้ดูแลแล้ว)'
            : 'บันทึกความดัน ' + sys + '/' + dia + ' mmHg เรียบร้อยแล้ว';
          render();
          const r = await call('addHealthLog', { person_id: targetId, type: 'bp', value: sys, value2: dia });
          if (!r || !r.ok) { isAlert = true; msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; render(); }
        } else if (quickType === 'steps') {
          const val = Number(container.querySelector('#hub-steps').value);
          if (!val || val < 0) { isAlert = true; msg = 'กรุณากรอกจำนวนก้าวเดิน'; render(); return; }
          summary.steps = Object.assign({}, summary.steps, { today_steps: Math.max(Number((summary.steps && summary.steps.today_steps) || 0), val) });
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
          isAlert = false;
          msg = 'บันทึกก้าวเดินวันนี้ ' + Number(summary.steps.today_steps).toLocaleString() + ' ก้าวเรียบร้อยแล้ว';
          render();
          const r = await call('syncSteps', { person_id: targetId, steps: val, source: 'hub_manual' });
          if (!r || !r.ok) { isAlert = true; msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; render(); }
        } else {
          const val = Number(container.querySelector('#hub-weight').value);
          if (!val) { isAlert = true; msg = 'กรุณากรอกน้ำหนักตัว'; render(); return; }
          summary.latest_weight = { value: val, datetime: localDt };
          if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
          isAlert = false;
          msg = 'บันทึกน้ำหนัก ' + val + ' กก. เรียบร้อยแล้ว';
          render();
          const r = await call('addHealthLog', { person_id: targetId, type: 'weight', value: val });
          if (!r || !r.ok) { isAlert = true; msg = (r && r.error) || 'บันทึกไม่สำเร็จ'; render(); }
        }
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

    const lcBtn = container.querySelector('#hub-line-call');
    if (lcBtn) lcBtn.onclick = () => openLineCall(callUrl);
    const sosLcBtn = container.querySelector('#sos-line-call');
    if (sosLcBtn) sosLcBtn.onclick = () => openLineCall(callUrl);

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
          const r = await call('saveCheckin', { person_id: targetId, mood: 'อยากให้ช่วย', level: 1, lat: lat || '', lng: lng || '' });
          showSosModal = false;
          if (r && r.ok) {
            summary.checkin = { value: 'อยากให้ช่วย', datetime: r.datetime, status: 'ฉุกเฉิน' };
            if (ctx.updateCachedSummary) ctx.updateCachedSummary(summary);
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
