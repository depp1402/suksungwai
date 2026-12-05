/**
 * หน้ายาของฉัน (Meds) — แสดงรายการยาประจำวันพร้อมวงแหวนความคืบหน้าและปุ่มกด "กินยาแล้ว"
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.meds = async function (container, ctx) {
  const { esc, thaiDate, call, icon } = window.OnjaiAPI;
  const targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || ctx.me.code;
  let data = { meds: [], todayLogs: [], date: '' };

  async function load() {
    container.innerHTML = '<p class="sub">กำลังโหลดรายการยาวันนี้...</p>';
    const res = await call('getMeds', { person_id: targetId });
    if (!res.ok) { container.innerHTML = `<div class="card-alert">${icon('alert', 18)} ${esc(res.error)}</div>`; return; }
    data = res;
    render();
  }

  function render() {
    const takenIds = new Set((data.todayLogs || []).map(l => l.med_id));
    const total = data.meds.length;
    const doneCount = data.meds.filter(m => takenIds.has(m.med_id)).length;
    const elder = ctx.elders.find(e => e.person_id === targetId);
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    let html = `<div class="stack">
      <div>
        <h1 style="display:flex;align-items:center;gap:8px">${icon('pill', 24)} ยาของฉันวันนี้</h1>
        <p class="sub">${elder ? esc(elder.name) + ' · ' : ''}${thaiDate(data.date)}</p>
      </div>`;

    if (total > 0) {
      const dashOff = Math.round(201 * (1 - pct / 100));
      html += `<div class="card-soft">
        <div class="row-between">
          <div class="stack-sm" style="gap:4px">
            <span class="small" style="color:var(--teal-d);font-weight:600">ความคืบหน้าการกินยา</span>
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
      html += `<div class="card card-accent-elder stack-sm">
        <b>ยังไม่มีรายการยาในระบบ</b>
        <p class="sub">ถ่ายรูปซองยาส่งเข้ามาในแชท LINE ได้เลยค่ะ เจ้าหน้าที่จะช่วยบันทึกรายการยาให้</p>
      </div>`;
    } else {
      html += '<div class="stack-sm">' + data.meds.map(m => {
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

    html += `<button type="button" class="btn btn-sec btn-full" id="go-health">${icon('activity', 18)} ไปที่สมุดสุขภาพ (ก้าวเดิน / ความดัน / น้ำตาล)</button>
    </div>`;

    container.innerHTML = html;
    container.querySelectorAll('[data-take]').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = 'กำลังบันทึก...';
        const r = await call('logMed', { person_id: targetId, med_id: btn.dataset.take, slot: btn.dataset.slot });
        if (r.ok) await load();
      };
    });
    const gh = container.querySelector('#go-health');
    if (gh) gh.onclick = () => ctx.navigate('health', { pid: targetId });
  }

  await load();
};
