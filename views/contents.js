/**
 * คลังความรู้สุขภาพ (Contents) — ค้นหา กรองตามหมวด แสดงชื่อผู้ตรวจสอบและวันที่ทบทวน
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.contents = function (container, ctx) {
  const { esc, thaiDate } = window.OnjaiAPI;
  const all = (ctx.config && ctx.config.contents) || [];
  const cats = ['ทั้งหมด', ...Array.from(new Set(all.map(c => c.category).filter(Boolean)))];
  let activeCat = 'ทั้งหมด', q = '';

  function render() {
    const filtered = all.filter(c => {
      if (activeCat !== 'ทั้งหมด' && c.category !== activeCat) return false;
      if (q && !(String(c.title) + ' ' + String(c.summary) + ' ' + String(c.category)).toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });

    container.innerHTML = `<div class="stack">
      <div><h1>คลังความรู้สุขภาพ</h1><p class="sub">บทความ วิดีโอ และอินโฟกราฟิกที่ผ่านการตรวจสอบโดยทีมสุขภาพ</p></div>
      <div class="field"><input type="text" id="ct-search" value="${esc(q)}" placeholder="ค้นหา เช่น หกล้ม, แผลกดทับ, ยา, อาหาร..."></div>
      <div class="pills">${cats.map(c => `<button type="button" class="pill" aria-pressed="${activeCat === c}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="stack-sm">
        ${filtered.length ? filtered.map(c => `<div class="card stack-sm">
          <div class="row-between">
            <span class="badge badge-ok">${esc(c.category)}</span>
            <span class="small">${esc(c.type || 'บทความ')}</span>
          </div>
          <h3>${esc(c.title)}</h3>
          ${c.summary ? `<p class="sub" style="font-size:16px">${esc(c.summary)}</p>` : ''}
          <p class="small">ตรวจเนื้อหาโดย: ${esc(c.reviewed_by || 'ทีมพยาบาล')} ${c.reviewed_at ? '· ทบทวน ' + thaiDate(c.reviewed_at) : ''}</p>
          ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener" class="btn btn-pri btn-sm">เปิดดูเนื้อหา</a>` : ''}
        </div>`).join('') : '<div class="card"><p class="sub">ไม่พบเนื้อหาที่ค้นหา</p></div>'}
      </div>
    </div>`;

    container.querySelector('#ct-search').oninput = e => { q = e.target.value; render(); };
    container.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { activeCat = b.dataset.cat; render(); });
  }

  render();
};
