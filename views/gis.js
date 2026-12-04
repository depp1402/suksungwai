/**
 * แผนที่ GIS ชุมชน (Leaflet + OpenStreetMap)
 * หมุดผู้สูงอายุแยกทั้งสีและรูปทรงตามกลุ่ม ADL (ติดสังคม=วงกลมน้ำเงิน, ติดบ้าน=สี่เหลี่ยมส้ม, ติดเตียง=ข้าวหลามตัดแดงเข้ม)
 * แสดงหน่วยบริการ พื้นที่เสี่ยงน้ำท่วม และจำกัดสิทธิ์เห็นพิกัดบ้านเฉพาะผู้ดูแล/เจ้าหน้าที่
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.gis = async function (container, ctx) {
  const { esc, adlBadge, call } = window.OnjaiAPI;
  container.innerHTML = '<p class="sub">กำลังโหลดแผนที่ GIS...</p>';
  const data = await call('getGisData', {});
  if (!data.ok) { container.innerHTML = `<div class="card-alert">${esc(data.error)}</div>`; return; }

  let filterVillage = 'ทั้งหมด';
  let filterGroup = 'ทั้งหมด';
  let showPlaces = true;
  let showFlood = true;
  let map = null, layerGroup = null;

  function makeAdlIcon(group) {
    let shapeHtml = '<div style="width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid #52606D;box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>';
    if (group === 'ติดสังคม') shapeHtml = '<div style="width:20px;height:20px;border-radius:50%;background:#2563EB;border:2.5px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.35)"></div>';
    else if (group === 'ติดบ้าน') shapeHtml = '<div style="width:19px;height:19px;border-radius:5px;background:#EA580C;border:2.5px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.35)"></div>';
    else if (group === 'ติดเตียง') shapeHtml = '<div style="width:18px;height:18px;border-radius:3px;background:#9F1239;border:2.5px solid #fff;transform:rotate(45deg);box-shadow:0 2px 5px rgba(0,0,0,.35)"></div>';
    return L.divIcon({ html: shapeHtml, className: '', iconSize: [22, 22], iconAnchor: [11, 11] });
  }

  function makePlaceIcon(type) {
    const label = type === 'จุดอพยพ' ? '⛺' : type === 'โรงพยาบาล' || type === 'รพ.สต.' ? '🏥' : type === 'ร้านยา' ? '💊' : '🏠';
    return L.divIcon({
      html: `<div style="width:28px;height:28px;border-radius:50%;background:#0F766E;color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.3)">${label}</div>`,
      className: '', iconSize: [28, 28], iconAnchor: [14, 14]
    });
  }

  function render() {
    const elders = (data.elders || []).filter(p => {
      if (filterVillage !== 'ทั้งหมด' && p.village !== filterVillage) return false;
      if (filterGroup !== 'ทั้งหมด' && (p.adl_group || 'ยังไม่ประเมิน') !== filterGroup) return false;
      return true;
    });

    container.innerHTML = `<div class="stack">
      <div>
        <h1>แผนที่ GIS ชุมชน</h1>
        <p class="sub">${data.role === 'elder' ? 'แสดงหน่วยบริการสุขภาพและจุดอพยพใกล้บ้าน' : 'หมุดบ้านแยกสีและรูปทรงตามกลุ่ม ADL พร้อมชั้นข้อมูลพื้นที่เสี่ยงน้ำท่วม'}</p>
      </div>

      <div class="card stack-sm" style="padding:12px 14px">
        <div style="display:flex;flex-wrap:wrap;gap:10px;font-size:14px">
          <span class="badge badge-social"><span class="shape-dot"></span>ติดสังคม</span>
          <span class="badge badge-home"><span class="shape-sq"></span>ติดบ้าน</span>
          <span class="badge badge-bed"><span class="shape-dia"></span>ติดเตียง</span>
          <span class="badge badge-none"><span class="shape-ring"></span>ยังไม่ประเมิน</span>
        </div>
        ${data.role !== 'elder' ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
          <select id="gis-v" style="min-height:44px;font-size:15px">
            <option value="ทั้งหมด">ทุกหมู่บ้าน</option>
            ${(data.villages || []).map(v => `<option value="${esc(v)}" ${v === filterVillage ? 'selected' : ''}>${esc(v)}</option>`).join('')}
          </select>
          <select id="gis-g" style="min-height:44px;font-size:15px">
            ${['ทั้งหมด', 'ติดเตียง', 'ติดบ้าน', 'ติดสังคม', 'ยังไม่ประเมิน'].map(g => `<option value="${g}" ${g === filterGroup ? 'selected' : ''}>กลุ่ม: ${g}</option>`).join('')}
          </select>
        </div>` : ''}
        <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:15px">
          <label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="gis-pl" ${showPlaces ? 'checked' : ''} style="width:20px;height:20px"> หน่วยบริการ/จุดอพยพ</label>
          <label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="gis-fl" ${showFlood ? 'checked' : ''} style="width:20px;height:20px"> พื้นที่เสี่ยงน้ำท่วม</label>
        </div>
      </div>

      <div id="gis-map" class="map-box"></div>

      ${data.role !== 'elder' ? `<div class="card stack-sm">
        <h3>รายชื่อที่แสดงบนแผนที่ (${elders.length} คน)</h3>
        ${elders.map(p => `<div class="kv-row" style="align-items:center">
          <div>
            <b>${esc(p.name)}</b> <span class="small">(${esc(p.person_id)})</span><br>
            <span class="small">${esc(p.village || '-')} ${esc(p.house || '')} · ${esc(p.last_checkin)}</span>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
            ${adlBadge(p.adl_group, p.adl_score)}
            ${p.lat && p.lng ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener" class="small" style="font-weight:600">นำทาง →</a>` : '<span class="small">ยังไม่มีพิกัด</span>'}
          </div>
        </div>`).join('')}
      </div>` : ''}
    </div>`;

    initMap(elders);
    const vSel = container.querySelector('#gis-v');
    if (vSel) vSel.onchange = () => { filterVillage = vSel.value; render(); };
    const gSel = container.querySelector('#gis-g');
    if (gSel) gSel.onchange = () => { filterGroup = gSel.value; render(); };
    container.querySelector('#gis-pl').onchange = e => { showPlaces = e.target.checked; render(); };
    container.querySelector('#gis-fl').onchange = e => { showFlood = e.target.checked; render(); };
  }

  function initMap(elders) {
    if (typeof L === 'undefined') {
      container.querySelector('#gis-map').innerHTML = '<p class="sub" style="padding:20px">ไม่สามารถโหลดแผนที่ Leaflet ได้ กรุณาตรวจสอบอินเทอร์เน็ต</p>';
      return;
    }
    map = L.map('gis-map').setView([data.center.lat, data.center.lng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
    layerGroup = L.layerGroup().addTo(map);

    if (showFlood && Array.isArray(data.floodZone) && data.floodZone.length >= 3) {
      L.polygon(data.floodZone, { color: '#0284C7', fillColor: '#38BDF8', fillOpacity: 0.25, weight: 2, dashArray: '6,4' })
        .bindPopup('<b>พื้นที่เสี่ยงน้ำท่วม</b><br>ตรวจสอบผู้ป่วยติดเตียงในเขตนี้เมื่อมีประกาศเตือนภัย')
        .addTo(layerGroup);
    }
    if (showPlaces) {
      (data.places || []).forEach(pl => {
        if (!pl.lat || !pl.lng) return;
        L.marker([Number(pl.lat), Number(pl.lng)], { icon: makePlaceIcon(pl.type) })
          .bindPopup(`<b>${esc(pl.name)}</b><br>ประเภท: ${esc(pl.type)}<br>${pl.phone ? 'โทร: <a href="tel:' + esc(pl.phone) + '">' + esc(pl.phone) + '</a><br>' : ''}${esc(pl.note || '')}`)
          .addTo(layerGroup);
      });
    }
    elders.forEach(p => {
      if (!p.lat || !p.lng) return;
      L.marker([Number(p.lat), Number(p.lng)], { icon: makeAdlIcon(p.adl_group) })
        .bindPopup(`<b>${esc(p.name)}</b> (${esc(p.person_id)})<br>กลุ่ม: <b>${esc(p.adl_group || 'ยังไม่ประเมิน')}</b>${p.adl_score !== '' ? ' (' + p.adl_score + '/20)' : ''}<br>ที่อยู่: ${esc(p.village || '')} ${esc(p.house || '')}<br>เช็กอินล่าสุด: ${esc(p.last_checkin)}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener"><b>เปิดนำทาง Google Maps →</b></a>`)
        .addTo(layerGroup);
    });
  }

  render();
};
