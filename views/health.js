/**
 * หน้าสมุดสุขภาพ (Health Book) — บันทึกความดัน น้ำตาล น้ำหนัก + กราฟแนวโน้ม + แจ้งเตือนค่าเกินเกณฑ์
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.health = async function (container, ctx) {
  const { esc, call } = window.OnjaiAPI;
  let targetId = ctx.params.pid || (ctx.elders[0] && ctx.elders[0].person_id) || ctx.me.code;
  let tab = 'bp'; // bp | sugar | weight
  let logs = [];
  let msg = '', isAlert = false;

  async function load() {
    const res = await call('getHealthLogs', { person_id: targetId });
    if (res.ok) logs = res.logs || [];
    render();
  }

  function svgChart(items, unit, warnVal) {
    if (items.length < 2) return '<p class="small">บันทึกอย่างน้อย 2 ครั้งเพื่อแสดงกราฟแนวโน้ม</p>';
    const vals = items.map(x => Number(x.value)).filter(n => !isNaN(n));
    const min = Math.min(...vals, warnVal ? warnVal * 0.7 : vals[0]) - 10;
    const max = Math.max(...vals, warnVal ? warnVal * 1.05 : vals[0]) + 10;
    const W = 440, H = 150, pad = 24;
    const pts = items.map((x, i) => {
      const px = pad + (i / (items.length - 1)) * (W - pad * 2);
      const py = H - pad - ((Number(x.value) - min) / (max - min || 1)) * (H - pad * 2);
      return { px, py, val: x.value, v2: x.value2, dt: String(x.datetime).slice(5, 10) };
    });
    const linePath = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p.px.toFixed(1) + ',' + p.py.toFixed(1)).join(' ');
    let warnLine = '';
    if (warnVal) {
      const wy = H - pad - ((warnVal - min) / (max - min || 1)) * (H - pad * 2);
      warnLine = `<line x1="${pad}" y1="${wy}" x2="${W - pad}" y2="${wy}" stroke="#EA580C" stroke-dasharray="5,4" stroke-width="1.5"/><text x="${W - pad}" y="${wy - 4}" text-anchor="end" font-size="11" fill="#9A3412">เกณฑ์ ${warnVal} ${unit}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${warnLine}
      <path d="${linePath}" fill="none" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map(p => `<circle cx="${p.px}" cy="${p.py}" r="5" fill="#0F766E"/><text x="${p.px}" y="${p.py - 9}" text-anchor="middle" font-size="12" font-weight="600" fill="#1F2933">${p.val}${p.v2 ? '/' + p.v2 : ''}</text><text x="${p.px}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#52606D">${p.dt}</text>`).join('')}
    </svg>`;
  }

  function render() {
    const elderSelector = ctx.me.role !== 'elder' && ctx.elders.length > 1
      ? `<div class="field"><label for="hl-elder">เลือกผู้สูงอายุ</label><select id="hl-elder">${ctx.elders.map(e => `<option value="${esc(e.person_id)}" ${e.person_id === targetId ? 'selected' : ''}>${esc(e.name)} (${esc(e.person_id)})</option>`).join('')}</select></div>` : '';

    const filtered = logs.filter(l => l.type === tab).slice(-7);
    const meta = {
      bp: { title: 'ความดันโลหิต', unit: 'mmHg', warn: 140 },
      sugar: { title: 'น้ำตาลในเลือด', unit: 'mg/dL', warn: 140 },
      weight: { title: 'น้ำหนักตัว', unit: 'กก.', warn: null }
    }[tab];

    container.innerHTML = `<div class="stack">
      <div><h1>สมุดสุขภาพ</h1><p class="sub">บันทึกค่าสุขภาพประจำวัน ระบบจะแจ้งเตือนผู้ดูแลเมื่อค่าผิดปกติ</p></div>
      ${elderSelector}
      <div class="tabs three">
        <button type="button" class="tab-btn ${tab === 'bp' ? 'active' : ''}" data-tab="bp">ความดัน</button>
        <button type="button" class="tab-btn ${tab === 'sugar' ? 'active' : ''}" data-tab="sugar">น้ำตาล</button>
        <button type="button" class="tab-btn ${tab === 'weight' ? 'active' : ''}" data-tab="weight">น้ำหนัก</button>
      </div>

      <div class="card stack">
        <h2>บันทึก${meta.title}</h2>
        ${tab === 'bp' ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="field"><label for="hl-v1">ตัวบน (SYS)</label><input id="hl-v1" type="number" inputmode="numeric" placeholder="125"></div>
            <div class="field"><label for="hl-v2">ตัวล่าง (DIA)</label><input id="hl-v2" type="number" inputmode="numeric" placeholder="80"></div>
          </div>` : `
          <div class="field"><label for="hl-v1">${meta.title} (${meta.unit})</label><input id="hl-v1" type="number" step="0.1" inputmode="decimal" placeholder="${tab === 'sugar' ? '115' : '56.5'}"></div>`}
        <button type="button" class="btn btn-pri btn-full" id="hl-save">บันทึกค่า</button>
        ${msg ? `<div class="${isAlert ? 'card-alert' : 'ok-msg'}">${esc(msg)}</div>` : ''}
      </div>

      <div class="card stack-sm">
        <h3>กราฟแนวโน้มล่าสุด (${meta.title})</h3>
        ${svgChart(filtered, meta.unit, meta.warn)}
      </div>

      <div class="card stack-sm">
        <h3>ประวัติการบันทึก</h3>
        ${filtered.length ? filtered.slice().reverse().map(l => `
          <div class="kv-row">
            <span>${esc(String(l.datetime).slice(0, 16))}</span>
            <span>${esc(l.value)}${l.value2 ? '/' + esc(l.value2) : ''} ${meta.unit}
              <span class="badge ${l.status === 'ปกติ' || !l.status ? 'badge-ok' : l.status.includes('วิกฤต') ? 'badge-high' : 'badge-warn'}">${esc(l.status || 'ปกติ')}</span>
            </span>
          </div>`).join('') : '<p class="small">ยังไม่มีข้อมูลในหมวดนี้</p>'}
      </div>
    </div>`;

    const sel = container.querySelector('#hl-elder');
    if (sel) sel.onchange = () => { targetId = sel.value; msg = ''; load(); };
    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; msg = ''; render(); });
    container.querySelector('#hl-save').onclick = async () => {
      const v1 = container.querySelector('#hl-v1').value;
      const v2El = container.querySelector('#hl-v2');
      const v2 = v2El ? v2El.value : '';
      if (!v1) { msg = 'กรุณากรอกค่าตัวเลขก่อนบันทึก'; isAlert = true; return render(); }
      const r = await call('addHealthLog', { person_id: targetId, type: tab, value: v1, value2: v2 });
      if (!r.ok) { msg = r.error; isAlert = true; return render(); }
      isAlert = !!r.alertMsg;
      msg = r.alertMsg ? `บันทึกแล้ว · ผล: ${r.alertMsg} (ระบบแจ้งผู้ดูแลแล้ว)` : `บันทึกแล้ว · ผลอยู่ในเกณฑ์${r.status}`;
      await load();
    };
  }

  await load();
};
