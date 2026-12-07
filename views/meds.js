/**
 * หน้ายาของฉันและใบนัดหมอ (Meds & Appointments)
 * แสดงรายการยาประจำวันพร้อมวงแหวนความคืบหน้า + สลับดูตารางนัดหมอได้ในหน้าเดียว
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.meds = async function (container, ctx) {
  const { esc, thaiDate, call, icon } = window.OnjaiAPI;
  const targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || ctx.me.code;
  let sub = ctx.params.sub === 'appt' ? 'appt' : 'meds';
  let data = { meds: [], todayLogs: [], appointments: [], date: '' };

  async function load() {
    container.innerHTML = '<p class="sub">กำลังโหลดรายการยาและใบนัดหมอ...</p>';
    const res = await call('getMeds', { person_id: targetId });
    if (!res.ok) { container.innerHTML = `<div class="card-alert">${icon('alert', 18)} ${esc(res.error)}</div>`; return; }
    data = res;
    render();
  }

  function renderMedsSub() {
    const takenIds = new Set((data.todayLogs || []).map(l => l.med_id));
    const total = (data.meds || []).length;
    const doneCount = (data.meds || []).filter(m => takenIds.has(m.med_id)).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    let out = '';
    if (total > 0) {
      const dashOff = Math.round(201 * (1 - pct / 100));
      out += `<div class="card-soft">
        <div class="row-between">
          <div class="stack-sm" style="gap:4px">
            <span class="small" style="color:var(--teal-d);font-weight:600">ความคืบหน้าการกินยาวันนี้</span>
            <b style="font-size:22px;color:var(--teal-d)">${doneCount} / ${total} รายการ</b>
            <span class="badge ${doneCount === total ? 'badge-ok' : 'badge-gold'}" style="align-self:flex-start">${doneCount === total ? icon('checkCircle', 15) + ' กินครบแล้ววันนี้' : 'ยังเหลือ ' + (total - doneCount) + ' รายการ'}</span>
          </div>
          <svg width="76" height="76" viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="32" fill="none" stroke="#DCECE8" stroke-width="9"/>
            <circle cx="40" cy="40" r="32" fill="none" stroke="#0F766E" stroke-width="9" stroke-linecap="round" stroke-dasharray="201" stroke-dashoffset="${dashOff}" transform="rotate(-90 40 40)"/>
            <text x="40" y="45" text-anchor="middle" font-size="16" font-weight="700" fill="#0B5D51">${pct}%</text>
          </svg>
        </div>
      </div>`;
    }

    if (!total) {
      out += `<div class="card card-accent-elder stack-sm">
        <b>ยังไม่มีรายการยาในระบบ</b>
        <p class="sub">ถ่ายรูปซองยาส่งเข้ามาในแชท LINE ได้เลยค่ะ เจ้าหน้าที่จะช่วยบันทึกรายการยาให้</p>
      </div>`;
    } else {
      out += '<div class="stack-sm">' + data.meds.map(m => {
        const log = (data.todayLogs || []).find(l => l.med_id === m.med_id);
        const isTaken = !!log;
        return `<div class="med-item ${isTaken ? 'taken' : ''}">
          <div class="stack-sm" style="gap:2px">
            <span class="small" style="color:var(--teal-d);font-weight:600;display:flex;align-items:center;gap:5px">${icon('pill', 14)} ${esc(m.slot || '')} ${m.time ? '· ' + esc(m.time) + ' น.' : ''}</span>
            <b style="font-size:19px">${esc(m.name)}</b>
            <span class="sub" style="font-size:16px">${esc(m.dose || '')}${m.note ? ' · ' + esc(m.note) : ''}</span>
            ${isTaken ? `<span class="small" style="color:var(--teal-d);font-weight:600">${icon('check', 14)} กินแล้วเวลา ${esc(String(log.taken_at).slice(11, 16))} น.</span>` : ''}
          </div>
          <button type="button" class="btn ${isTaken ? 'btn-sec' : 'btn-pri'} btn-sm" data-take="${esc(m.med_id)}" data-slot="${esc(m.slot || '')}" ${isTaken ? 'disabled' : ''}>
            ${isTaken ? icon('check', 16) + ' กินแล้ว' : icon('checkCircle', 16) + ' กดกินยา'}
          </button>
        </div>`;
      }).join('') + '</div>';
    }
    return out;
  }

  function renderApptsSub() {
    const appts = data.appointments || [];
    if (!appts.length) {
      return `<div class="card card-accent-elder stack-sm">
        <b>ยังไม่มีกำหนดนัดหมอที่กำลังจะมาถึง</b>
        <p class="sub">หากมีใบนัดครั้งต่อไป สามารถถ่ายรูปใบนัดส่งเข้าแชท LINE ให้เจ้าหน้าที่ช่วยบันทึกเตือนล่วงหน้าได้ค่ะ</p>
      </div>`;
    }
    return '<div class="stack-sm">' + appts.map(a => {
      const badgeText = a.days_left === 0 ? 'วันนี้!' : a.days_left === 1 ? 'พรุ่งนี้' : 'อีก ' + a.days_left + ' วัน';
      return `<div class="appt-card">
        <div class="row-between">
          <b style="font-size:18px">${esc(a.place || 'นัดตรวจตามแพทย์สั่ง')}</b>
          <span class="badge ${a.days_left <= 1 ? 'badge-bed' : 'badge-gold'}">${esc(badgeText)}</span>
        </div>
        <div style="color:var(--teal-d);font-weight:600;display:flex;align-items:center;gap:6px">
          ${icon('calendar', 16)} <span>${esc(thaiDate(a.date))}${a.time ? ' เวลา ' + esc(a.time) + ' น.' : ''}</span>
        </div>
        ${a.note ? `<div class="small" style="background:var(--gold-l);color:var(--gold-t);padding:8px 10px;border-radius:10px;font-weight:600">คำแนะนำ: ${esc(a.note)}</div>` : ''}
      </div>`;
    }).join('') + '</div>';
  }

  function render() {
    const elder = ctx.elders.find(e => e.person_id === targetId);
    const medsCount = (data.meds || []).length;
    const apptCount = (data.appointments || []).length;

    container.innerHTML = `<div class="stack">
      <div>
        <h1 style="display:flex;align-items:center;gap:8px">${icon(sub === 'appt' ? 'calendar' : 'pill', 24)} ${sub === 'appt' ? 'นัดหมอของฉัน' : 'ยาของฉันวันนี้'}</h1>
        <p class="sub">${elder ? esc(elder.name) + ' · ' : ''}${thaiDate(data.date)}</p>
      </div>

      <div class="seg-bar">
        <button type="button" class="seg-pill ${sub === 'meds' ? 'active' : ''}" data-sub="meds">ยาของฉัน (${medsCount})</button>
        <button type="button" class="seg-pill ${sub === 'appt' ? 'active' : ''}" data-sub="appt">นัดหมอ (${apptCount})</button>
      </div>

      ${sub === 'meds' ? renderMedsSub() : renderApptsSub()}
    </div>`;

    container.querySelectorAll('[data-sub]').forEach(btn => {
      btn.onclick = () => { sub = btn.dataset.sub; render(); };
    });

    container.querySelectorAll('[data-take]').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = 'กำลังบันทึก...';
        const r = await call('logMed', { person_id: targetId, med_id: btn.dataset.take, slot: btn.dataset.slot });
        if (r.ok) await load();
      };
    });
  }

  await load();
};
