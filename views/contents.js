/**
 * คลังความรู้สุขภาพ + ตัวเล่นคลิป YouTube ใน LINE + ระบบบันทึกการเรียนเชิงรุก (learning_logs)
 * รองรับ Deep-link จากแชท LINE (?page=contents&cid=CT-001 หรือ &vid=...)
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.contents = async function (container, ctx) {
  const { esc, thaiDate, call } = window.OnjaiAPI;

  function extractYtId(url) {
    const m = String(url || '').match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  const rawList = (ctx.config && ctx.config.contents && ctx.config.contents.length)
    ? ctx.config.contents
    : (window.ONJAI_DEFAULT_CONTENTS || []);

  const all = rawList.map((c, idx) => {
    const url = String(c.url || '').replace(/^http:\/\//i, 'https://');
    const vid = c.vid || extractYtId(url);
    return Object.assign({}, c, {
      content_id: c.content_id || ('CT-' + String(idx + 1).padStart(3, '0')),
      topic: c.topic || '',
      url,
      vid
    });
  });

  let logs = [];
  if (ctx.me) {
    const lr = await call('getLearningLogs', {});
    if (lr && lr.ok) logs = lr.logs || [];
  }

  const cats = ['ทั้งหมด', ...Array.from(new Set(all.map(c => c.category).filter(Boolean)))];
  let activeCat = 'ทั้งหมด';
  let activeTopic = 'ทั้งหมด';
  let q = '';
  let currentItem = null;
  let feedbackMsg = '', feedbackTone = 'ok';

  // เปิดคลิปตรงจากแชท LINE (?page=contents&cid=... หรือ &vid=...)
  if (ctx.params && (ctx.params.cid || ctx.params.vid)) {
    const found = all.find(c =>
      (ctx.params.cid && c.content_id === ctx.params.cid) ||
      (ctx.params.vid && c.vid === ctx.params.vid)
    );
    if (found) currentItem = found;
  }

  function statusOf(cid) {
    const mine = logs.filter(l => l.content_id === cid);
    if (!mine.length) return '';
    if (mine.some(l => l.status === 'need_help')) return 'need_help';
    if (mine.some(l => l.status === 'completed')) return 'completed';
    return 'opened';
  }

  function statusBadge(st) {
    if (st === 'completed') return '<span class="badge badge-ok">✓ ดูจบแล้ว</span>';
    if (st === 'need_help') return '<span class="badge badge-warn">? ขอคำอธิบายเพิ่ม</span>';
    if (st === 'opened') return '<span class="badge badge-social">👁 เปิดดูแล้ว</span>';
    return '';
  }

  async function recordStatus(item, status) {
    const res = await call('logLearning', {
      content_id: item.content_id,
      category: item.category,
      topic: item.topic,
      title: item.title,
      status
    });
    if (res && res.ok) {
      logs.push({ content_id: item.content_id, category: item.category, topic: item.topic, title: item.title, status, datetime: new Date().toISOString() });
      if (status === 'completed') {
        feedbackMsg = 'บันทึกว่าดูจบและเข้าใจแล้วค่ะ เก่งมากเลยค่ะ 🎉';
        feedbackTone = 'ok';
      } else if (status === 'need_help') {
        feedbackMsg = 'ส่งแจ้ง อสม./พยาบาลแล้วค่ะ เจ้าหน้าที่จะช่วยอธิบายเพิ่มเติมให้ในรอบเยี่ยมบ้านหรือแชทนี้ค่ะ';
        feedbackTone = 'warn';
      }
    }
  }

  async function openPlayer(item) {
    currentItem = item;
    feedbackMsg = '';
    render();
    window.scrollTo(0, 0);
    await recordStatus(item, 'opened');
    // อัปเดตป้ายสถานะโดยไม่รีโหลด iframe วิดีโอ
    const badgeHost = container.querySelector('#player-status');
    if (badgeHost) badgeHost.innerHTML = statusBadge(statusOf(item.content_id));
  }

  function renderPlayer() {
    const item = currentItem;
    const st = statusOf(item.content_id);
    const embedUrl = item.vid ? `https://www.youtube.com/embed/${item.vid}?rel=0&playsinline=1` : '';

    container.innerHTML = `<div class="stack">
      <button type="button" class="btn btn-sec btn-sm" id="btn-back-list" style="align-self:flex-start">← กลับไปหน้ารวมคลังความรู้</button>

      <div class="card stack-sm" style="padding:14px">
        <div class="row-between" style="flex-wrap:wrap;gap:6px">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-ok">${esc(item.category)}</span>
            ${item.topic ? `<span class="badge badge-none">${esc(item.topic)}</span>` : ''}
          </div>
          <span id="player-status">${statusBadge(st)}</span>
        </div>
        <h1 style="font-size:21px">${esc(item.title)}</h1>
        <p class="small">จัดทำโดย: ${esc(item.reviewed_by || 'หน่วยงานสุขภาพ')}</p>

        ${embedUrl ? `
          <div style="position:relative;width:100%;padding-top:56.25%;border-radius:14px;overflow:hidden;background:#111;margin-top:4px">
            <iframe src="${embedUrl}" title="${esc(item.title)}" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          </div>` : ''}

        ${item.summary ? `<p style="font-size:16px;line-height:1.6;margin-top:6px">${esc(item.summary)}</p>` : ''}

        ${item.url ? `<a href="${esc(item.url)}" target="_blank" rel="noopener" class="btn btn-sec btn-sm btn-full" style="margin-top:4px">เปิดดูเต็มจอในแอป YouTube ↗</a>` : ''}
      </div>

      <div class="card-soft stack-sm">
        <h3 style="font-size:18px">ดูคลิปนี้แล้วเป็นอย่างไรบ้างคะ?</h3>
        <p class="small">กดปุ่มด้านล่างเพื่อให้ระบบบันทึกประวัติการเรียนและให้ อสม./พยาบาลดูแลได้ตรงจุด</p>
        <button type="button" class="btn btn-pri btn-full" id="btn-mark-done">✓ ดูจบแล้ว / เข้าใจแล้ว</button>
        <button type="button" class="btn btn-sec btn-full" id="btn-need-help" style="border-color:#EA580C;color:#9A3412">? ยังสงสัย อยากให้ อสม./พยาบาลอธิบายเพิ่ม</button>
        ${feedbackMsg ? `<div class="${feedbackTone === 'warn' ? 'card-alert' : 'ok-msg'}" style="margin-top:4px">${esc(feedbackMsg)}</div>` : ''}
      </div>
    </div>`;

    container.querySelector('#btn-back-list').onclick = () => { currentItem = null; feedbackMsg = ''; render(); };
    container.querySelector('#btn-mark-done').onclick = async (e) => {
      e.target.disabled = true; e.target.textContent = 'กำลังบันทึก...';
      await recordStatus(item, 'completed');
      renderPlayer();
    };
    container.querySelector('#btn-need-help').onclick = async (e) => {
      e.target.disabled = true; e.target.textContent = 'กำลังส่งแจ้ง อสม./พยาบาล...';
      await recordStatus(item, 'need_help');
      renderPlayer();
    };
  }

  function render() {
    if (currentItem) return renderPlayer();

    const completedIds = new Set(logs.filter(l => l.status === 'completed').map(l => l.content_id));
    const openedIds = new Set(logs.map(l => l.content_id));

    const catFiltered = activeCat === 'ทั้งหมด' ? all : all.filter(c => c.category === activeCat);
    const topics = ['ทั้งหมด', ...Array.from(new Set(catFiltered.map(c => c.topic).filter(Boolean)))];
    if (!topics.includes(activeTopic)) activeTopic = 'ทั้งหมด';

    const filtered = catFiltered.filter(c => {
      if (activeTopic !== 'ทั้งหมด' && c.topic !== activeTopic) return false;
      if (q && !(String(c.title) + ' ' + String(c.topic) + ' ' + String(c.summary) + ' ' + String(c.category) + ' ' + String(c.reviewed_by)).toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });

    const pct = all.length ? Math.round((openedIds.size / all.length) * 100) : 0;

    container.innerHTML = `<div class="stack">
      <div>
        <h1>คลังความรู้สุขภาพ</h1>
        <p class="sub">คลิปวิดีโอคัดสรร ${all.length} เรื่องจากโรงพยาบาลและกรมอนามัย กดดูใน LINE ได้เลย</p>
      </div>

      <div class="card-soft stack-sm">
        <div class="row-between">
          <b>เปิดดูแล้ว ${openedIds.size} เรื่อง · ดูจบ ${completedIds.size} เรื่อง</b>
          <span class="badge badge-ok">${pct}%</span>
        </div>
        <div class="bar"><div style="width:${pct}%"></div></div>
      </div>

      <div class="field"><input type="text" id="ct-search" value="${esc(q)}" placeholder="ค้นหา เช่น หกล้ม, ลุกจากเตียง, แผลกดทับ, ยา, เก้าอี้..."></div>

      <div class="pills">${cats.map(c => `<button type="button" class="pill" aria-pressed="${activeCat === c}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>

      ${topics.length > 2 ? `<div class="field">
        <label for="ct-topic">เลือกหัวข้อย่อย</label>
        <select id="ct-topic" style="min-height:46px;font-size:16px">
          ${topics.map(t => `<option value="${esc(t)}" ${t === activeTopic ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
      </div>` : ''}

      <p class="small">แสดง ${filtered.length} คลิป</p>

      <div class="stack-sm">
        ${filtered.length ? filtered.map(c => {
          const st = statusOf(c.content_id);
          const thumb = c.vid ? `https://img.youtube.com/vi/${c.vid}/mqdefault.jpg` : '';
          return `<div class="card stack-sm" style="padding:14px">
            <div style="display:flex;gap:12px;align-items:flex-start">
              ${thumb ? `<img src="${thumb}" alt="" loading="lazy" style="width:112px;height:68px;border-radius:10px;object-fit:cover;flex-shrink:0;background:#EFEAE0">` : ''}
              <div class="stack-sm" style="gap:4px;flex:1;min-width:0">
                <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
                  <span class="badge badge-ok" style="font-size:13px;padding:2px 9px">${esc(c.category)}</span>
                  ${statusBadge(st)}
                </div>
                <b style="font-size:17px;line-height:1.35">${esc(c.title)}</b>
                <span class="small">${esc(c.reviewed_by || '')}${c.topic ? ' · ' + esc(c.topic) : ''}</span>
              </div>
            </div>
            <button type="button" class="btn btn-pri btn-sm btn-full" data-open="${esc(c.content_id)}">▶ เปิดดูคลิปนี้ใน LINE</button>
          </div>`;
        }).join('') : '<div class="card"><p class="sub">ไม่พบคลิปที่ค้นหา</p></div>'}
      </div>
    </div>`;

    container.querySelector('#ct-search').oninput = e => { q = e.target.value; render(); };
    container.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { activeCat = b.dataset.cat; activeTopic = 'ทั้งหมด'; render(); });
    const tSel = container.querySelector('#ct-topic');
    if (tSel) tSel.onchange = () => { activeTopic = tSel.value; render(); };
    container.querySelectorAll('[data-open]').forEach(b => {
      b.onclick = () => {
        const item = all.find(x => x.content_id === b.dataset.open);
        if (item) openPlayer(item);
      };
    });
  }

  if (currentItem) await openPlayer(currentItem);
  else render();
};
