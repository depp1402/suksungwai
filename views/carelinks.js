/**
 * รายชื่อในความดูแล (Care Links) — ดูสถานะผู้สูงอายุ ประวัติการดูสื่อความรู้ และเพิ่มรหัส UJ-xxxx ได้หลายคนจากใน LINE
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.carelinks = function (container, ctx) {
  const { esc, calcAge, adlBadge, call } = window.OnjaiAPI;
  let elders = ctx.elders || [];
  let msg = '', isErr = false;
  let detailPid = '', detailLogs = [];

  async function openLearningDetail(pid) {
    detailPid = pid;
    detailLogs = [];
    const r = await call('getLearningLogs', { person_id: pid });
    if (r && r.ok) detailLogs = r.logs || [];
    render();
  }

  function render() {
    container.innerHTML = `<div class="stack">
      <div>
        <h1>รายชื่อในความดูแล</h1>
        <p class="sub">ดูแลอยู่ทั้งหมด ${elders.length} คน · สามารถเพิ่มรหัสผู้สูงอายุ (UJ-xxxx) ได้หลายคน</p>
      </div>

      <div class="card-carer stack-sm">
        <label for="cl-code">เพิ่มผู้สูงอายุเข้าดูแลด้วยรหัส</label>
        <div style="display:flex;gap:8px">
          <input id="cl-code" type="text" placeholder="เช่น UJ-0004" autocapitalize="characters" style="flex:1">
          <button type="button" class="btn btn-carer" id="cl-add">เพิ่มรายชื่อ</button>
        </div>
        ${msg ? `<p class="${isErr ? 'err' : 'ok-msg'}" style="margin-top:4px">${esc(msg)}</p>` : ''}
      </div>

      <div class="stack-sm">
        ${elders.length ? elders.map(p => {
          const age = calcAge(p.dob);
          const mapLink = p.lat && p.lng ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` : '';
          const lOpen = p.learning_opened || 0;
          const lDone = p.learning_completed || 0;
          const lHelp = p.learning_help || 0;
          return `<div class="card stack-sm">
            <div class="row-between">
              <div>
                <h3 style="font-size:19px">${esc(p.name)}</h3>
                <span class="small">${esc(p.person_id)}${age ? ' · ' + age + ' ปี' : ''} · ${esc(p.village || '-')} ${esc(p.house || '')}</span>
              </div>
              ${adlBadge(p.adl_group, p.adl_score)}
            </div>
            ${p.diseases ? `<p class="small">โรคประจำตัว: ${esc(p.diseases)}</p>` : ''}
            <div class="row-between" style="flex-wrap:wrap;gap:6px;padding-top:4px;border-top:1px solid #F0ECE4">
              <span class="small">🚶 ก้าวเดินวันนี้: <b>${(p.today_steps || 0).toLocaleString()}</b> ก้าว (เฉลี่ย 7 วัน ${(p.avg7_steps || 0).toLocaleString()})</span>
            </div>
            <div class="row-between" style="flex-wrap:wrap;gap:6px">
              <span class="small">🎬 สื่อความรู้: เปิดดู <b>${lOpen}</b> · ดูจบ <b>${lDone}</b> เรื่อง${p.last_learning_title ? ' (ล่าสุด: ' + esc(String(p.last_learning_title).slice(0, 26)) + '…)' : ''}</span>
              ${lHelp > 0 ? `<span class="badge badge-warn">? ขอคำอธิบายเพิ่ม ${lHelp}</span>` : ''}
            </div>
            ${detailPid === p.person_id ? `<div class="card-soft stack-sm" style="padding:10px 12px">
              <div class="row-between"><b>ประวัติการดูสื่อความรู้</b><button type="button" class="btn btn-sec btn-sm" id="cl-close-log" style="min-height:34px;font-size:14px;padding:0 10px">ปิด</button></div>
              ${detailLogs.length ? detailLogs.slice().reverse().slice(0, 10).map(l => `<div class="kv-row" style="padding:6px 0;font-size:14px">
                <span>${esc(l.title)}<br><span class="small">${esc(String(l.datetime).slice(0, 16))}</span></span>
                <span class="badge ${l.status === 'need_help' ? 'badge-warn' : l.status === 'completed' ? 'badge-ok' : 'badge-social'}">${l.status === 'need_help' ? 'ขออธิบายเพิ่ม' : l.status === 'completed' ? 'ดูจบแล้ว' : 'เปิดดู'}</span>
              </div>`).join('') : '<p class="small">ยังไม่เคยเปิดดูสื่อความรู้</p>'}
            </div>` : ''}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
              <button type="button" class="btn btn-carer btn-sm" data-go="cga" data-pid="${esc(p.person_id)}">ประเมิน CGA</button>
              <button type="button" class="btn btn-sec btn-sm" data-go="careplan" data-pid="${esc(p.person_id)}">แผนดูแล/เยี่ยมบ้าน</button>
              <button type="button" class="btn btn-sec btn-sm" data-log="${esc(p.person_id)}">ประวัติการเรียน</button>
              ${mapLink ? `<a href="${mapLink}" target="_blank" rel="noopener" class="btn btn-sec btn-sm">นำทางไปบ้าน</a>`
                        : `<button type="button" class="btn btn-sec btn-sm" data-go="health" data-pid="${esc(p.person_id)}">สมุดสุขภาพ</button>`}
            </div>
          </div>`;
        }).join('') : '<div class="card"><p class="sub">ยังไม่มีผู้สูงอายุในความดูแล กรอกรหัส UJ-xxxx ด้านบนเพื่อเชื่อมต่อได้เลยค่ะ</p></div>'}
      </div>
    </div>`;

    container.querySelector('#cl-add').onclick = async () => {
      const code = container.querySelector('#cl-code').value.trim();
      if (!code) { msg = 'กรุณากรอกรหัสผู้สูงอายุ เช่น UJ-0004'; isErr = true; return render(); }
      const r = await call('linkElder', { person_id: code });
      if (!r.ok) { msg = r.error; isErr = true; return render(); }
      elders = r.elders || elders;
      ctx.elders = elders;
      msg = `เพิ่มคุณ ${r.person.name} (${r.person.person_id}) เรียบร้อยแล้ว`;
      isErr = false;
      render();
    };
    container.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => ctx.navigate(b.dataset.go, { pid: b.dataset.pid });
    });
    container.querySelectorAll('[data-log]').forEach(b => {
      b.onclick = () => openLearningDetail(b.dataset.log);
    });
    const clClose = container.querySelector('#cl-close-log');
    if (clClose) clClose.onclick = () => { detailPid = ''; render(); };
  }

  render();
};
