/**
 * รายชื่อในความดูแล (Care Links) — ธีม คลินิกอุ่นใจ (มรกต-กรมท่า) ใช้ไอคอน SVG ทางการ
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.carelinks = function (container, ctx) {
  const { esc, calcAge, adlBadge, call, icon } = window.OnjaiAPI;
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

  function accentClass(group) {
    if (group === 'ติดเตียง') return 'card-accent-bed';
    if (group === 'ติดบ้าน') return 'card-accent-home';
    if (group === 'ติดสังคม') return 'card-accent-social';
    return 'card-accent-carer';
  }

  function render() {
    container.innerHTML = `<div class="stack">
      <div>
        <h1 style="display:flex;align-items:center;gap:8px">${icon('users', 24)} รายชื่อในความดูแล</h1>
        <p class="sub">ดูแลอยู่ทั้งหมด ${elders.length} คน · สามารถเพิ่มรหัสผู้สูงอายุ (UJ-xxxx) ได้หลายคน</p>
      </div>

      <div class="card-carer stack-sm">
        <label for="cl-code">เพิ่มผู้สูงอายุเข้าดูแลด้วยรหัส</label>
        <div style="display:flex;gap:8px">
          <input id="cl-code" type="text" placeholder="เช่น UJ-0004" autocapitalize="characters" style="flex:1">
          <button type="button" class="btn btn-carer" id="cl-add">เพิ่มรายชื่อ</button>
        </div>
        ${msg ? `<p class="${isErr ? 'err' : 'ok-msg'}" style="margin-top:4px">${icon(isErr ? 'alert' : 'checkCircle', 16)} <span>${esc(msg)}</span></p>` : ''}
      </div>

      <div class="stack-sm">
        ${elders.length ? elders.map(p => {
          const age = calcAge(p.dob);
          const mapLink = p.lat && p.lng ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` : '';
          const lOpen = p.learning_opened || 0;
          const lDone = p.learning_completed || 0;
          const lHelp = p.learning_help || 0;
          return `<div class="card ${accentClass(p.adl_group)} stack-sm">
            <div class="row-between">
              <div>
                <h3 style="font-size:19px">${esc(p.name)}</h3>
                <span class="small">${esc(p.person_id)}${age ? ' · ' + age + ' ปี' : ''} · ${esc(p.village || '-')} ${esc(p.house || '')}</span>
              </div>
              ${adlBadge(p.adl_group, p.adl_score)}
            </div>
            ${p.diseases ? `<p class="small">โรคประจำตัว: ${esc(p.diseases)}</p>` : ''}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg);padding:9px 12px;border-radius:12px;border:1px solid var(--line);font-size:14px">
              <span style="display:flex;align-items:center;gap:6px">${icon('walk', 16)} วันนี้ <b>${(p.today_steps || 0).toLocaleString()}</b> ก้าว</span>
              <span style="display:flex;align-items:center;gap:6px">${icon('video', 16)} ดูสื่อ <b>${lOpen}</b> / จบ <b>${lDone}</b></span>
            </div>
            ${lHelp > 0 ? `<div class="card-gold" style="display:flex;align-items:center;gap:8px">${icon('help', 17)} <span>กดขอคำอธิบายเพิ่ม ${lHelp} เรื่อง${p.last_learning_title ? ' · ล่าสุด: ' + esc(String(p.last_learning_title).slice(0, 28)) : ''}</span></div>` : ''}
            ${detailPid === p.person_id ? `<div class="card-soft stack-sm" style="padding:10px 12px">
              <div class="row-between"><b>ประวัติการรับชมสื่อความรู้</b><button type="button" class="btn btn-sec btn-sm" id="cl-close-log" style="min-height:34px;font-size:14px;padding:0 10px">ปิด</button></div>
              ${detailLogs.length ? detailLogs.slice().reverse().slice(0, 10).map(l => `<div class="kv-row" style="padding:6px 0;font-size:14px">
                <span>${esc(l.title)}<br><span class="small">${esc(String(l.datetime).slice(0, 16))}</span></span>
                <span class="badge ${l.status === 'need_help' ? 'badge-gold' : l.status === 'completed' ? 'badge-ok' : 'badge-social'}">${l.status === 'need_help' ? 'ขออธิบายเพิ่ม' : l.status === 'completed' ? 'ดูจบแล้ว' : 'เปิดดู'}</span>
              </div>`).join('') : '<p class="small">ยังไม่เคยเปิดดูสื่อความรู้</p>'}
            </div>` : ''}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
              <button type="button" class="btn btn-pri btn-sm" data-call-invite="${esc(p.person_id)}" data-pname="${esc(p.name)}">${icon('video', 16)} เชิญคุย LINE (เสียง/วิดีโอ)</button>
              ${p.phone ? `<a href="tel:${esc(p.phone)}" class="btn btn-sec btn-sm">${icon('phone', 16)} โทร ${esc(p.phone)}</a>`
                        : `<button type="button" class="btn btn-sec btn-sm" data-go="health" data-pid="${esc(p.person_id)}">${icon('activity', 16)} สมุดสุขภาพ</button>`}
              <button type="button" class="btn btn-carer btn-sm" data-go="cga" data-pid="${esc(p.person_id)}">${icon('clipboard', 16)} ประเมิน CGA</button>
              <button type="button" class="btn btn-sec btn-sm" data-go="careplan" data-pid="${esc(p.person_id)}">${icon('home', 16)} แผนดูแล/เยี่ยมบ้าน</button>
              <button type="button" class="btn btn-sec btn-sm" data-log="${esc(p.person_id)}">${icon('video', 16)} ประวัติการเรียน</button>
              ${mapLink ? `<a href="${mapLink}" target="_blank" rel="noopener" class="btn btn-sec btn-sm">${icon('map', 16)} นำทางไปบ้าน</a>`
                        : `<button type="button" class="btn btn-sec btn-sm" data-go="meds" data-pid="${esc(p.person_id)}">${icon('pill', 16)} ยาและนัดหมอ</button>`}
            </div>
          </div>`;
        }).join('') : '<div class="card"><p class="sub">ยังไม่มีผู้สูงอายุในความดูแล กรอกรหัส UJ-xxxx ด้านบนเพื่อเชื่อมต่อได้เลยค่ะ</p></div>'}
      </div>
      <div class="role-switch-card">
        <div style="font-family:'Prompt',sans-serif;font-weight:700;font-size:15.5px;color:var(--teal-d)">สลับบทบาทการใช้งาน (จำข้อมูลเดิมไว้ครบ)</div>
        <div class="small">${(ctx.profiles && ctx.profiles.hasElder)
          ? 'บัญชี LINE ของคุณมีข้อมูลผู้สูงอายุ (' + esc(ctx.profiles.elderCode || '') + ') อยู่แล้ว สลับไปมาได้ทันทีโดยไม่ต้องลงทะเบียนซ้ำค่ะ'
          : 'ต้องการสลับไปใช้งานฝั่งผู้สูงอายุ? ลงทะเบียนเพิ่มครั้งเดียวแล้วสลับไปมาได้ตลอดโดยข้อมูล อสม./เจ้าหน้าที่ ไม่หายค่ะ'}</div>
        ${(ctx.profiles && ctx.profiles.hasElder)
          ? `<button type="button" class="btn btn-pri btn-full btn-sm" id="cl-sw-elder">สลับไปโหมดผู้สูงอายุ (${esc(ctx.profiles.elderCode || '')}) ทันที</button>`
          : `<button type="button" class="btn btn-pri btn-full btn-sm" id="cl-add-elder">เพิ่มบทบาทผู้สูงอายุ (เก็บข้อมูล อสม. เดิมไว้)</button>`}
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
    container.querySelectorAll('[data-call-invite]').forEach(b => {
      b.onclick = async () => {
        const pid = b.dataset.callInvite, pname = b.dataset.pname || pid;
        b.disabled = true;
        const r = await call('sendCallInvite', { person_id: pid });
        if (r && r.ok) {
          isErr = false;
          msg = `ส่งการ์ดเชิญโทร/วิดีโอคอล (LINE Call) ไปที่แชทของคุณ${pname} แล้วค่ะ`;
        } else {
          isErr = true;
          msg = (r && r.error) || 'ส่งคำเชิญไม่สำเร็จ';
        }
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });
    const clClose = container.querySelector('#cl-close-log');
    if (clClose) clClose.onclick = () => { detailPid = ''; render(); };
    const swElder = container.querySelector('#cl-sw-elder');
    if (swElder) {
      swElder.onclick = async () => {
        swElder.disabled = true;
        swElder.textContent = 'กำลังสลับบทบาท...';
        const r = ctx.switchRole ? await ctx.switchRole('elder') : { ok: false };
        if (!r || !r.ok) { isErr = true; msg = (r && r.error) || 'สลับบทบาทไม่สำเร็จ'; render(); }
      };
    }
    const addElder = container.querySelector('#cl-add-elder');
    if (addElder) addElder.onclick = () => ctx.navigate('register', { add_role: 'elder' });
  }

  render();
};
