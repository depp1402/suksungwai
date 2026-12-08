/**
 * ประเมิน CGA รายคน (ADL Barthel, Mini-Cog, 2Q → 9Q, TUG พร้อมจับเวลา, MNA-SF)
 * คำนวณคะแนนอัตโนมัติ สร้างคำแนะนำแผนการดูแล และส่งการ์ด Flex ผลประเมินเข้าแชท
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.cga = function (container, ctx) {
  const { esc, calcAge, adlBadge, thaiDate, call } = window.OnjaiAPI;

  const ADL_ITEMS = [
    { id: 'feeding', q: '1. รับประทานอาหารเมื่อเตรียมสำรับไว้ให้', opts: [[0, 'ไม่สามารถตักอาหารเข้าปากได้'], [1, 'ตักเองได้แต่ต้องช่วยบางส่วน'], [2, 'ตักกินเองได้ปกติ']] },
    { id: 'grooming', q: '2. ล้างหน้า หวีผม แปรงฟัน โกนหนวด', opts: [[0, 'ต้องการความช่วยเหลือ'], [1, 'ทำเองได้']] },
    { id: 'transfer', q: '3. ลุกนั่งจากที่นอน หรือจากเตียงไปยังเก้าอี้', opts: [[0, 'ไม่สามารถนั่งได้'], [1, 'ต้องการคนช่วยมาก (2 คน)'], [2, 'ต้องการช่วยเล็กน้อยหรือคอยดูแล'], [3, 'ทำเองได้']] },
    { id: 'toilet', q: '4. ใช้ห้องน้ำ', opts: [[0, 'ช่วยตัวเองไม่ได้'], [1, 'ทำเองได้บ้างแต่ต้องมีคนช่วย'], [2, 'ช่วยตัวเองได้ดี']] },
    { id: 'mobility', q: '5. การเคลื่อนที่ภายในห้องหรือบ้าน', opts: [[0, 'เคลื่อนที่ไปไหนไม่ได้'], [1, 'ใช้รถเข็นช่วยตัวเองได้'], [2, 'เดินได้โดยมีคนช่วยพยุง'], [3, 'เดินได้เอง (ใช้ไม้เท้าได้)']] },
    { id: 'dressing', q: '6. การสวมใส่เสื้อผ้า', opts: [[0, 'ต้องมีคนสวมใส่ให้'], [1, 'ช่วยตัวเองได้ประมาณครึ่งหนึ่ง'], [2, 'ช่วยตัวเองได้ดี']] },
    { id: 'stairs', q: '7. การขึ้นลงบันได 1 ชั้น', opts: [[0, 'ไม่สามารถทำได้'], [1, 'ต้องมีคนช่วย'], [2, 'ขึ้นลงได้เอง']] },
    { id: 'bathing', q: '8. การอาบน้ำ', opts: [[0, 'ต้องมีคนช่วยหรือทำให้'], [1, 'อาบน้ำเองได้']] },
    { id: 'bowels', q: '9. การกลั้นการถ่ายอุจจาระ (ใน 1 สัปดาห์)', opts: [[0, 'กลั้นไม่ได้หรือต้องสวน'], [1, 'กลั้นไม่ได้บางครั้ง (<1 ครั้ง/สัปดาห์)'], [2, 'กลั้นได้เป็นปกติ']] },
    { id: 'bladder', q: '10. การกลั้นปัสสาวะ (ใน 1 สัปดาห์)', opts: [[0, 'กลั้นไม่ได้หรือใส่สายสวน'], [1, 'กลั้นไม่ได้บางครั้ง (≤1 ครั้ง/วัน)'], [2, 'กลั้นได้เป็นปกติ']] }
  ];

  const Q2_ITEMS = [
    { id: 'q2_1', q: '1. ใน 2 สัปดาห์ที่ผ่านมา ท่านรู้สึก หดหู่ เศร้า หรือท้อแท้สิ้นหวัง หรือไม่?' },
    { id: 'q2_2', q: '2. ใน 2 สัปดาห์ที่ผ่านมา ท่านรู้สึก เบื่อ ทำอะไรก็ไม่เพลิดเพลิน หรือไม่?' }
  ];

  const Q9_ITEMS = [
    'เบื่อ ไม่สนใจอยากทำอะไร',
    'ไม่สบายใจ ซึมเศร้า ท้อแท้',
    'หลับยาก หรือหลับๆ ตื่นๆ หรือหลับมากไป',
    'เหนื่อยง่าย หรือไม่ค่อยมีแรง',
    'เบื่ออาหาร หรือกินมากเกินไป',
    'รู้สึกไม่ดีกับตัวเอง คิดว่าตัวเองล้มเหลว',
    'สมาธิไม่ดีเวลาทำอะไร เช่น ดูทีวี ฟังวิทยุ',
    'พูดหรือทำอะไรช้าลง หรือกระสับกระส่ายมาก',
    'คิดทำร้ายตนเอง หรือคิดว่าตายไปคงจะดีกว่า'
  ];

  const MNA_ITEMS = [
    { id: 'm1', q: '1. ใน 3 เดือนที่ผ่านมา กินอาหารลดลงหรือไม่', opts: [[0, 'ลดลงมาก'], [1, 'ลดลงปานกลาง'], [2, 'ไม่ลดลง']] },
    { id: 'm2', q: '2. น้ำหนักลดลงในช่วง 3 เดือนที่ผ่านมา', opts: [[0, 'ลดมากกว่า 3 กก.'], [1, 'ไม่ทราบ'], [2, 'ลด 1–3 กก.'], [3, 'ไม่ลดลง']] },
    { id: 'm3', q: '3. การเคลื่อนไหว', opts: [[0, 'ติดเตียง/เก้าอี้'], [1, 'ลุกได้แต่ออกนอกบ้านไม่ได้'], [2, 'ออกนอกบ้านได้เอง']] },
    { id: 'm4', q: '4. มีความเครียดหรือป่วยเฉียบพลันใน 3 เดือนที่ผ่านมา', opts: [[0, 'มี'], [2, 'ไม่มี']] },
    { id: 'm5', q: '5. ปัญหาด้านจิตประสาท/สมองเสื่อม/ซึมเศร้า', opts: [[0, 'รุนแรง'], [1, 'เล็กน้อย'], [2, 'ไม่มี']] },
    { id: 'm6', q: '6. ดัชนีมวลกาย (BMI) หรือเส้นรอบวงน่อง', opts: [[0, 'BMI < 19 (หรือน่อง < 31 ซม.)'], [1, 'BMI 19–20.9'], [2, 'BMI 21–22.9'], [3, 'BMI ≥ 23 (หรือน่อง ≥ 31 ซม.)']] }
  ];

  let S = {
    phase: 'select', // select | adl | memory | mood | tug | mna | review | done
    pid: ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || '',
    selectedTools: ['ADL', 'Mini-Cog', '2Q', 'TUG', 'MNA-SF'],
    adl: {},
    minicog: { recall: 3, clock: 2 },
    q2: { q2_1: 0, q2_2: 0 },
    q9: {},
    tugSec: '',
    tugRunning: false,
    tugStart: 0,
    mna: {},
    autoCreatePlans: true,
    busy: false,
    err: '',
    savedRes: null
  };
  let timerHandle = null;

  function toolFlow() {
    const map = { 'ADL': 'adl', 'Mini-Cog': 'memory', '2Q': 'mood', 'TUG': 'tug', 'MNA-SF': 'mna' };
    return ['select', ...S.selectedTools.map(t => map[t]), 'review'];
  }

  function computeResults() {
    const results = [];
    const suggested = [];

    if (S.selectedTools.includes('ADL')) {
      const score = ADL_ITEMS.reduce((sum, it) => sum + (Number(S.adl[it.id]) || 0), 0);
      const label = score >= 12 ? 'ติดสังคม' : score >= 5 ? 'ติดบ้าน' : 'ติดเตียง';
      const risk = score >= 12 ? 'normal' : score >= 5 ? 'warning' : 'high';
      results.push({ tool: 'ADL', score, result_label: label, risk_level: risk, answers: S.adl });
      if (score <= 4) suggested.push({ problem: 'ผู้สูงอายุกลุ่มติดเตียง (ADL ' + score + '/20)', goal: 'ป้องกันแผลกดทับและภาวะแทรกซ้อน', activity: 'จัดทีม CG เยี่ยมบ้านสัปดาห์ละ 1–2 ครั้ง ฝึกญาติพลิกตัวทุก 2 ชม.' });
      else if (score <= 11) suggested.push({ problem: 'ผู้สูงอายุกลุ่มติดบ้าน (ADL ' + score + '/20)', goal: 'คงความสามารถทำกิจวัตรประจำวัน', activity: 'ฝึกฟื้นฟูการเคลื่อนไหวที่บ้านและติดตามเยี่ยมทุก 2 สัปดาห์' });
    }
    if (S.selectedTools.includes('Mini-Cog')) {
      const score = Number(S.minicog.recall) + Number(S.minicog.clock);
      const risk = score < 3 ? 'warning' : 'normal';
      results.push({ tool: 'Mini-Cog', score, result_label: score < 3 ? 'สงสัยภาวะสมองเสื่อม (<3)' : 'ความจำปกติ (≥3)', risk_level: risk, answers: S.minicog });
      if (score < 3) suggested.push({ problem: 'คัดกรองความจำผิดปกติ (Mini-Cog ' + score + '/5)', goal: 'ได้รับการตรวจยืนยันและกระตุ้นสมอง', activity: 'ส่งต่อ รพ. เพื่อประเมินเพิ่มเติมและชวนฝึกบริหารสมอง' });
    }
    if (S.selectedTools.includes('2Q')) {
      const s2 = (Number(S.q2.q2_1) || 0) + (Number(S.q2.q2_2) || 0);
      results.push({ tool: '2Q', score: s2, result_label: s2 >= 1 ? 'ผลบวก (มีความเสี่ยง)' : 'ปกติ', risk_level: s2 >= 1 ? 'high' : 'normal', answers: S.q2 });
      if (s2 >= 1) {
        const s9 = Q9_ITEMS.reduce((sum, _, i) => sum + (Number(S.q9['q9_' + i]) || 0), 0);
        const l9 = s9 >= 19 ? 'ซึมเศร้ารุนแรง' : s9 >= 13 ? 'ซึมเศร้าปานกลาง' : s9 >= 7 ? 'ซึมเศร้าระดับน้อย' : 'ไม่มี/น้อยมาก';
        results.push({ tool: '9Q', score: s9, result_label: l9, risk_level: s9 >= 7 ? 'high' : 'warning', answers: S.q9 });
        if (s9 >= 7) suggested.push({ problem: 'ภาวะซึมเศร้า (9Q ' + s9 + ' คะแนน: ' + l9 + ')', goal: 'อารมณ์ดีขึ้นและปลอดภัย', activity: 'ประสานพยาบาลจิตเวช/รพ.สต. โทรติดตามและเยี่ยมบ้านภายใน 7 วัน' });
      }
    }
    if (S.selectedTools.includes('TUG')) {
      const sec = parseFloat(S.tugSec) || 0;
      const risk = sec >= 12 ? 'high' : 'normal';
      results.push({ tool: 'TUG', score: sec, result_label: sec >= 12 ? 'เสี่ยงหกล้ม (≥12 วิ)' : 'ปกติ (<12 วิ)', risk_level: risk, answers: { seconds: sec } });
      if (sec >= 12) suggested.push({ problem: 'ความเสี่ยงหกล้มสูง (TUG ' + sec + ' วินาที)', goal: 'ป้องกันการหกล้มในบ้าน', activity: 'สำรวจและปรับสภาพบ้าน ติดราวจับห้องน้ำ ฝึกออกกำลังกายเพิ่มกำลังขา' });
    }
    if (S.selectedTools.includes('MNA-SF')) {
      const score = MNA_ITEMS.reduce((sum, it) => sum + (Number(S.mna[it.id]) || 0), 0);
      const label = score >= 12 ? 'โภชนาการปกติ' : score >= 8 ? 'เสี่ยงขาดสารอาหาร' : 'ขาดสารอาหาร';
      const risk = score >= 12 ? 'normal' : score >= 8 ? 'warning' : 'high';
      results.push({ tool: 'MNA-SF', score, result_label: label, risk_level: risk, answers: S.mna });
      if (score < 12) suggested.push({ problem: 'ปัญหาโภชนาการ (MNA-SF ' + score + '/14: ' + label + ')', goal: 'ได้รับพลังงานและโปรตีนเพียงพอ', activity: 'แนะนำเมนูโปรตีนสูงย่อยง่าย ตรวจสุขภาพช่องปาก และติดตามน้ำหนักทุกเดือน' });
    }
    return { results, suggested };
  }

  function render(scrollToTop) {
    const prevScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const flow = toolFlow();
    const stepIdx = flow.indexOf(S.phase);
    const elder = ctx.elders.find(e => e.person_id === S.pid);

    if (S.phase === 'done') {
      const r = S.savedRes || {};
      container.innerHTML = `<div class="done-box">
        <div class="done-circle" style="background:var(--indigo-l);color:var(--indigo)"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12l5 5 9-10"/></svg></div>
        <h1>บันทึกผล CGA เรียบร้อย</h1>
        <p class="sub">${elder ? esc(elder.name) : esc(S.pid)}</p>
        ${r.adl_group ? adlBadge(r.adl_group) : ''}
        <p class="small">นัดประเมินซ้ำครั้งถัดไป: ${thaiDate(r.next_due_date)}</p>
        ${r.urgentMood ? '<div class="card-alert">พบความเสี่ยงด้านอารมณ์ (2Q/9Q) ระบบส่งแจ้งเตือนเจ้าหน้าที่ทันทีแล้ว</div>' : ''}
        <div class="stack-sm" style="width:100%;margin-top:10px">
          <button type="button" class="btn btn-carer btn-full" id="cga-go-plan">เปิดแผนการดูแล</button>
          <button type="button" class="btn btn-sec btn-full" id="cga-go-gis">ดูหมุดอัปเดตบนแผนที่ GIS</button>
        </div>
      </div>`;
      container.querySelector('#cga-go-plan').onclick = () => ctx.navigate('careplan', { pid: S.pid });
      container.querySelector('#cga-go-gis').onclick = () => ctx.navigate('gis');
      window.scrollTo(0, 0);
      return;
    }

    let body = '';
    if (S.phase === 'select') {
      body = `<div class="stack">
        <h1>ประเมิน CGA รายคน</h1>
        <p class="sub">เลือกผู้สูงอายุและเครื่องมือคัดกรองมาตรฐานกระทรวงสาธารณสุข</p>
        <div class="field">
          <label for="cga-elder">ผู้สูงอายุที่ต้องการประเมิน</label>
          <select id="cga-elder">
            ${ctx.elders.length ? ctx.elders.map(e => `<option value="${esc(e.person_id)}" ${e.person_id === S.pid ? 'selected' : ''}>${esc(e.name)} (${esc(e.person_id)}) · ${esc(e.adl_group || 'ยังไม่ประเมิน')}</option>`).join('')
            : '<option value="">ยังไม่มีรายชื่อในความดูแล</option>'}
          </select>
        </div>
        <div class="field">
          <span class="lbl">เลือกด้านที่จะประเมินรอบนี้</span>
          <div class="pills">
            ${['ADL', 'Mini-Cog', '2Q', 'TUG', 'MNA-SF'].map(t => `<button type="button" class="pill carer" aria-pressed="${S.selectedTools.includes(t)}" data-tool="${t}">${t}</button>`).join('')}
          </div>
          <p class="small">ADL = กิจวัตรประจำวัน · Mini-Cog = ความจำ · 2Q/9Q = อารมณ์ · TUG = เสี่ยงหกล้ม · MNA-SF = โภชนาการ</p>
        </div>
      </div>`;
    } else if (S.phase === 'adl') {
      const score = ADL_ITEMS.reduce((s, it) => s + (Number(S.adl[it.id]) || 0), 0);
      body = `<div class="stack">
        <div class="row-between"><h1>ADL (Barthel)</h1><span id="adl-score-badge" class="badge badge-social">${score} / 20 คะแนน</span></div>
        <p class="sub">12–20 ติดสังคม · 5–11 ติดบ้าน · 0–4 ติดเตียง</p>
        ${ADL_ITEMS.map(it => `<div class="card stack-sm">
          <b>${it.q}</b>
          <div class="pills">${it.opts.map(o => `<button type="button" class="pill carer" aria-pressed="${String(S.adl[it.id]) === String(o[0])}" data-adl="${it.id}" data-val="${o[0]}">${o[0]}: ${o[1]}</button>`).join('')}</div>
        </div>`).join('')}
      </div>`;
    } else if (S.phase === 'memory') {
      body = `<div class="stack">
        <h1>คัดกรองความจำ (Mini-Cog)</h1>
        <p class="sub">บอกคำ 3 คำ (เช่น กล้วย-พระอาทิตย์-เก้าอี้) ให้วาดหน้าปัดนาฬิกาเวลา 11:10 น. แล้วถามทวน 3 คำ</p>
        <div class="card stack-sm">
          <b>1. จำคำได้กี่คำ (0–3 คะแนน)</b>
          <div class="pills">${[0, 1, 2, 3].map(n => `<button type="button" class="pill carer" aria-pressed="${S.minicog.recall === n}" data-mc="recall" data-val="${n}">${n} คำ</button>`).join('')}</div>
        </div>
        <div class="card stack-sm">
          <b>2. วาดหน้าปัดนาฬิกา (0 หรือ 2 คะแนน)</b>
          <div class="pills">
            <button type="button" class="pill carer" aria-pressed="${S.minicog.clock === 2}" data-mc="clock" data-val="2">2: วาดถูกต้อง (ตัวเลขและเข็มครบ)</button>
            <button type="button" class="pill carer" aria-pressed="${S.minicog.clock === 0}" data-mc="clock" data-val="0">0: วาดไม่ถูกต้อง</button>
          </div>
        </div>
      </div>`;
    } else if (S.phase === 'mood') {
      const s2 = (Number(S.q2.q2_1) || 0) + (Number(S.q2.q2_2) || 0);
      body = `<div class="stack">
        <h1>คัดกรองอารมณ์ (2Q${s2 >= 1 ? ' → 9Q' : ''})</h1>
        ${Q2_ITEMS.map(it => `<div class="card stack-sm">
          <b>${it.q}</b>
          <div class="pills">
            <button type="button" class="pill carer" aria-pressed="${S.q2[it.id] === 0}" data-q2="${it.id}" data-val="0">ไม่มี (0)</button>
            <button type="button" class="pill carer" aria-pressed="${S.q2[it.id] === 1}" data-q2="${it.id}" data-val="1">มี (1)</button>
          </div>
        </div>`).join('')}
        ${s2 >= 1 ? `<div class="card-alert"><b>2Q ผลบวก:</b> กรุณาประเมิน 9Q ต่อด้านล่าง (ระบบจะแจ้งเตือนเจ้าหน้าที่ทันทีเมื่อบันทึก)</div>
          ${Q9_ITEMS.map((txt, idx) => `<div class="card stack-sm">
            <b>${idx + 1}. ${txt}</b>
            <div class="pills">${[[0, 'ไม่มีเลย'], [1, 'เป็นบางวัน'], [2, 'เป็นบ่อย'], [3, 'เป็นทุกวัน']].map(o => `<button type="button" class="pill carer" aria-pressed="${Number(S.q9['q9_' + idx] || 0) === o[0]}" data-q9="q9_${idx}" data-val="${o[0]}">${o[0]}: ${o[1]}</button>`).join('')}</div>
          </div>`).join('')}` : ''}
      </div>`;
    } else if (S.phase === 'tug') {
      body = `<div class="stack">
        <h1>ประเมินความเสี่ยงหกล้ม (TUG)</h1>
        <p class="sub">ให้ผู้สูงอายุลุกจากเก้าอี้ เดิน 3 เมตร หมุนตัวเดินกลับมานั่ง (≥ 12 วินาที = เสี่ยงหกล้ม)</p>
        <div class="card stack-sm">
          <div class="timer-display" id="tug-clock">${S.tugSec ? S.tugSec + ' วินาที' : '0.0 วินาที'}</div>
          <div style="display:flex;gap:10px">
            <button type="button" class="btn ${S.tugRunning ? 'btn-red' : 'btn-carer'} btn-full" id="tug-toggle">${S.tugRunning ? 'หยุดจับเวลา' : 'เริ่มจับเวลา'}</button>
            <button type="button" class="btn btn-sec" id="tug-reset">ล้าง</button>
          </div>
          <div class="field" style="margin-top:8px">
            <label for="tug-inp">หรือกรอกเวลาเอง (วินาที)</label>
            <input id="tug-inp" type="number" step="0.1" inputmode="decimal" value="${esc(S.tugSec)}" placeholder="เช่น 11.5">
          </div>
        </div>
      </div>`;
    } else if (S.phase === 'mna') {
      body = `<div class="stack">
        <h1>ประเมินโภชนาการ (MNA-SF)</h1>
        <p class="sub">12–14 ปกติ · 8–11 เสี่ยงขาดสารอาหาร · 0–7 ขาดสารอาหาร</p>
        ${MNA_ITEMS.map(it => `<div class="card stack-sm">
          <b>${it.q}</b>
          <div class="pills">${it.opts.map(o => `<button type="button" class="pill carer" aria-pressed="${String(S.mna[it.id]) === String(o[0])}" data-mna="${it.id}" data-val="${o[0]}">${o[0]}: ${o[1]}</button>`).join('')}</div>
        </div>`).join('')}
      </div>`;
    } else if (S.phase === 'review') {
      const { results, suggested } = computeResults();
      const age = elder ? calcAge(elder.dob) : '';
      body = `<div class="stack">
        <h1>สรุปผลประเมิน CGA</h1>
        <div class="card-carer">
          <b>${elder ? esc(elder.name) : esc(S.pid)}${age ? ' (' + age + ' ปี)' : ''}</b>
          <p class="small">${esc(S.pid)} · ผลประเมินจะถูกส่งเป็นการ์ด Flex เข้าแชท LINE และอัปเดตหมุดบนแผนที่ GIS อัตโนมัติ</p>
        </div>
        <div class="card" style="padding:6px 16px">
          ${results.map(r => `<div class="kv-row">
            <span>${esc(r.tool)}</span>
            <span class="badge ${r.risk_level === 'high' ? 'badge-high' : r.risk_level === 'warning' ? 'badge-warn' : 'badge-ok'}">${esc(r.result_label)} (${r.score})</span>
          </div>`).join('')}
        </div>
        ${suggested.length ? `<div class="card stack-sm">
          <h3>คำแนะนำแผนการดูแลจากปัญหาที่พบ</h3>
          ${suggested.map(pl => `<div style="border-left:3px solid var(--indigo);padding-left:10px"><b>${esc(pl.problem)}</b><p class="small">${esc(pl.activity)}</p></div>`).join('')}
          <label class="consent-box" style="background:var(--indigo-l);border-color:#C7D2FE;margin-top:6px">
            <input type="checkbox" id="cga-autoplan" ${S.autoCreatePlans ? 'checked' : ''}>
            <span>สร้างรายการเหล่านี้เข้า "แผนการดูแล" ให้อัตโนมัติ</span>
          </label>
        </div>` : '<div class="ok-msg">ผลประเมินอยู่ในเกณฑ์ปกติทุกด้านที่ตรวจ</div>'}
      </div>`;
    }

    container.innerHTML = `<div class="prog"><span>ขั้นที่ ${stepIdx + 1} จาก ${flow.length}</span><div class="bar carer"><div style="width:${Math.round((stepIdx + 1) / flow.length * 100)}%"></div></div></div>
      ${body}
      ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
      <div class="nav-row">
        ${stepIdx > 0 ? '<button type="button" class="btn btn-sec" id="cga-back">ย้อนกลับ</button>' : ''}
        <button type="button" class="btn btn-carer" id="cga-next" ${S.busy ? 'disabled' : ''}>${S.busy ? 'กำลังบันทึก...' : S.phase === 'review' ? 'บันทึกผลและส่งการ์ดเข้าแชท' : 'ถัดไป'}</button>
      </div>`;

    bind(flow, stepIdx);
    if (scrollToTop) window.scrollTo(0, 0);
    else window.scrollTo(0, prevScrollY);
  }

  function stopTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
    S.tugRunning = false;
  }

  function setGroupPressed(attr, key, val) {
    container.querySelectorAll(`[${attr}="${key}"]`).forEach(el => {
      el.setAttribute('aria-pressed', String(el.dataset.val) === String(val) ? 'true' : 'false');
    });
  }

  function bind(flow, stepIdx) {
    const sel = container.querySelector('#cga-elder');
    if (sel) sel.onchange = () => { S.pid = sel.value; };
    container.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => {
      const t = b.dataset.tool;
      if (S.selectedTools.includes(t)) S.selectedTools = S.selectedTools.filter(x => x !== t);
      else S.selectedTools.push(t);
      render(false);
    });
    container.querySelectorAll('[data-adl]').forEach(b => b.onclick = () => {
      S.adl[b.dataset.adl] = Number(b.dataset.val);
      setGroupPressed('data-adl', b.dataset.adl, b.dataset.val);
      const badge = container.querySelector('#adl-score-badge');
      if (badge) {
        const sc = ADL_ITEMS.reduce((s, it) => s + (Number(S.adl[it.id]) || 0), 0);
        badge.textContent = sc + ' / 20 คะแนน';
      }
    });
    container.querySelectorAll('[data-mc]').forEach(b => b.onclick = () => {
      S.minicog[b.dataset.mc] = Number(b.dataset.val);
      setGroupPressed('data-mc', b.dataset.mc, b.dataset.val);
    });
    container.querySelectorAll('[data-q2]').forEach(b => b.onclick = () => {
      S.q2[b.dataset.q2] = Number(b.dataset.val);
      render(false);
    });
    container.querySelectorAll('[data-q9]').forEach(b => b.onclick = () => {
      S.q9[b.dataset.q9] = Number(b.dataset.val);
      setGroupPressed('data-q9', b.dataset.q9, b.dataset.val);
    });
    container.querySelectorAll('[data-mna]').forEach(b => b.onclick = () => {
      S.mna[b.dataset.mna] = Number(b.dataset.val);
      setGroupPressed('data-mna', b.dataset.mna, b.dataset.val);
    });

    const tugBtn = container.querySelector('#tug-toggle');
    if (tugBtn) tugBtn.onclick = () => {
      if (S.tugRunning) { stopTimer(); render(false); }
      else {
        S.tugRunning = true; S.tugStart = performance.now();
        tugBtn.textContent = 'หยุดจับเวลา'; tugBtn.className = 'btn btn-red btn-full';
        timerHandle = setInterval(() => {
          S.tugSec = ((performance.now() - S.tugStart) / 1000).toFixed(1);
          const clk = container.querySelector('#tug-clock');
          const inp = container.querySelector('#tug-inp');
          if (clk) clk.textContent = S.tugSec + ' วินาที';
          if (inp) inp.value = S.tugSec;
        }, 100);
      }
    };
    const tugReset = container.querySelector('#tug-reset');
    if (tugReset) tugReset.onclick = () => { stopTimer(); S.tugSec = ''; render(false); };
    const tugInp = container.querySelector('#tug-inp');
    if (tugInp) tugInp.oninput = e => { S.tugSec = e.target.value; };
    const ap = container.querySelector('#cga-autoplan');
    if (ap) ap.onchange = e => { S.autoCreatePlans = e.target.checked; };

    const back = container.querySelector('#cga-back');
    if (back) back.onclick = () => { stopTimer(); S.err = ''; S.phase = flow[stepIdx - 1]; render(true); };
    const next = container.querySelector('#cga-next');
    if (next) next.onclick = async () => {
      stopTimer();
      if (S.phase === 'select') {
        if (!S.pid) { S.err = 'กรุณาเลือกผู้สูงอายุก่อน'; return render(false); }
        if (!S.selectedTools.length) { S.err = 'กรุณาเลือกอย่างน้อย 1 เครื่องมือ'; return render(false); }
      }
      if (S.phase === 'adl' && ADL_ITEMS.some(it => S.adl[it.id] === undefined)) {
        S.err = 'กรุณาตอบให้ครบทั้ง 10 ข้อ'; return render(false);
      }
      if (S.phase === 'tug' && (!S.tugSec || parseFloat(S.tugSec) <= 0)) {
        S.err = 'กรุณาจับเวลาหรือกรอกจำนวนวินาที'; return render(false);
      }
      if (S.phase === 'mna' && MNA_ITEMS.some(it => S.mna[it.id] === undefined)) {
        S.err = 'กรุณาตอบให้ครบทั้ง 6 ข้อ'; return render(false);
      }
      if (S.phase === 'review') {
        S.busy = true; S.err = ''; render(false);
        const { results, suggested } = computeResults();
        const res = await call('submitCga', { person_id: S.pid, results, autoCreatePlans: S.autoCreatePlans, suggestedPlans: suggested });
        S.busy = false;
        if (!res.ok) { S.err = res.error || 'บันทึกไม่สำเร็จ'; return render(false); }
        S.savedRes = res; S.phase = 'done';
        return render(true);
      }
      S.err = ''; S.phase = flow[stepIdx + 1]; render(true);
    };
  }

  render(true);
};
