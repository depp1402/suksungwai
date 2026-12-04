/**
 * รายชื่อในความดูแล (Care Links) — ดูสถานะผู้สูงอายุและเพิ่มรหัส UJ-xxxx ได้หลายคนจากใน LINE
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.carelinks = function (container, ctx) {
  const { esc, calcAge, adlBadge, call } = window.OnjaiAPI;
  let elders = ctx.elders || [];
  let msg = '', isErr = false;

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
          return `<div class="card stack-sm">
            <div class="row-between">
              <div>
                <h3 style="font-size:19px">${esc(p.name)}</h3>
                <span class="small">${esc(p.person_id)}${age ? ' · ' + age + ' ปี' : ''} · ${esc(p.village || '-')} ${esc(p.house || '')}</span>
              </div>
              ${adlBadge(p.adl_group, p.adl_score)}
            </div>
            ${p.diseases ? `<p class="small">โรคประจำตัว: ${esc(p.diseases)}</p>` : ''}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
              <button type="button" class="btn btn-carer btn-sm" data-go="cga" data-pid="${esc(p.person_id)}">ประเมิน CGA</button>
              <button type="button" class="btn btn-sec btn-sm" data-go="careplan" data-pid="${esc(p.person_id)}">แผนดูแล/เยี่ยมบ้าน</button>
              <button type="button" class="btn btn-sec btn-sm" data-go="health" data-pid="${esc(p.person_id)}">สมุดสุขภาพ</button>
              ${mapLink ? `<a href="${mapLink}" target="_blank" rel="noopener" class="btn btn-sec btn-sm">นำทางไปบ้าน</a>`
                        : `<button type="button" class="btn btn-sec btn-sm" data-go="careplan" data-pid="${esc(p.person_id)}">ปักหมุดบ้าน</button>`}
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
  }

  render();
};
