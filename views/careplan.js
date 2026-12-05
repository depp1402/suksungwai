/**
 * แผนการดูแล (Care Plan Checklist) & บันทึกเยี่ยมบ้าน (Home Visit + สัญญาณชีพ + รูปภาพลง Drive + อัปเดต GPS)
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.careplan = async function (container, ctx) {
  const { esc, thaiDate, adlBadge, call, icon } = window.OnjaiAPI;
  let pid = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || '';
  let tab = 'plan'; // plan | visit
  let plans = [], visits = [], msg = '', photoB64 = '', visitLat = '', visitLng = '';

  async function load() {
    if (!pid) { render(); return; }
    const [pRes, vRes] = await Promise.all([
      call('getCarePlans', { person_id: pid }),
      call('getVisits', { person_id: pid })
    ]);
    if (pRes.ok) plans = pRes.plans || [];
    if (vRes.ok) visits = vRes.visits || [];
    render();
  }

  function compressImage(file) {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = e => {
        const img = new Image();
        img.onload = () => {
          const maxW = 1000, scale = Math.min(1, maxW / img.width);
          const cv = document.createElement('canvas');
          cv.width = img.width * scale; cv.height = img.height * scale;
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL('image/jpeg', 0.72));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function render() {
    const elder = ctx.elders.find(e => e.person_id === pid);
    container.innerHTML = `<div class="stack">
      <div><h1>แผนการดูแล & เยี่ยมบ้าน</h1><p class="sub">เช็กลิสต์การดูแลต่อเนื่อง บันทึกสัญญาณชีพ รูปเยี่ยมบ้าน และปักหมุด GPS</p></div>

      <div class="field">
        <label for="cp-elder">เลือกผู้สูงอายุ</label>
        <select id="cp-elder">
          ${ctx.elders.length ? ctx.elders.map(e => `<option value="${esc(e.person_id)}" ${e.person_id === pid ? 'selected' : ''}>${esc(e.name)} (${esc(e.person_id)})</option>`).join('')
          : '<option value="">ยังไม่มีรายชื่อในความดูแล</option>'}
        </select>
      </div>
      ${elder ? `<div class="row-between"><span class="small">${esc(elder.village || '-')} ${esc(elder.house || '')}</span>${adlBadge(elder.adl_group, elder.adl_score)}</div>` : ''}

      <div class="tabs">
        <button type="button" class="tab-btn ${tab === 'plan' ? 'active' : ''}" data-tab="plan">แผนการดูแล (${plans.length})</button>
        <button type="button" class="tab-btn ${tab === 'visit' ? 'active' : ''}" data-tab="visit">บันทึกเยี่ยมบ้าน (${visits.length})</button>
      </div>
      ${msg ? `<div class="ok-msg">${esc(msg)}</div>` : ''}

      ${tab === 'plan' ? `
        <div class="stack-sm">
          ${plans.length ? plans.map(pl => `<div class="card stack-sm" style="${pl.status === 'เสร็จแล้ว' ? 'background:#F4F8F6' : ''}">
            <div class="row-between">
              <b>${esc(pl.problem)}</b>
              <span class="badge ${pl.status === 'เสร็จแล้ว' ? 'badge-ok' : pl.status === 'กำลังทำ' ? 'badge-social' : 'badge-warn'}">${esc(pl.status)}</span>
            </div>
            ${pl.goal ? `<p class="small">เป้าหมาย: ${esc(pl.goal)}</p>` : ''}
            <p style="font-size:16px">${esc(pl.activity)}</p>
            <div class="row-between">
              <span class="small">ผู้รับผิดชอบ: ${esc(pl.owner || '-')}</span>
              <button type="button" class="btn btn-sec btn-sm" data-toggle="${esc(pl.plan_id)}">${pl.status === 'เสร็จแล้ว' ? 'ทำอีกครั้ง' : icon('check', 16) + ' ทำเสร็จแล้ว'}</button>
            </div>
          </div>`).join('') : '<div class="card"><p class="sub">ยังไม่มีแผนการดูแล เพิ่มรายการใหม่ด้านล่าง หรือทำประเมิน CGA เพื่อสร้างอัตโนมัติ</p></div>'}
        </div>
        <div class="card stack-sm">
          <h3>+ เพิ่มแผนการดูแลใหม่</h3>
          <div class="field"><label for="cp-prob">ปัญหาที่พบ *</label><input id="cp-prob" type="text" placeholder="เช่น เสี่ยงหกล้มในห้องน้ำ"></div>
          <div class="field"><label for="cp-goal">เป้าหมาย</label><input id="cp-goal" type="text" placeholder="เช่น ไม่หกล้มภายใน 6 เดือน"></div>
          <div class="field"><label for="cp-act">กิจกรรมการดูแล *</label><textarea id="cp-act" placeholder="เช่น ติดราวจับ ฝึกบริหารข้อเข่าสัปดาห์ละ 3 ครั้ง"></textarea></div>
          <div class="field"><label for="cp-own">ผู้รับผิดชอบ</label><input id="cp-own" type="text" value="${esc(ctx.me.name || '')}"></div>
          <button type="button" class="btn btn-carer btn-full" id="cp-save">บันทึกแผนการดูแล</button>
        </div>`
      : `
        <div class="card stack-sm">
          <h3>+ บันทึกการเยี่ยมบ้านวันนี้</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="field"><label for="vs-bp">ความดัน (mmHg)</label><input id="vs-bp" type="text" placeholder="130/80"></div>
            <div class="field"><label for="vs-hr">ชีพจร (ครั้ง/นาที)</label><input id="vs-hr" type="number" inputmode="numeric" placeholder="76"></div>
            <div class="field"><label for="vs-temp">อุณหภูมิ (°C)</label><input id="vs-temp" type="number" step="0.1" inputmode="decimal" placeholder="36.6"></div>
            <div class="field"><label for="vs-spo2">ออกซิเจน (%)</label><input id="vs-spo2" type="number" inputmode="numeric" placeholder="98"></div>
          </div>
          <div class="field"><label for="vs-note">บันทึกอาการ / สภาพบ้าน / แผล</label><textarea id="vs-note" placeholder="อาการทั่วไป การกินยา คำแนะนำที่ให้ญาติ..."></textarea></div>
          <div class="field">
            <label for="vs-photo">ถ่ายรูปประกอบ (เช่น แผล / สภาพบ้าน — เก็บไฟล์ลง Drive อัตโนมัติ)</label>
            <input id="vs-photo" type="file" accept="image/*" capture="environment" style="font-size:15px">
            ${photoB64 ? '<img src="' + photoB64 + '" style="max-width:100%;max-height:180px;border-radius:12px;object-fit:cover;margin-top:6px">' : ''}
          </div>
          <button type="button" class="btn btn-sec btn-sm" id="vs-gps">ดึงพิกัด GPS ณ จุดเยี่ยมบ้าน</button>
          ${visitLat ? `<label class="consent-box" style="background:var(--teal-l);border-color:#99D5CB;padding:10px 12px"><input type="checkbox" id="vs-upd-gps" checked><span>อัปเดตพิกัดบ้านผู้สูงอายุเป็น (${visitLat}, ${visitLng}) บนแผนที่ GIS</span></label>` : ''}
          <button type="button" class="btn btn-carer btn-full" id="vs-save">บันทึกเยี่ยมบ้าน</button>
        </div>

        <div class="stack-sm">
          <h3>ประวัติเยี่ยมบ้านล่าสุด</h3>
          ${visits.length ? visits.slice().reverse().map(v => `<div class="card stack-sm">
            <div class="row-between"><b>${thaiDate(v.date)}</b><span class="small">โดย ${esc(v.visitor_id)}</span></div>
            <p class="small">BP: ${esc(v.bp || '-')} · HR: ${esc(v.hr || '-')} · T: ${esc(v.temp || '-')}°C · SpO₂: ${esc(v.spo2 || '-')}%</p>
            ${v.note ? `<p style="font-size:16px">${esc(v.note)}</p>` : ''}
            ${v.photo_url && v.photo_url !== 'demo-photo' ? `<a href="${esc(v.photo_url)}" target="_blank" rel="noopener" class="small" style="font-weight:600">ดูรูปประกอบใน Google Drive</a>` : (v.photo_url === 'demo-photo' ? `<span class="small">${icon('check', 14)} แนบรูปภาพแล้ว (โหมดทดลอง)</span>` : '')}
          </div>`).join('') : '<div class="card"><p class="sub">ยังไม่มีบันทึกเยี่ยมบ้าน</p></div>'}
        </div>`}
    </div>`;

    const sel = container.querySelector('#cp-elder');
    if (sel) sel.onchange = () => { pid = sel.value; msg = ''; load(); };
    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; msg = ''; render(); });
    container.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
      await call('toggleCarePlan', { plan_id: b.dataset.toggle });
      await load();
    });
    const cpSave = container.querySelector('#cp-save');
    if (cpSave) cpSave.onclick = async () => {
      const problem = container.querySelector('#cp-prob').value.trim();
      const goal = container.querySelector('#cp-goal').value.trim();
      const activity = container.querySelector('#cp-act').value.trim();
      const owner = container.querySelector('#cp-own').value.trim();
      if (!problem || !activity) { msg = 'กรุณากรอกปัญหาและกิจกรรมการดูแล'; return render(); }
      const r = await call('saveCarePlan', { person_id: pid, problem, goal, activity, owner });
      if (r.ok) { msg = 'เพิ่มแผนการดูแลแล้ว'; await load(); }
    };
    const photoInp = container.querySelector('#vs-photo');
    if (photoInp) photoInp.onchange = async e => {
      const f = e.target.files && e.target.files[0];
      if (f) { photoB64 = await compressImage(f); render(); }
    };
    const gpsBtn = container.querySelector('#vs-gps');
    if (gpsBtn) gpsBtn.onclick = () => {
      if (!navigator.geolocation) return;
      gpsBtn.textContent = 'กำลังหาพิกัด...';
      navigator.geolocation.getCurrentPosition(p => {
        visitLat = p.coords.latitude.toFixed(6); visitLng = p.coords.longitude.toFixed(6); render();
      }, () => { gpsBtn.textContent = 'เปิด GPS ไม่ได้'; });
    };
    const vsSave = container.querySelector('#vs-save');
    if (vsSave) vsSave.onclick = async () => {
      const updGps = container.querySelector('#vs-upd-gps');
      const r = await call('addVisit', {
        person_id: pid,
        bp: container.querySelector('#vs-bp').value.trim(),
        hr: container.querySelector('#vs-hr').value.trim(),
        temp: container.querySelector('#vs-temp').value.trim(),
        spo2: container.querySelector('#vs-spo2').value.trim(),
        note: container.querySelector('#vs-note').value.trim(),
        photoBase64: photoB64, photoMime: 'image/jpeg',
        lat: visitLat, lng: visitLng,
        updateHomeGps: !!(updGps && updGps.checked)
      });
      if (r.ok) { photoB64 = ''; visitLat = ''; visitLng = ''; msg = 'บันทึกการเยี่ยมบ้านเรียบร้อยแล้ว'; await load(); }
    };
  }

  await load();
};
