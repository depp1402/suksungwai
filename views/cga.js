/**
 * ประเมิน CGA รายคน (ADL Barthel, Mini-Cog, 2Q → 9Q, TUG พร้อมจับเวลา, MNA-SF, Thai CV Risk Score 2.5 รามาธิบดี)
 * คำนวณคะแนนอัตโนมัติ แจ้งผลทันทีหลังประเมินเสร็จ สร้างคำแนะนำแผนการดูแล และส่งการ์ด Flex เข้าแชท LINE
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

  const ALL_TOOLS = ['ADL', 'Mini-Cog', '2Q', 'TUG', 'MNA-SF', 'Thai CV Risk'];

  let S = {
    phase: 'select', // select | adl | memory | mood | tug | mna | cvd | review | done
    pid: ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || '',
    selectedTools: ['ADL', 'Mini-Cog', '2Q', 'TUG', 'MNA-SF', 'Thai CV Risk'],
    adl: {},
    minicog: { recall: 3, clock: 2 },
    q2: { q2_1: 0, q2_2: 0 },
    q9: {},
    tugSec: '',
    tugRunning: false,
    tugStart: 0,
    mna: {},
    cvd: { mode: 'noblood', wcUnit: 'cm', age: '', sex: 0, sbp: '', dm: 0, smoke: 0, tc: '', wc: '', height: '', sbpEdited: false },
    autoCreatePlans: true,
    busy: false,
    err: '',
    savedRes: null,
    lastCvdCalc: null
  };
  let timerHandle = null;

  function stopTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
    S.tugRunning = false;
  }
  if (ctx.onCleanup) ctx.onCleanup(stopTimer);

  function prefillCvdFromElder(pid) {
    const el = ctx.elders.find(e => e.person_id === pid);
    if (!el) return;
    const age = calcAge(el.dob);
    S.cvd.age = age !== '' ? String(age) : '';
    S.cvd.sex = String(el.gender || '').includes('ชาย') ? 1 : 0;
    S.cvd.dm = String(el.diseases || '').includes('เบาหวาน') ? 1 : 0;
    S.cvd.sbp = '';
    S.cvd.sbpEdited = false;
    // ดึงความดันตัวบนล่าสุดมาเติมให้อัตโนมัติ (ไม่บล็อกหน้าจอ)
    call('getHealthLogs', { person_id: pid }).then(res => {
      if (ctx.isStale && ctx.isStale()) return;
      if (S.pid !== pid || S.cvd.sbpEdited) return;
      if (res && res.ok && Array.isArray(res.logs)) {
        const lastBp = res.logs.filter(l => l.type === 'bp').pop();
        if (lastBp && lastBp.value) {
          S.cvd.sbp = String(lastBp.value);
          const inp = container.querySelector('#cvd-sbp');
          if (inp && !inp.value) {
            inp.value = S.cvd.sbp;
            refreshCvdLiveBox();
          }
        }
      }
    }).catch(() => {});
  }

  /**
   * สูตรคำนวณ Thai CV Risk Score 2.5 ตรงตามคณะแพทยศาสตร์โรงพยาบาลรามาธิบดี (scripts/formular.js)
   * รองรับทั้ง 3 สูตรทางการ: (1) มีผลเลือด Total Cholesterol, (2) ไม่มีผลเลือด รอบเอว/ส่วนสูง (WHtR), (3) ไม่มีผลเลือด รอบเอวอย่างเดียว
   */
  function calcThaiCvRisk(c) {
    const age = parseFloat(c.age) || 0;
    const sex = Number(c.sex) ? 1 : 0;
    const sbp = parseFloat(c.sbp) || 0;
    const dm = Number(c.dm) ? 1 : 0;
    const smoke = Number(c.smoke) ? 1 : 0;
    const tc = c.mode === 'blood' ? (parseFloat(c.tc) || 0) : 0;
    const rawWc = c.mode === 'noblood' ? (parseFloat(c.wc) || 0) : 0;
    const wcCm = c.wcUnit === 'inch' ? (rawWc * 2.5) : rawWc;
    const heightCm = c.mode === 'noblood' ? (parseFloat(c.height) || 0) : 0;
    const whr = (wcCm > 0 && heightCm > 0) ? (wcCm / heightCm) : 0;

    if (age < 1 || sbp < 70) return { valid: false, reason: 'กรุณากรอกอายุ (ปี) และความดันตัวบน SBP (≥ 70 mmHg)' };
    if (c.mode === 'blood' && tc <= 0) return { valid: false, reason: 'กรุณากรอกค่า Total Cholesterol (mg/dL)' };
    if (c.mode === 'noblood' && wcCm <= 0) return { valid: false, reason: 'กรุณาพิมพ์ค่ารอบเอวที่วัดได้ (' + (c.wcUnit === 'inch' ? 'นิ้ว' : 'ซม.') + ')' };

    const surRoot = 0.964588;
    let compareSbp = 120;
    if (sex === 1 && age > 60) compareSbp = 132;
    if (sex === 0 && age <= 60) compareSbp = 115;
    if (sex === 0 && age > 60) compareSbp = 130;
    const compareWhr = sex === 1 ? 0.58125 : 0.52667;
    const compareWc = sex === 1 ? 93 : 79;

    let fullScore = 0, predRisk = 0, cmpScore = 0, cmpRisk = 0, method = '';
    if (tc > 0) {
      method = 'สูตรมีผลเลือด (Total Cholesterol)';
      fullScore = (0.08183 * age) + (0.39499 * sex) + (0.02084 * sbp) + (0.69974 * dm) + (0.00212 * tc) + (0.41916 * smoke);
      predRisk = 1 - Math.pow(surRoot, Math.exp(fullScore - 7.04423));
      cmpScore = (0.08183 * age) + (0.39499 * sex) + (0.02084 * compareSbp) + (0.00212 * 200);
      cmpRisk = 1 - Math.pow(surRoot, Math.exp(cmpScore - 7.04423));
    } else if (whr > 0) {
      method = 'สูตรไม่มีผลเลือด (รอบเอว/ส่วนสูง · WHtR)';
      fullScore = (0.079 * age) + (0.128 * sex) + (0.019350987 * sbp) + (0.58454 * dm) + (3.512566 * whr) + (0.459 * smoke);
      predRisk = 1 - Math.pow(surRoot, Math.exp(fullScore - 7.712325));
      cmpScore = (0.079 * age) + (0.128 * sex) + (0.019350987 * compareSbp) + (3.512566 * compareWhr);
      cmpRisk = 1 - Math.pow(surRoot, Math.exp(cmpScore - 7.712325));
    } else {
      method = 'สูตรไม่มีผลเลือด (รอบเอวอย่างเดียว)';
      fullScore = (0.08372 * age) + (0.05988 * sex) + (0.02034 * sbp) + (0.59953 * dm) + (0.01283 * wcCm) + (0.459 * smoke);
      predRisk = 1 - Math.pow(surRoot, Math.exp(fullScore - 7.31047));
      cmpScore = (0.08372 * age) + (0.05988 * sex) + (0.02034 * compareSbp) + (0.01283 * compareWc);
      cmpRisk = 1 - Math.pow(surRoot, Math.exp(cmpScore - 7.31047));
    }

    const pct = Math.round(predRisk * 10000) / 100;
    const pctDisplay = predRisk > 0.30 ? 'มากกว่า 30%' : pct.toFixed(2) + '%';
    const ratio = cmpRisk > 0 ? (predRisk / cmpRisk) : 1;
    let cmpText = 'ใกล้เคียงกับคนไทยเพศและอายุเดียวกันที่ไม่มีปัจจัยเสี่ยง';
    if (ratio > 1.1) cmpText = 'สูงเป็น ' + ratio.toFixed(1) + ' เท่า ของคนไทยเพศและอายุเดียวกันที่ไม่มีปัจจัยเสี่ยง';
    else if (ratio < 0.9) cmpText = 'ต่ำกว่าคนไทยเพศและอายุเดียวกัน (' + ratio.toFixed(1) + ' เท่า)';

    let tier = 'เสี่ยงน้อย', cls = 'low', riskLevel = 'normal', pinPos = Math.min(24, (pct / 10) * 25);
    let advice = 'ออกกำลังกายสม่ำเสมอ รับประทานผักผลไม้เป็นประจำ และตรวจสุขภาพประจำปี';
    if (predRisk >= 0.10 && predRisk < 0.20) {
      tier = 'เสี่ยงปานกลาง'; cls = 'mod'; riskLevel = 'warning'; pinPos = 25 + ((pct - 10) / 10) * 25;
      advice = 'ออกกำลังกายสม่ำเสมอ ปรับอาหารลดเค็ม/หวาน/มัน และตรวจติดตามความดันและผลเลือดสม่ำเสมอ';
    } else if (predRisk >= 0.20 && predRisk <= 0.30) {
      tier = 'เสี่ยงสูง'; cls = 'high'; riskLevel = 'high'; pinPos = 50 + ((pct - 20) / 10) * 25;
      advice = 'ควรปรึกษาแพทย์ที่ รพ.สต./รพช. เพื่อประเมินการรักษาและควบคุมปัจจัยเสี่ยงอย่างใกล้ชิด';
    } else if (predRisk > 0.30) {
      tier = 'เสี่ยงสูงมาก'; cls = 'vhigh'; riskLevel = 'high'; pinPos = 90;
      advice = 'ต้องพบแพทย์เพื่อประเมินและรับการรักษาอย่างเร่งด่วน พร้อมคุมปัจจัยเสี่ยงทุกด้านอย่างเคร่งครัด';
    }

    const factors = [];
    if (smoke === 1) factors.push('เลิกสูบบุหรี่');
    if (dm === 1) factors.push('ควบคุมระดับน้ำตาลในเลือดให้อยู่ในเกณฑ์ปกติ');
    if (sbp >= 140) factors.push('ควบคุมความดันโลหิตให้ต่ำกว่า 140/90 mmHg');
    if (tc >= 220) factors.push('พบแพทย์เพื่อลดระดับคอเลสเตอรอลในเลือด');
    if ((sex === 1 && wcCm >= 90) || (sex === 0 && wcCm >= 80)) factors.push('ลดรอบเอวและควบคุมน้ำหนักให้อยู่ในเกณฑ์');

    return {
      valid: true, pct, pctDisplay, tier, cls, riskLevel, pinPos, cmpText, advice, factors, method,
      ageOver70: age > 70, age, sex, sbp, dm, smoke, tc, wcCm: Math.round(wcCm * 10) / 10, heightCm
    };
  }

  function renderCvdResultBlock(res) {
    if (!res || !res.valid) {
      return `<div class="cvd-caution">${esc((res && res.reason) || 'กรอกข้อมูลด้านบนให้ครบเพื่อคำนวณความเสี่ยง 10 ปี')}</div>`;
    }
    return `<div class="stack-sm">
      <div class="cvd-hero ${res.cls}">
        <div style="font-size:13px;font-weight:600">โอกาสเสี่ยงเกิดโรคหัวใจและหลอดเลือดใน 10 ปี (Thai CV Risk)</div>
        <div class="cvd-pct">${esc(res.pctDisplay)}</div>
        <span class="cvd-badge">กลุ่ม${esc(res.tier)}</span>
        <div class="cvd-gauge"><div class="cvd-pin" style="left:${res.pinPos}%"></div></div>
        <div class="cvd-labels">
          <span>&lt;10%<br>น้อย</span>
          <span>10–19%<br>ปานกลาง</span>
          <span>20–30%<br>สูง</span>
          <span>&gt;30%<br>สูงมาก</span>
        </div>
        <div style="font-size:13.5px;margin-top:8px;font-weight:600">${esc(res.cmpText)}</div>
        <div style="font-size:12px;opacity:0.85;margin-top:2px">${esc(res.method)}</div>
      </div>
      ${res.ageOver70 ? `<div class="cvd-caution"><b>หมายเหตุวิชาการ:</b> อายุ ${res.age} ปี เกินช่วง 35–70 ปีของกลุ่มตัวอย่าง EGAT (และไม่ใช้กับผู้ที่เคยเป็นโรคหัวใจ/หลอดเลือดสมอง/AF) ให้ใช้ประกอบการคัดกรองเบื้องต้นร่วมกับดุลยพินิจแพทย์ครับ</div>` : ''}
      <div class="card stack-sm" style="padding:12px;text-align:left">
        <b style="font-size:14.5px">คำแนะนำเฉพาะราย</b>
        <div class="small" style="color:var(--ink)">${esc(res.advice)}</div>
        ${res.factors.length ? `<div class="small" style="background:var(--teal-l);color:var(--teal-d);padding:8px 10px;border-radius:10px"><b>ปัจจัยเสี่ยงที่ควรปรับ:</b> ${esc(res.factors.join(' · '))}</div>` : ''}
        <div class="small" style="text-align:right">อ้างอิง: Thai CV Risk Score 2.5 · คณะแพทยศาสตร์ รพ.รามาธิบดี ม.มหิดล</div>
      </div>
    </div>`;
  }

  function refreshCvdLiveBox() {
    const box = container.querySelector('#cvd-live-box');
    if (box) box.innerHTML = renderCvdResultBlock(calcThaiCvRisk(S.cvd));
  }

  function toolFlow() {
    const map = { 'ADL': 'adl', 'Mini-Cog': 'memory', '2Q': 'mood', 'TUG': 'tug', 'MNA-SF': 'mna', 'Thai CV Risk': 'cvd' };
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
    if (S.selectedTools.includes('Thai CV Risk')) {
      const cv = calcThaiCvRisk(S.cvd);
      if (cv.valid) {
        S.lastCvdCalc = cv;
        results.push({
          tool: 'THAI_CVD',
          score: cv.pct,
          result_label: cv.pctDisplay + ' (' + cv.tier + ')',
          risk_level: cv.riskLevel,
          answers: {
            mode: S.cvd.mode, method: cv.method, age: cv.age, sex: cv.sex, sbp: cv.sbp,
            dm: cv.dm, smoke: cv.smoke, tc: cv.tc, wc_cm: cv.wcCm, height_cm: cv.heightCm,
            pct_display: cv.pctDisplay, tier: cv.tier, cmp_text: cv.cmpText
          }
        });
        if (cv.riskLevel !== 'normal' || cv.factors.length) {
          suggested.push({
            problem: 'ความเสี่ยงโรคหัวใจและหลอดเลือด 10 ปี: ' + cv.pctDisplay + ' (' + cv.tier + ')',
            goal: 'ลดปัจจัยเสี่ยงและป้องกันโรคหลอดเลือดสมอง/หัวใจ',
            activity: (cv.factors.length ? cv.factors.join(', ') + ' · ' : '') + cv.advice
          });
        }
      }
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
      const doneResults = S.savedResults || [];
      container.innerHTML = `<div class="done-box">
        <div class="done-circle" style="background:var(--indigo-l);color:var(--indigo)"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12l5 5 9-10"/></svg></div>
        <h1>บันทึกผล CGA เรียบร้อย</h1>
        <p class="sub">${elder ? esc(elder.name) : esc(S.pid)} · ส่งการ์ดแจ้งผลเข้าแชท LINE ทันทีแล้ว</p>
        ${r.adl_group ? adlBadge(r.adl_group) : ''}
        <p class="small">นัดประเมินซ้ำครั้งถัดไป: ${thaiDate(r.next_due_date)}</p>
        ${S.lastCvdCalc && S.lastCvdCalc.valid ? `<div style="width:100%;margin-top:8px">${renderCvdResultBlock(S.lastCvdCalc)}</div>` : ''}
        ${doneResults.length ? `<div class="card" style="width:100%;padding:6px 14px;text-align:left;margin-top:6px">
          ${doneResults.map(it => `<div class="kv-row">
            <span>${esc(it.tool === 'THAI_CVD' ? 'Thai CV Risk' : it.tool)}</span>
            <span class="badge ${it.risk_level === 'high' ? 'badge-high' : it.risk_level === 'warning' ? 'badge-warn' : 'badge-ok'}">${esc(it.result_label)}${it.tool === 'THAI_CVD' ? '' : ' (' + it.score + ')'}</span>
          </div>`).join('')}
        </div>` : ''}
        ${r.urgentMood ? '<div class="card-alert" style="width:100%">พบความเสี่ยงด้านอารมณ์ (2Q/9Q) ระบบส่งแจ้งเตือนเจ้าหน้าที่ทันทีแล้ว</div>' : ''}
        ${r.highCvd ? '<div class="card-alert" style="width:100%">ความเสี่ยง Thai CV Risk สูง (≥ 20%) แนะนำประสานพบแพทย์และติดตามความดันใกล้ชิด</div>' : ''}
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
        <p class="sub">เลือกผู้สูงอายุและเครื่องมือคัดกรองมาตรฐาน (รวม Thai CV Risk Score รามาธิบดี)</p>
        <div class="field">
          <label for="cga-elder">ผู้สูงอายุที่ต้องการประเมิน</label>
          <select id="cga-elder">
            ${ctx.elders.length ? ctx.elders.map(e => `<option value="${esc(e.person_id)}" ${e.person_id === S.pid ? 'selected' : ''}>${esc(e.name)} (${esc(e.person_id)}) · ${esc(e.adl_group || 'ยังไม่ประเมิน')}</option>`).join('')
            : '<option value="">ยังไม่มีรายชื่อในความดูแล</option>'}
          </select>
        </div>
        <div class="field">
          <span class="lbl">เลือกด้านที่จะประเมินรอบนี้ (แตะเปิด/ปิดแต่ละด้านได้)</span>
          <div class="pills">
            ${ALL_TOOLS.map(t => `<button type="button" class="pill carer" aria-pressed="${S.selectedTools.includes(t)}" data-tool="${t}">${t}</button>`).join('')}
          </div>
          <p class="small">ADL = กิจวัตร · Mini-Cog = ความจำ · 2Q/9Q = อารมณ์ · TUG = เสี่ยงหกล้ม · MNA-SF = โภชนาการ · Thai CV Risk = เสี่ยงโรคหัวใจ/หลอดเลือด 10 ปี</p>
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
    } else if (S.phase === 'cvd') {
      const c = S.cvd;
      body = `<div class="stack">
        <h1>Thai CV Risk Score (รามาธิบดี)</h1>
        <p class="sub">ประเมินโอกาสเกิดโรคหัวใจและหลอดเลือดใน 10 ปีข้างหน้า · ดึงอายุ เพศ เบาหวาน และความดันล่าสุดให้อัตโนมัติ</p>

        <div class="card stack-sm">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div class="field"><label for="cvd-age">อายุ (ปี) *</label><input id="cvd-age" type="number" inputmode="numeric" value="${esc(c.age)}" placeholder="เช่น 65"></div>
            <div class="field"><label for="cvd-sbp">ความดันตัวบน SBP *</label><input id="cvd-sbp" type="number" inputmode="numeric" value="${esc(c.sbp)}" placeholder="เช่น 138"></div>
          </div>

          <div class="field">
            <span class="lbl">เพศ</span>
            <div class="pills">
              <button type="button" class="pill carer" aria-pressed="${c.sex === 1}" data-cvd-sex="1">ชาย</button>
              <button type="button" class="pill carer" aria-pressed="${c.sex === 0}" data-cvd-sex="0">หญิง</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="field">
              <span class="lbl">เป็นเบาหวาน (DM)</span>
              <div class="pills">
                <button type="button" class="pill carer" aria-pressed="${c.dm === 0}" data-cvd-dm="0">ไม่เป็น</button>
                <button type="button" class="pill carer" aria-pressed="${c.dm === 1}" data-cvd-dm="1">เป็น</button>
              </div>
            </div>
            <div class="field">
              <span class="lbl">สูบบุหรี่</span>
              <div class="pills">
                <button type="button" class="pill carer" aria-pressed="${c.smoke === 0}" data-cvd-smoke="0">ไม่สูบ</button>
                <button type="button" class="pill carer" aria-pressed="${c.smoke === 1}" data-cvd-smoke="1">สูบอยู่</button>
              </div>
            </div>
          </div>

          <div class="field">
            <span class="lbl">วิธีคำนวณ (เลือกตามข้อมูลที่มีหน้างาน)</span>
            <div class="seg-bar">
              <button type="button" class="seg-pill ${c.mode === 'noblood' ? 'active' : ''}" data-cvd-mode="noblood">ไม่มีผลเลือด (รอบเอว)</button>
              <button type="button" class="seg-pill ${c.mode === 'blood' ? 'active' : ''}" data-cvd-mode="blood">มีผลเลือด (ไขมันรวม)</button>
            </div>
          </div>

          ${c.mode === 'blood' ? `
            <div class="field">
              <label for="cvd-tc">Total Cholesterol (mg/dL) *</label>
              <input id="cvd-tc" type="number" inputmode="numeric" value="${esc(c.tc)}" placeholder="พิมพ์ค่าคอเลสเตอรอลรวม เช่น 215">
            </div>
          ` : `
            <div class="field">
              <div class="row-between" style="margin-bottom:4px">
                <label for="cvd-wc" style="margin:0">รอบเอวที่วัดได้ (${c.wcUnit === 'inch' ? 'นิ้ว' : 'ซม.'}) *</label>
                <button type="button" class="small" id="cvd-toggle-unit" style="color:var(--indigo);font-weight:700;background:none;border:0;cursor:pointer;padding:2px 0">สลับเป็นหน่วย${c.wcUnit === 'inch' ? 'เซนติเมตร (ซม.)' : 'นิ้ว'}</button>
              </div>
              <input id="cvd-wc" type="number" step="0.1" inputmode="decimal" value="${esc(c.wc)}" placeholder="${c.wcUnit === 'inch' ? 'พิมพ์รอบเอวที่วัดได้ เช่น 34' : 'พิมพ์รอบเอวที่วัดได้ เช่น 85'}">
            </div>
            <div class="field">
              <label for="cvd-ht">ส่วนสูง (ซม. · เว้นว่างได้ถ้าไม่ได้วัด)</label>
              <input id="cvd-ht" type="number" step="0.5" inputmode="decimal" value="${esc(c.height)}" placeholder="เช่น 158 (ถ้าไม่กรอกจะใช้สูตรรอบเอวอย่างเดียว)">
            </div>
          `}
        </div>

        <div id="cvd-live-box">${renderCvdResultBlock(calcThaiCvRisk(c))}</div>
      </div>`;
    } else if (S.phase === 'review') {
      const { results, suggested } = computeResults();
      const age = elder ? calcAge(elder.dob) : '';
      body = `<div class="stack">
        <h1>สรุปผลประเมิน CGA</h1>
        <div class="card-carer">
          <b>${elder ? esc(elder.name) : esc(S.pid)}${age ? ' (' + age + ' ปี)' : ''}</b>
          <p class="small">${esc(S.pid)} · กดบันทึกแล้วระบบจะแสดงผลทันที พร้อมส่งการ์ดแจ้งผลเข้าแชท LINE และอัปเดตแผนที่ GIS อัตโนมัติ</p>
        </div>
        ${S.selectedTools.includes('Thai CV Risk') && S.lastCvdCalc && S.lastCvdCalc.valid ? renderCvdResultBlock(S.lastCvdCalc) : ''}
        <div class="card" style="padding:6px 16px">
          ${results.map(r => `<div class="kv-row">
            <span>${esc(r.tool === 'THAI_CVD' ? 'Thai CV Risk' : r.tool)}</span>
            <span class="badge ${r.risk_level === 'high' ? 'badge-high' : r.risk_level === 'warning' ? 'badge-warn' : 'badge-ok'}">${esc(r.result_label)}${r.tool === 'THAI_CVD' ? '' : ' (' + r.score + ')'}</span>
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
        <button type="button" class="btn btn-carer" id="cga-next" ${S.busy ? 'disabled' : ''}>${S.busy ? 'กำลังบันทึก...' : S.phase === 'review' ? 'บันทึกผลและส่งการ์ดแจ้งผล' : 'ถัดไป'}</button>
      </div>`;

    bind(flow, stepIdx);
    if (scrollToTop) window.scrollTo(0, 0);
    else window.scrollTo(0, prevScrollY);
  }

  function setGroupPressed(attr, key, val) {
    container.querySelectorAll(`[${attr}="${key}"]`).forEach(el => {
      el.setAttribute('aria-pressed', String(el.dataset.val) === String(val) ? 'true' : 'false');
    });
  }

  function bind(flow, stepIdx) {
    const sel = container.querySelector('#cga-elder');
    if (sel) sel.onchange = () => { S.pid = sel.value; prefillCvdFromElder(S.pid); };
    container.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => {
      const t = b.dataset.tool;
      if (S.selectedTools.includes(t)) S.selectedTools = S.selectedTools.filter(x => x !== t);
      else S.selectedTools = ALL_TOOLS.filter(x => S.selectedTools.includes(x) || x === t);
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

    // Thai CV Risk handlers (live calc without scrolling!)
    const cvdAge = container.querySelector('#cvd-age');
    if (cvdAge) cvdAge.oninput = e => { S.cvd.age = e.target.value; refreshCvdLiveBox(); };
    const cvdSbp = container.querySelector('#cvd-sbp');
    if (cvdSbp) cvdSbp.oninput = e => { S.cvd.sbp = e.target.value; S.cvd.sbpEdited = true; refreshCvdLiveBox(); };
    const cvdTc = container.querySelector('#cvd-tc');
    if (cvdTc) cvdTc.oninput = e => { S.cvd.tc = e.target.value; refreshCvdLiveBox(); };
    const cvdWc = container.querySelector('#cvd-wc');
    if (cvdWc) cvdWc.oninput = e => { S.cvd.wc = e.target.value; refreshCvdLiveBox(); };
    const cvdHt = container.querySelector('#cvd-ht');
    if (cvdHt) cvdHt.oninput = e => { S.cvd.height = e.target.value; refreshCvdLiveBox(); };

    container.querySelectorAll('[data-cvd-sex]').forEach(b => b.onclick = () => {
      S.cvd.sex = Number(b.dataset.cvdSex);
      container.querySelectorAll('[data-cvd-sex]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.cvdSex) === S.cvd.sex)));
      refreshCvdLiveBox();
    });
    container.querySelectorAll('[data-cvd-dm]').forEach(b => b.onclick = () => {
      S.cvd.dm = Number(b.dataset.cvdDm);
      container.querySelectorAll('[data-cvd-dm]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.cvdDm) === S.cvd.dm)));
      refreshCvdLiveBox();
    });
    container.querySelectorAll('[data-cvd-smoke]').forEach(b => b.onclick = () => {
      S.cvd.smoke = Number(b.dataset.cvdSmoke);
      container.querySelectorAll('[data-cvd-smoke]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.cvdSmoke) === S.cvd.smoke)));
      refreshCvdLiveBox();
    });
    container.querySelectorAll('[data-cvd-mode]').forEach(b => b.onclick = () => {
      S.cvd.mode = b.dataset.cvdMode;
      render(false);
    });
    const tu = container.querySelector('#cvd-toggle-unit');
    if (tu) tu.onclick = () => {
      const cur = parseFloat(S.cvd.wc);
      if (S.cvd.wcUnit === 'cm') {
        S.cvd.wcUnit = 'inch';
        if (cur > 0) S.cvd.wc = String(Math.round((cur / 2.5) * 10) / 10);
      } else {
        S.cvd.wcUnit = 'cm';
        if (cur > 0) S.cvd.wc = String(Math.round(cur * 2.5));
      }
      render(false);
    };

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
      if (S.phase === 'cvd') {
        const cv = calcThaiCvRisk(S.cvd);
        if (!cv.valid) { S.err = cv.reason; return render(false); }
        S.lastCvdCalc = cv;
      }
      if (S.phase === 'review') {
        S.busy = true; S.err = ''; render(false);
        const { results, suggested } = computeResults();
        const res = await call('submitCga', { person_id: S.pid, results, autoCreatePlans: S.autoCreatePlans, suggestedPlans: suggested });
        S.busy = false;
        if (!res.ok) { S.err = res.error || 'บันทึกไม่สำเร็จ'; return render(false); }
        S.savedRes = res;
        S.savedResults = results;
        S.phase = 'done';
        return render(true);
      }
      S.err = ''; S.phase = flow[stepIdx + 1]; render(true);
    };
  }

  if (S.pid) prefillCvdFromElder(S.pid);
  render(true);
};
