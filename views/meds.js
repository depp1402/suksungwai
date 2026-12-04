/**
 * หน้ายาของฉัน (Meds) — แสดงรายการยาประจำวันพร้อมปุ่มกด "กินแล้ว" บันทึกลง med_logs
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.meds = async function (container, ctx) {
  const { esc, thaiDate, call } = window.OnjaiAPI;
  const targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || ctx.me.code;
  let data = { meds: [], todayLogs: [], date: '' };

  async function load() {
    container.innerHTML = '<p class="sub">กำลังโหลดรายการยาวันนี้...</p>';
    const res = await call('getMeds', { person_id: targetId });
    if (!res.ok) { container.innerHTML = `<div class="card-alert">${esc(res.error)}</div>`; return; }
    data = res;
    render();
  }

  function render() {
    const takenIds = new Set((data.todayLogs || []).map(l => l.med_id));
    const total = data.meds.length;
    const doneCount = data.meds.filter(m => takenIds.has(m.med_id)).length;
    const elder = ctx.elders.find(e => e.person_id === targetId);

    let html = `<div class="stack">
      <div>
        <h1>ยาของฉันวันนี้</h1>
        <p class="sub">${elder ? esc(elder.name) + ' · ' : ''}${thaiDate(data.date)}</p>
      </div>`;

    if (total > 0) {
      const pct = Math.round(doneCount / total * 100);
      html += `<div class="card-soft stack-sm">
        <div class="row-between">
          <b>กินยาแล้ว ${doneCount} จาก ${total} รายการ</b>
          <span class="badge ${doneCount === total ? 'badge-ok' : 'badge-warn'}">${doneCount === total ? 'ครบแล้ววันนี้' : pct + '%'}</span>
        </div>
        <div class="bar"><div style="width:${pct}%"></div></div>
      </div>`;
    }

    if (!total) {
      html += `<div class="card stack-sm">
        <b>ยังไม่มีรายการยาในระบบ</b>
        <p class="sub">ถ่ายรูปซองยาส่งเข้ามาในแชท LINE ได้เลยค่ะ เจ้าหน้าที่จะช่วยบันทึกรายการยาให้</p>
      </div>`;
    } else {
      html += '<div class="stack-sm">' + data.meds.map(m => {
        const log = (data.todayLogs || []).find(l => l.med_id === m.med_id);
        const isTaken = !!log;
        return `<div class="med-item ${isTaken ? 'taken' : ''}">
          <div class="stack-sm" style="gap:2px">
            <span class="small" style="color:var(--teal-d);font-weight:600">${esc(m.slot || '')} ${m.time ? '· ' + esc(m.time) + ' น.' : ''}</span>
            <b style="font-size:19px">${esc(m.name)}</b>
            <span class="sub" style="font-size:16px">${esc(m.dose || '')}${m.note ? ' · ' + esc(m.note) : ''}</span>
            ${isTaken ? `<span class="small" style="color:var(--teal-d)">กินแล้วเวลา ${esc(String(log.taken_at).slice(11, 16))} น.</span>` : ''}
          </div>
          <button type="button" class="btn ${isTaken ? 'btn-sec' : 'btn-pri'} btn-sm" data-take="${esc(m.med_id)}" data-slot="${esc(m.slot || '')}" ${isTaken ? 'disabled' : ''}>
            ${isTaken ? '✓ กินแล้ว' : 'กดกินยา'}
          </button>
        </div>`;
      }).join('') + '</div>';
    }

    html += `<button type="button" class="btn btn-sec btn-full" id="go-health">ไปที่สมุดสุขภาพ (บันทึกความดัน / น้ำตาล)</button>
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
