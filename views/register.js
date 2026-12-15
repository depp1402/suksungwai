/**
 * หน้าลงทะเบียน (Register) — โหลดรายชื่อหมู่บ้านจากชีต villages และรองรับการผูกหลายรหัส UJ-xxxx
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.register = function (container, ctx) {
  const { esc, thaiDate, call, DEMO } = window.OnjaiAPI;
  const villages = (ctx.config && ctx.config.villages && ctx.config.villages.length)
    ? ctx.config.villages : ['หมู่ 1', 'หมู่ 2', 'หมู่ 3', 'หมู่ 4', 'หมู่ 5', 'หมู่ 6'];
  const ROLE = { elder: 'ผู้สูงอายุ ใช้เอง', family: 'ญาติหรือผู้ดูแลในบ้าน', staff: 'อสม. / CG / เจ้าหน้าที่' };

  const addRole = ctx.params && ctx.params.add_role;
  const S = {
    step: addRole === 'elder' ? 'consent' : 'role',
    role: addRole === 'elder' ? 'elder' : (addRole === 'carer' ? 'staff' : null),
    consent: false, err: '', busy: false, code: '', already: false, linkedCount: 0,
    f: { name: (ctx.me && ctx.me.name) || '', dob: '', gender: '', phone: (ctx.me && ctx.me.row && ctx.me.row.phone) || '', diseases: [], right: '', emName: '', emPhone: '', village: '', house: '', lat: '', lng: '', relation: '', unit: '', code: '' }
  };

  const steps = () => S.role === 'elder' ? ['role', 'consent', 'info', 'loc', 'sum'] : ['role', 'consent', 'info', 'sum'];

  function pills(key, list, multi) {
    return '<div class="pills">' + list.map(v => {
      const on = multi ? S.f[key].includes(v) : S.f[key] === v;
      return `<button type="button" class="pill" aria-pressed="${on}" data-pill="${key}" data-val="${esc(v)}" data-multi="${multi ? 1 : 0}">${esc(v)}</button>`;
    }).join('') + '</div>';
  }
  function field(id, key, label, type, ph, extra) {
    return `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type || 'text'}" data-key="${key}" value="${esc(S.f[key])}" placeholder="${esc(ph || '')}" ${extra || ''}></div>`;
  }

  const VIEWS = {
    role: () => `<div class="stack">
      <h1>${addRole ? 'เพิ่มบทบาทใหม่ (เก็บข้อมูลเดิมไว้)' : 'คุณคือใคร'}</h1>
      <p class="sub">${addRole ? 'ลงทะเบียนบทบาทใหม่เพิ่มเพียงครั้งเดียว หลังจากนี้สามารถกดสลับบทบาทไปมาได้ทันทีโดยไม่ต้องกรอกซ้ำค่ะ' : 'เลือกบทบาทเพื่อให้เมนูด้านล่างปรับเหมาะกับการใช้งานของคุณ'}</p>
      <button type="button" class="choice-btn" data-role="elder" aria-pressed="${S.role === 'elder'}"><b>ผู้สูงอายุ ใช้เอง</b><span>เช็กอินทุกวัน เตือนกินยา บันทึกความดัน ปุ่มขอความช่วยเหลือ</span></button>
      <button type="button" class="choice-btn carer" data-role="family" aria-pressed="${S.role === 'family'}"><b>ญาติหรือผู้ดูแลในบ้าน</b><span>ติดตามอาการ รับแจ้งเตือน และดูแผนการดูแลคนในครอบครัว</span></button>
      <button type="button" class="choice-btn carer" data-role="staff" aria-pressed="${S.role === 'staff'}"><b>อสม. / CG / เจ้าหน้าที่</b><span>ประเมิน CGA แผนที่ GIS บันทึกเยี่ยมบ้าน และดูแลผู้สูงอายุหลายราย</span></button>
    </div>`,
    consent: () => `<div class="stack">
      <h1>ขอความยินยอมใช้ข้อมูล (PDPA)</h1>
      <div class="card stack-sm" style="font-size:16px">
        <p><b>เก็บอะไร:</b> ชื่อ วันเกิด เบอร์โทร โรคประจำตัว ที่อยู่/พิกัดบ้าน การเช็กอิน และผลประเมินสุขภาพ</p>
        <p><b>ใช้ทำอะไร:</b> ดูแลสุขภาพ เตือนกินยา เตือนนัด วางแผนการดูแล และแจ้งญาติ/อสม. เมื่อฉุกเฉิน</p>
        <p><b>ใครเห็นข้อมูล:</b> ตัวคุณ ญาติที่คุณอนุญาต และเจ้าหน้าที่/อสม. ที่ดูแลคุณเท่านั้น</p>
        <p><b>สิทธิของคุณ:</b> ขอถอนความยินยอมหรือลบข้อมูลได้ทุกเมื่อโดยพิมพ์แจ้งในแชท</p>
      </div>
      <label class="consent-box"><input type="checkbox" id="reg-consent" ${S.consent ? 'checked' : ''}><span>ฉันอ่านเข้าใจแล้ว และยินยอมให้เก็บและใช้ข้อมูลตามวัตถุประสงค์ข้างต้น</span></label>
    </div>`,
    info: () => S.role === 'elder' ? `<div class="stack">
      <h1>ข้อมูลผู้สูงอายุ</h1>
      ${field('f-name', 'name', 'ชื่อ-นามสกุล *', 'text', 'สมศรี ใจดี', 'autocomplete="name"')}
      ${field('f-dob', 'dob', 'วันเกิด', 'date')}
      <div class="field"><span class="lbl">เพศ</span>${pills('gender', ['ชาย', 'หญิง', 'ไม่ระบุ'])}</div>
      ${field('f-phone', 'phone', 'เบอร์โทรศัพท์', 'tel', '0812345678', 'inputmode="numeric"')}
      <div class="field"><span class="lbl">โรคประจำตัว (เลือกได้หลายข้อ)</span>${pills('diseases', ['ความดันสูง', 'เบาหวาน', 'โรคหัวใจ', 'ข้อเข่าเสื่อม', 'ไขมันในเลือดสูง', 'ไม่มี'], true)}</div>
      <div class="field"><span class="lbl">สิทธิการรักษา</span>${pills('right', ['บัตรทอง', 'ประกันสังคม', 'ข้าราชการ', 'อื่นๆ'])}</div>
      ${field('f-em', 'emName', 'ชื่อผู้ติดต่อฉุกเฉิน', 'text', 'ชื่อลูกหลานหรือญาติ')}
      ${field('f-emp', 'emPhone', 'เบอร์ผู้ติดต่อฉุกเฉิน', 'tel', '0812345678', 'inputmode="numeric"')}
    </div>` : `<div class="stack">
      <h1>ข้อมูลผู้ดูแล / อสม.</h1>
      ${field('c-name', 'name', 'ชื่อ-นามสกุล *', 'text', 'มาลี ใจงาม', 'autocomplete="name"')}
      ${field('c-phone', 'phone', 'เบอร์โทรศัพท์', 'tel', '0812345678', 'inputmode="numeric"')}
      <div class="field"><span class="lbl">ความเกี่ยวข้อง</span>${pills('relation', ['ลูกหลานหรือญาติ', 'อสม.', 'CG ผู้ดูแล', 'เจ้าหน้าที่ รพ.สต.'])}</div>
      ${field('c-unit', 'unit', 'หมู่บ้านหรือหน่วยงาน', 'text', 'หมู่ 2 หรือ รพ.สต. ...')}
      <div class="field">
        <label for="c-code">รหัสผู้สูงอายุที่ดูแล (ใส่ได้หลายคน คั่นด้วยเครื่องหมายจุลภาค)</label>
        <input id="c-code" type="text" data-key="code" value="${esc(S.f.code)}" placeholder="เช่น UJ-0001, UJ-0002 (เพิ่มภายหลังได้)" autocapitalize="characters">
      </div>
    </div>`,
    loc: () => `<div class="stack">
      <h1>ที่อยู่และตำแหน่งบ้าน</h1>
      <p class="sub">ช่วยให้ อสม. ไปเยี่ยมบ้านและส่งความช่วยเหลือฉุกเฉินได้เร็วขึ้น</p>
      <div class="field"><span class="lbl">หมู่บ้าน</span>${pills('village', villages)}</div>
      ${field('f-house', 'house', 'บ้านเลขที่', 'text', '45/2')}
      <button type="button" class="btn btn-sec" id="reg-locate" style="border-color:var(--teal);color:var(--teal)">ใช้ตำแหน่งปัจจุบัน (GPS)</button>
      <p class="ok-msg" id="reg-loc-text">${S.f.lat ? 'ปักหมุดแล้ว: ' + esc(S.f.lat) + ', ' + esc(S.f.lng) : 'ยังไม่ปักหมุด (ข้ามได้ อสม. จะช่วยปักตอนเยี่ยมบ้าน)'}</p>
    </div>`,
    sum: () => {
      const f = S.f, el = S.role === 'elder';
      const rows = el
        ? [['บทบาท', ROLE[S.role]], ['ชื่อ-นามสกุล', f.name], ['วันเกิด', thaiDate(f.dob)], ['เพศ', f.gender], ['เบอร์โทร', f.phone], ['โรคประจำตัว', f.diseases.join(', ')],
           ['สิทธิการรักษา', f.right], ['ผู้ติดต่อฉุกเฉิน', (f.emName + ' ' + f.emPhone).trim()], ['ที่อยู่', (f.village + ' ' + f.house).trim()], ['พิกัดบ้าน', f.lat ? 'ปักหมุดแล้ว' : 'ยังไม่ปัก']]
        : [['บทบาท', ROLE[S.role]], ['ชื่อ-นามสกุล', f.name], ['เบอร์โทร', f.phone], ['ความเกี่ยวข้อง', f.relation], ['หมู่บ้าน/หน่วยงาน', f.unit], ['รหัสผู้สูงอายุที่ดูแล', f.code || 'ยังไม่ผูก (เพิ่มในเมนูภายหลังได้)']];
      return `<div class="stack">
        <h1>ตรวจสอบข้อมูลก่อนยืนยัน</h1>
        <div class="card" style="padding:4px 16px">${rows.map(x => `<div class="kv-row"><span>${x[0]}</span><span>${esc(x[1] || '-')}</span></div>`).join('')}</div>
        <p class="small">แก้ไขข้อมูลได้ภายหลังโดยพิมพ์แจ้งเจ้าหน้าที่ในแชท</p>
      </div>`;
    },
    done: () => `<div class="done-box">
      <div class="done-circle"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div>
      <h1>${S.already ? 'คุณลงทะเบียนไว้แล้ว' : 'ลงทะเบียนเรียบร้อย'}</h1>
      <p class="sub">รหัสประจำตัวของคุณคือ</p>
      <p class="big-code">${esc(S.code)}</p>
      ${S.role === 'elder' ? '<p class="sub">จดรหัสนี้ให้ญาติหรือ อสม. เพื่อผูกการดูแลและรับแจ้งเตือนค่ะ</p>' : (S.linkedCount ? `<p class="sub">ผูกผู้สูงอายุในความดูแลแล้ว ${S.linkedCount} คน</p>` : '<p class="sub">สามารถเพิ่มรหัสผู้สูงอายุได้หลายคนในเมนู "รายชื่อในความดูแล"</p>')}
      <button type="button" class="btn btn-pri btn-full" id="reg-close" style="margin-top:12px">กลับไปที่แชท</button>
    </div>`
  };

  function render() {
    const st = steps(), i = st.indexOf(S.step);
    if (S.step === 'done') { container.innerHTML = VIEWS.done(); bind(); return; }
    let html = `<div class="prog"><span>ขั้นที่ ${i + 1} จาก ${st.length}</span><div class="bar ${S.role && S.role !== 'elder' ? 'carer' : ''}"><div style="width:${Math.round((i + 1) / st.length * 100)}%"></div></div></div>`;
    html += VIEWS[S.step]();
    if (S.err) html += `<p class="err" role="alert">${esc(S.err)}</p>`;
    const btnCls = S.role && S.role !== 'elder' ? 'btn-carer' : 'btn-pri';
    html += `<div class="nav-row">${i > 0 ? '<button type="button" class="btn btn-sec" id="reg-back">ย้อนกลับ</button>' : ''}<button type="button" class="btn ${btnCls}" id="reg-next" ${S.busy ? 'disabled' : ''}>${S.busy ? 'กำลังบันทึก...' : S.step === 'sum' ? 'ยืนยันลงทะเบียน' : 'ถัดไป'}</button></div>`;
    container.innerHTML = html;
    bind();
    window.scrollTo(0, 0);
  }

  async function submit() {
    S.busy = true; S.err = ''; render();
    try {
      const data = await call('register', { role: S.role, consent: S.consent, form: S.f });
      S.busy = false;
      if (!data.ok) { S.err = data.error || 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'; return render(); }
      S.code = data.code; S.already = !!data.already; S.linkedCount = data.linkedCount || 0; S.step = 'done'; render();
      try { localStorage.removeItem('suksungwai_boot_cache_v1'); } catch (e) {}
      if (ctx.reloadMe) { try { await ctx.reloadMe(); } catch (e) {} }
      if (!DEMO && typeof liff !== 'undefined' && liff.isInClient()) {
        try { await liff.sendMessages([{ type: 'text', text: 'ลงทะเบียนเสร็จแล้ว' }]); } catch (e) {}
      }
    } catch (e) {
      S.busy = false; S.err = 'ส่งข้อมูลไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'; render();
    }
  }

  function bind() {
    container.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { S.role = b.dataset.role; S.err = ''; render(); });
    container.querySelectorAll('[data-pill]').forEach(b => b.onclick = () => {
      const k = b.dataset.pill, v = b.dataset.val;
      if (b.dataset.multi === '1') {
        let a = S.f[k];
        if (v === 'ไม่มี') a = a.includes('ไม่มี') ? [] : ['ไม่มี'];
        else a = a.includes(v) ? a.filter(x => x !== v) : a.filter(x => x !== 'ไม่มี').concat(v);
        S.f[k] = a;
      } else S.f[k] = S.f[k] === v ? '' : v;
      render();
    });
    container.querySelectorAll('[data-key]').forEach(inp => inp.oninput = e => {
      const k = inp.dataset.key;
      S.f[k] = (k === 'phone' || k === 'emPhone') ? e.target.value.replace(/[^\d]/g, '') : e.target.value;
    });
    const cb = container.querySelector('#reg-consent');
    if (cb) cb.onchange = e => { S.consent = e.target.checked; S.err = ''; };
    const nextBtn = container.querySelector('#reg-next');
    if (nextBtn) nextBtn.onclick = () => {
      const st = steps(), i = st.indexOf(S.step);
      if (S.step === 'role' && !S.role) { S.err = 'กรุณาเลือกว่าคุณคือใคร'; return render(); }
      if (S.step === 'consent' && !S.consent) { S.err = 'กรุณากดติ๊กยินยอมก่อนไปต่อ'; return render(); }
      if (S.step === 'info' && !S.f.name.trim()) { S.err = 'กรุณากรอกชื่อ-นามสกุล'; return render(); }
      if (S.step === 'sum') return submit();
      S.err = ''; S.step = st[i + 1]; render();
    };
    const backBtn = container.querySelector('#reg-back');
    if (backBtn) backBtn.onclick = () => { const st = steps(); S.err = ''; S.step = st[Math.max(0, st.indexOf(S.step) - 1)]; render(); };
    const locBtn = container.querySelector('#reg-locate');
    if (locBtn) locBtn.onclick = () => {
      const t = container.querySelector('#reg-loc-text');
      if (!navigator.geolocation) { t.textContent = 'เครื่องนี้หาตำแหน่งไม่ได้ ข้ามได้ค่ะ'; return; }
      t.textContent = 'กำลังหาตำแหน่ง...';
      navigator.geolocation.getCurrentPosition(p => {
        S.f.lat = p.coords.latitude.toFixed(6); S.f.lng = p.coords.longitude.toFixed(6);
        t.textContent = 'ปักหมุดแล้ว: ' + S.f.lat + ', ' + S.f.lng;
      }, () => { t.textContent = 'เปิดตำแหน่งไม่ได้ ข้ามได้ อสม. จะช่วยปักตอนเยี่ยมบ้าน'; }, { enableHighAccuracy: true, timeout: 15000 });
    };
    const closeBtn = container.querySelector('#reg-close');
    if (closeBtn) closeBtn.onclick = () => {
      if (addRole) { ctx.navigate(S.role === 'elder' ? 'hub' : 'carelinks', {}); return; }
      if (!DEMO && typeof liff !== 'undefined' && liff.isInClient()) liff.closeWindow();
      else ctx.navigate(S.role === 'elder' ? 'hub' : 'carelinks');
    };
  }

  render();
};
