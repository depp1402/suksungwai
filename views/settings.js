/**
 * หน้าตั้งค่าและข้อมูลผู้ใช้ (Settings & User Profile)
 * แก้ไขชื่อ เบอร์โทร โรคประจำตัว สิทธิ ที่อยู่ พิกัด GPS ผู้ติดต่อฉุกเฉิน ผู้ดูแล และขนาดตัวอักษร
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.settings = async function (container, ctx) {
  const { esc, call, icon, adlBadge } = window.OnjaiAPI;
  const targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || (ctx.me && ctx.me.code) || '';
  let sub = ctx.params.sub || 'profile'; // profile | carers | prefs
  if (['profile', 'carers', 'prefs'].indexOf(sub) < 0) sub = 'profile';
  let msg = '';
  let isAlert = false;
  let stepGoal = 5000;
  let carers = Array.isArray(ctx.carers) ? ctx.carers.slice() : [];
  let person = Object.assign({}, (ctx.me && ctx.me.row) || (ctx.elders && ctx.elders[0]) || {});
  let fontLarge = localStorage.getItem('suksungwai_font_large') === '1';

  async function load() {
    if (ctx.isCachePreview) {
      if (ctx.dailySummary && ctx.dailySummary.steps && ctx.dailySummary.steps.goal) {
        stepGoal = Number(ctx.dailySummary.steps.goal) || 5000;
      }
      render();
      return;
    }
    const res = await call('getDailySummary', { person_id: targetId });
    if (res && res.ok) {
      if (res.steps && res.steps.goal) stepGoal = Number(res.steps.goal) || 5000;
      if (Array.isArray(res.carers)) {
        carers = res.carers;
        ctx.carers = res.carers;
      }
    }
    render();
  }

  function renderProfileSub() {
    const villages = (ctx.config && ctx.config.villages && ctx.config.villages.length)
      ? ctx.config.villages
      : ['หมู่ 1 บ้านเหนือ', 'หมู่ 2 บ้านกลาง', 'หมู่ 3 บ้านใต้', 'หมู่ 4 บ้านทุ่ง', 'หมู่ 5 บ้านดอน', 'หมู่ 6 บ้านคลอง'];
    const rights = ['บัตรทอง (30 บาท)', 'บัตรทอง', 'ประกันสังคม', 'ข้าราชการ', 'จ่ายเอง / อื่นๆ'];
    const uniqueRights = Array.from(new Set(person.right ? [person.right].concat(rights) : rights));
    const uniqueVillages = Array.from(new Set(person.village ? [person.village].concat(villages) : villages));

    return `<div class="card stack-sm">
      <h3 style="display:flex;align-items:center;gap:8px">${icon('user', 20)} แก้ไขข้อมูลส่วนตัวและที่อยู่</h3>
      <div>
        <label class="small" for="st-name" style="display:block;margin-bottom:4px;font-weight:600">ชื่อ-นามสกุล</label>
        <input id="st-name" type="text" value="${esc(person.name || '')}">
      </div>
      <div>
        <label class="small" for="st-phone" style="display:block;margin-bottom:4px;font-weight:600">เบอร์โทรศัพท์ส่วนตัว</label>
        <input id="st-phone" type="tel" inputmode="tel" placeholder="เช่น 0812345678" value="${esc(person.phone || '')}">
      </div>
      <div>
        <label class="small" for="st-diseases" style="display:block;margin-bottom:4px;font-weight:600">โรคประจำตัว / ประวัติแพ้ยา</label>
        <input id="st-diseases" type="text" placeholder="เช่น ความดันสูง, เบาหวาน" value="${esc(person.diseases || '')}">
      </div>
      <div>
        <label class="small" for="st-right" style="display:block;margin-bottom:4px;font-weight:600">สิทธิการรักษา</label>
        <select id="st-right">
          ${uniqueRights.map(r => `<option value="${esc(r)}" ${person.right === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="small" for="st-village" style="display:block;margin-bottom:4px;font-weight:600">หมู่บ้าน / ชุมชน</label>
        <select id="st-village">
          ${uniqueVillages.map(v => `<option value="${esc(v)}" ${person.village === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="small" for="st-house" style="display:block;margin-bottom:4px;font-weight:600">บ้านเลขที่ / รายละเอียดที่อยู่</label>
        <input id="st-house" type="text" placeholder="เช่น 45/2 ซอยวัดกลาง" value="${esc(person.house || '')}">
      </div>
      <div class="carer-item">
        <div style="min-width:0">
          <div style="font-weight:600;font-size:15px">พิกัดบ้านสำหรับ อสม. เยี่ยมบ้าน</div>
          <div class="small">${person.lat && person.lng ? esc(person.lat) + ', ' + esc(person.lng) : 'ยังไม่ได้บันทึกพิกัด'}</div>
        </div>
        <button type="button" class="btn btn-sec btn-sm" id="btn-gps">${icon('map', 16)} อัปเดต GPS</button>
      </div>
      <button type="button" class="btn btn-pri btn-full" id="btn-save-profile">${icon('checkCircle', 18)} บันทึกข้อมูลส่วนตัว</button>
    </div>`;
  }

  function renderCarersSub() {
    return `<div class="stack">
      <div class="card stack-sm" style="border-left:4px solid var(--red)">
        <h3 style="display:flex;align-items:center;gap:8px">${icon('phone', 20)} ผู้ติดต่อฉุกเฉินหลัก</h3>
        <div>
          <label class="small" for="st-em-name" style="display:block;margin-bottom:4px;font-weight:600">ชื่อผู้ติดต่อฉุกเฉิน / ความสัมพันธ์</label>
          <input id="st-em-name" type="text" placeholder="เช่น คุณนิด (ลูกสาว)" value="${esc(person.em_name || '')}">
        </div>
        <div>
          <label class="small" for="st-em-phone" style="display:block;margin-bottom:4px;font-weight:600">เบอร์โทรฉุกเฉิน</label>
          <input id="st-em-phone" type="tel" inputmode="tel" placeholder="เช่น 0898765432" value="${esc(person.em_phone || '')}">
        </div>
        <button type="button" class="btn btn-pri btn-full" id="btn-save-em">${icon('checkCircle', 18)} บันทึกผู้ติดต่อฉุกเฉิน</button>
      </div>

      <div class="card stack-sm">
        <div class="row-between">
          <h3 style="display:flex;align-items:center;gap:8px">${icon('users', 20)} อสม. / ลูกหลานที่ดูแลคุณ</h3>
          <span class="badge badge-ok">${carers.length} คน</span>
        </div>
        ${carers.length ? carers.map(c => `<div class="carer-item">
          <div style="min-width:0">
            <b style="font-size:16px">${esc(c.name)}</b>
            <div class="small">${esc(c.relation || c.role || 'ผู้ดูแล')}${c.phone ? ' · ' + esc(c.phone) : ''}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            ${c.phone ? `<a href="tel:${esc(c.phone)}" class="btn btn-pri btn-sm">${icon('phone', 15)} โทร</a>` : ''}
            <button type="button" class="btn btn-sec btn-sm" style="color:var(--red);border-color:#FECACA" data-unlink="${esc(c.user_id)}" data-uname="${esc(c.name)}">${icon('trash', 15)}</button>
          </div>
        </div>`).join('') : `<p class="sub">ยังไม่มีผู้ดูแลเชื่อมต่อ นำรหัส <b>${esc(person.person_id || targetId)}</b> ส่งให้ลูกหลานหรือ อสม. เพิ่มในระบบได้เลยค่ะ</p>`}
      </div>
    </div>`;
  }

  function renderPrefsSub() {
    const prof = ctx.profiles || {};
    const hasCarer = !!prof.hasCarer;
    return `<div class="stack">
      <div class="card stack-sm">
        <h3>ขนาดตัวอักษรในหน้าจอ</h3>
        <p class="small">ปรับขนาดตัวอักษรให้เหมาะกับสายตา (บันทึกไว้บนมือถือเครื่องนี้)</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button type="button" class="btn ${!fontLarge ? 'btn-pri' : 'btn-sec'}" id="font-normal">ขนาดปกติ</button>
          <button type="button" class="btn ${fontLarge ? 'btn-pri' : 'btn-sec'}" id="font-large" style="font-size:18px">ตัวใหญ่พิเศษ</button>
        </div>
      </div>

      <div class="card stack-sm">
        <h3>เป้าหมายก้าวเดินประจำวัน</h3>
        <p class="small">ใช้คำนวณวงแหวนความคืบหน้าและสรุปก้าวเดินเวลา 20:00 น.</p>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          ${[3000, 5000, 7000].map(g => `<button type="button" class="btn ${stepGoal === g ? 'btn-pri' : 'btn-sec'} btn-sm" data-goal="${g}">${g.toLocaleString()} ก้าว</button>`).join('')}
        </div>
      </div>

      <div class="role-switch-card">
        <div style="font-family:'Prompt',sans-serif;font-weight:700;font-size:16px;color:var(--indigo)">สลับบทบาทการใช้งาน (จำข้อมูลเดิมไว้ครบ)</div>
        <div class="small">${hasCarer
          ? 'บัญชี LINE ของคุณมีข้อมูลผู้ดูแล/อสม. (' + esc(prof.carerCode || '') + ') อยู่แล้ว กดสลับได้ทันทีโดยไม่ต้องกรอกใหม่ค่ะ'
          : 'หากต้องการใช้งานในบทบาท อสม./ผู้ดูแล/เจ้าหน้าที่ เพิ่มเติม ลงทะเบียนเพิ่มครั้งเดียวแล้วสลับไปมาได้ตลอดค่ะ (ข้อมูลผู้สูงอายุไม่หาย)'}</div>
        ${hasCarer
          ? `<button type="button" class="btn btn-carer btn-full" id="btn-sw-carer">สลับไปโหมด อสม./ผู้ดูแล (${esc(prof.carerCode || '')}) ทันที</button>`
          : `<button type="button" class="btn btn-carer btn-full" id="btn-add-carer">เพิ่มบทบาท อสม./ผู้ดูแล (เก็บข้อมูลเดิมไว้)</button>`}
      </div>
    </div>`;
  }

  function render() {
    const code = person.person_id || targetId;
    container.innerHTML = `<div class="stack">
      <div class="card-soft stack-sm">
        <div class="row-between">
          <div>
            <span class="small" style="color:var(--teal-d);font-weight:600">บัตรประจำตัวสมาชิกสุขสูงวัย</span>
            <h2 style="margin-top:2px">${esc(person.name || (ctx.me && ctx.me.name) || '')}</h2>
            <div style="margin-top:6px">${adlBadge(person.adl_group, person.adl_score)}</div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div class="small">รหัสผูกผู้ดูแล</div>
            <div style="font-family:'Prompt',sans-serif;font-size:18px;font-weight:600;color:var(--teal-d)">${esc(code)}</div>
          </div>
        </div>
        <button type="button" class="btn btn-sec btn-full btn-sm" id="btn-copy-code">
          ${icon('copy', 16)} คัดลอกรหัส ${esc(code)} ส่งให้ลูกหลาน / อสม.
        </button>
      </div>

      ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${icon(isAlert ? 'alert' : 'checkCircle', 18)} <span>${esc(msg)}</span></div>` : ''}

      <div class="seg-bar">
        <button type="button" class="seg-pill ${sub === 'profile' ? 'active' : ''}" data-sub="profile">ข้อมูล &amp; ที่อยู่</button>
        <button type="button" class="seg-pill ${sub === 'carers' ? 'active' : ''}" data-sub="carers">ผู้ดูแล (${carers.length})</button>
        <button type="button" class="seg-pill ${sub === 'prefs' ? 'active' : ''}" data-sub="prefs">ตั้งค่าแอป</button>
      </div>

      ${sub === 'profile' ? renderProfileSub() : sub === 'carers' ? renderCarersSub() : renderPrefsSub()}
    </div>`;

    container.querySelectorAll('[data-sub]').forEach(btn => {
      btn.onclick = () => { sub = btn.dataset.sub; msg = ''; render(); };
    });

    const copyBtn = container.querySelector('#btn-copy-code');
    if (copyBtn) {
      copyBtn.onclick = () => {
        if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
        isAlert = false;
        msg = 'คัดลอกรหัส ' + code + ' แล้ว ส่งให้ลูกหลานหรือ อสม. เพื่อผูกการดูแลได้เลยค่ะ';
        render();
      };
    }

    const gpsBtn = container.querySelector('#btn-gps');
    if (gpsBtn) {
      gpsBtn.onclick = () => {
        if (!navigator.geolocation) { isAlert = true; msg = 'อุปกรณ์นี้ไม่รองรับการดึงพิกัด GPS'; render(); return; }
        gpsBtn.disabled = true;
        gpsBtn.textContent = 'กำลังดึงพิกัด...';
        navigator.geolocation.getCurrentPosition(async pos => {
          const lat = pos.coords.latitude.toFixed(6);
          const lng = pos.coords.longitude.toFixed(6);
          const r = await call('updateProfile', { person_id: targetId, updates: { lat, lng } });
          if (r && r.ok) {
            person = Object.assign(person, r.person || { lat, lng });
            if (ctx.me && ctx.me.row) Object.assign(ctx.me.row, person);
            isAlert = false;
            msg = 'อัปเดตพิกัดบ้านใหม่ (' + lat + ', ' + lng + ') เรียบร้อยแล้ว';
          } else {
            isAlert = true;
            msg = (r && r.error) || 'อัปเดตพิกัดไม่สำเร็จ';
          }
          render();
        }, () => {
          isAlert = true;
          msg = 'ไม่สามารถเข้าถึงตำแหน่ง GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง';
          render();
        }, { timeout: 8000 });
      };
    }

    const saveProf = container.querySelector('#btn-save-profile');
    if (saveProf) {
      saveProf.onclick = async () => {
        const updates = {
          name: container.querySelector('#st-name').value.trim(),
          phone: container.querySelector('#st-phone').value.trim(),
          diseases: container.querySelector('#st-diseases').value.trim(),
          right: container.querySelector('#st-right').value,
          village: container.querySelector('#st-village').value,
          house: container.querySelector('#st-house').value.trim()
        };
        if (!updates.name) { isAlert = true; msg = 'กรุณากรอกชื่อ-นามสกุล'; render(); return; }
        saveProf.disabled = true;
        const r = await call('updateProfile', { person_id: targetId, updates });
        if (r && r.ok) {
          person = Object.assign(person, r.person || updates);
          if (ctx.reloadMe) await ctx.reloadMe();
          isAlert = false;
          msg = 'บันทึกข้อมูลส่วนตัวและที่อยู่เรียบร้อยแล้ว';
        } else {
          isAlert = true;
          msg = (r && r.error) || 'บันทึกไม่สำเร็จ';
        }
        render();
      };
    }

    const saveEm = container.querySelector('#btn-save-em');
    if (saveEm) {
      saveEm.onclick = async () => {
        const updates = {
          em_name: container.querySelector('#st-em-name').value.trim(),
          em_phone: container.querySelector('#st-em-phone').value.trim()
        };
        saveEm.disabled = true;
        const r = await call('updateProfile', { person_id: targetId, updates });
        if (r && r.ok) {
          person = Object.assign(person, r.person || updates);
          if (ctx.reloadMe) await ctx.reloadMe();
          isAlert = false;
          msg = 'บันทึกข้อมูลผู้ติดต่อฉุกเฉินเรียบร้อยแล้ว';
        } else {
          isAlert = true;
          msg = (r && r.error) || 'บันทึกไม่สำเร็จ';
        }
        render();
      };
    }

    container.querySelectorAll('[data-unlink]').forEach(btn => {
      btn.onclick = async () => {
        const uname = btn.dataset.uname || 'ผู้ดูแล';
        if (!window.confirm('ต้องการยกเลิกการเชื่อมต่อกับ ' + uname + ' ใช่หรือไม่?')) return;
        btn.disabled = true;
        const r = await call('unlinkCarer', { person_id: targetId, user_id: btn.dataset.unlink });
        if (r && r.ok) {
          carers = r.carers || [];
          ctx.carers = carers;
          isAlert = false;
          msg = 'ยกเลิกการเชื่อมต่อผู้ดูแลเรียบร้อยแล้ว';
        } else {
          isAlert = true;
          msg = (r && r.error) || 'ยกเลิกไม่สำเร็จ';
        }
        render();
      };
    });

    const fNorm = container.querySelector('#font-normal');
    if (fNorm) {
      fNorm.onclick = () => {
        fontLarge = false;
        localStorage.setItem('suksungwai_font_large', '0');
        document.body.classList.remove('font-large');
        isAlert = false;
        msg = 'ปรับเป็นขนาดตัวอักษรปกติแล้ว';
        render();
      };
    }
    const fLarge = container.querySelector('#font-large');
    if (fLarge) {
      fLarge.onclick = () => {
        fontLarge = true;
        localStorage.setItem('suksungwai_font_large', '1');
        document.body.classList.add('font-large');
        isAlert = false;
        msg = 'ปรับเป็นตัวอักษรขนาดใหญ่พิเศษแล้ว';
        render();
      };
    }

    container.querySelectorAll('[data-goal]').forEach(btn => {
      btn.onclick = async () => {
        const g = Number(btn.dataset.goal);
        btn.disabled = true;
        const r = await call('updateProfile', { person_id: targetId, step_goal: g });
        if (r && r.ok) {
          stepGoal = g;
          isAlert = false;
          msg = 'ตั้งเป้าหมายก้าวเดิน ' + g.toLocaleString() + ' ก้าว/วัน เรียบร้อยแล้ว';
        } else {
          isAlert = true;
          msg = (r && r.error) || 'บันทึกเป้าหมายไม่สำเร็จ';
        }
        render();
      };
    });

    const swCarer = container.querySelector('#btn-sw-carer');
    if (swCarer) {
      swCarer.onclick = async () => {
        swCarer.disabled = true;
        swCarer.textContent = 'กำลังสลับบทบาท...';
        const r = ctx.switchRole ? await ctx.switchRole('carer') : { ok: false };
        if (!r || !r.ok) { isAlert = true; msg = (r && r.error) || 'สลับบทบาทไม่สำเร็จ'; render(); }
      };
    }
    const addCarer = container.querySelector('#btn-add-carer');
    if (addCarer) addCarer.onclick = () => ctx.navigate('register', { add_role: 'carer' });
  }

  await load();
};
