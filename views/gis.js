/**
 * แผนที่ GIS ชุมชน (Leaflet + OpenStreetMap) — หมุดแยกสี/รูปทรง ADL + ไอคอน SVG หน่วยบริการ
 */
window.OnjaiViews = window.OnjaiViews || {};
window.OnjaiViews.gis = async function (container, ctx) {
  const { esc, adlBadge, call, icon } = window.OnjaiAPI;
  container.innerHTML = '<p class="sub">กำลังโหลดแผนที่ GIS...</p>';

  function ensureLeaflet() {
    if (typeof L !== 'undefined') return Promise.resolve();
    if (!document.querySelector('link[href*="leaflet"]')) {
      const lk = document.createElement('link');
      lk.rel = 'stylesheet';
      lk.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(lk);
    }
    return new Promise(resolve => {
      const sc = document.createElement('script');
      sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      sc.onload = resolve;
      sc.onerror = resolve;
      document.head.appendChild(sc);
    });
  }

  const [data] = await Promise.all([call('getGisData', {}), ensureLeaflet()]);
  if (!data.ok) { container.innerHTML = `<div class="card-alert">${icon('alert', 18)} ${esc(data.error)}</div>`; return; }

  let filterVillage = 'ทั้งหมด';
  let filterGroup = 'ทั้งหมด';
  let showPlaces = true;
  let showFlood = true;
  let map = null, layerGroup = null, myLocLayer = null, lastElderPts = [];

  function makeAdlIcon(group) {
    let shapeHtml = '<div style="width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid #4B6360;box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>';
    if (group === 'ติดสังคม') shapeHtml = '<div style="width:20px;height:20px;border-radius:50%;background:#2563EB;border:2.5px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.35)"></div>';
    else if (group === 'ติดบ้าน') shapeHtml = '<div style="width:19px;height:19px;border-radius:5px;background:#EA580C;border:2.5px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.35)"></div>';
    else if (group === 'ติดเตียง') shapeHtml = '<div style="width:18px;height:18px;border-radius:3px;background:#9F1239;border:2.5px solid #fff;transform:rotate(45deg);box-shadow:0 2px 5px rgba(0,0,0,.35)"></div>';
    return L.divIcon({ html: shapeHtml, className: '', iconSize: [22, 22], iconAnchor: [11, 11] });
  }

  function makePlaceIcon(type) {
    const icName = type === 'จุดอพยพ' ? 'tent' : (type === 'โรงพยาบาล' || type === 'รพ.สต.') ? 'hospital' : type === 'ร้านยา' ? 'pill' : 'home';
    const bg = type === 'จุดอพยพ' ? '#D97706' : '#0B5D51';
    return L.divIcon({
      html: `<div style="width:30px;height:30px;border-radius:50%;background:${bg};color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.32)">${icon(icName, 16)}</div>`,
      className: '', iconSize: [30, 30], iconAnchor: [15, 15]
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
        <h1 style="display:flex;align-items:center;gap:8px">${icon('map', 24)} แผนที่ GIS ชุมชน</h1>
        <p class="sub">${data.role === 'elder' ? 'แสดงหน่วยบริการสุขภาพและจุดอพยพใกล้บ้าน' : 'หมุดบ้านแยกสีและรูปทรงตามกลุ่ม ADL พร้อมชั้นข้อมูลพื้นที่เสี่ยงน้ำท่วม'}</p>
      </div>

      <div class="card stack-sm" style="padding:12px 14px">
        <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:14px">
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
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
          <button type="button" class="btn btn-pri btn-sm" id="gis-my-loc">${icon('map', 15)} ตำแหน่งฉันตอนนี้ (GPS)</button>
          ${data.role !== 'elder' ? `<button type="button" class="btn btn-sec btn-sm" id="gis-fit-elders">${icon('users', 15)} รวมหมุดผู้สูงอายุ</button>` : ''}
        </div>
        <div id="gis-loc-status" class="small">กำลังจัดตำแหน่งแผนที่ตามพิกัดจริง...</div>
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
            ${p.lat && p.lng ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener" class="small" style="font-weight:600">เปิดนำทาง</a>` : '<span class="small">ยังไม่มีพิกัด</span>'}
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

  function setStatus(txt) {
    const el = container.querySelector('#gis-loc-status');
    if (el) el.textContent = txt;
  }

  function locateMe(panToMe) {
    if (!navigator.geolocation || !map) {
      if (panToMe) setStatus('อุปกรณ์นี้ไม่รองรับการดึงตำแหน่ง GPS');
      return;
    }
    if (panToMe) setStatus('กำลังดึงตำแหน่งปัจจุบันของคุณ (GPS)...');
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude, acc = Math.round(pos.coords.accuracy || 50);
      if (myLocLayer) { map.removeLayer(myLocLayer); myLocLayer = null; }
      myLocLayer = L.layerGroup().addTo(map);
      L.circle([lat, lng], { radius: Math.min(acc, 500), color: '#2563EB', fillColor: '#3B82F6', fillOpacity: 0.14, weight: 1.5 }).addTo(myLocLayer);
      const myIcon = L.divIcon({
        html: '<div style="width:18px;height:18px;border-radius:50%;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 4px rgba(37,99,235,.28)"></div>',
        className: '', iconSize: [18, 18], iconAnchor: [9, 9]
      });
      L.marker([lat, lng], { icon: myIcon }).bindPopup(`<b>ตำแหน่งของคุณตอนนี้</b><br>${lat.toFixed(5)}, ${lng.toFixed(5)} (±${acc} ม.)`).addTo(myLocLayer);
      if (panToMe || !lastElderPts.length) {
        map.setView([lat, lng], 15);
        setStatus(`แสดงตำแหน่งปัจจุบันของคุณ (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      }
    }, () => {
      if (panToMe) setStatus('ไม่สามารถเข้าถึง GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง');
    }, { enableHighAccuracy: true, timeout: 8000 });
  }

  function fitElders() {
    if (!map) return;
    if (lastElderPts.length === 1) {
      map.setView(lastElderPts[0], 15);
      setStatus(`แสดงพิกัดจริงของผู้สูงอายุ 1 ราย (${lastElderPts[0][0].toFixed(5)}, ${lastElderPts[0][1].toFixed(5)})`);
    } else if (lastElderPts.length > 1) {
      map.fitBounds(lastElderPts, { padding: [45, 45], maxZoom: 16 });
      setStatus(`แสดงหมุดจริงของผู้สูงอายุทั้งหมด ${lastElderPts.length} ราย`);
    } else {
      locateMe(true);
    }
  }

  function initMap(elders) {
    if (typeof L === 'undefined') {
      container.querySelector('#gis-map').innerHTML = '<p class="sub" style="padding:20px">ไม่สามารถโหลดแผนที่ Leaflet ได้ กรุณาตรวจสอบอินเทอร์เน็ต</p>';
      return;
    }
    if (map) { map.remove(); map = null; myLocLayer = null; }
    map = L.map('gis-map').setView([data.center.lat, data.center.lng], 13);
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

    lastElderPts = [];
    elders.forEach(p => {
      const lat = Number(p.lat), lng = Number(p.lng);
      if (!p.lat || !p.lng || !isFinite(lat) || !isFinite(lng) || (lat === 0 && lng === 0)) return;
      lastElderPts.push([lat, lng]);
      L.marker([lat, lng], { icon: makeAdlIcon(p.adl_group) })
        .bindPopup(`<b>${esc(p.name)}</b> (${esc(p.person_id)})<br>กลุ่ม: <b>${esc(p.adl_group || 'ยังไม่ประเมิน')}</b>${p.adl_score !== '' ? ' (' + p.adl_score + '/20)' : ''}<br>ที่อยู่: ${esc(p.village || '')} ${esc(p.house || '')}<br>เช็กอินล่าสุด: ${esc(p.last_checkin)}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener"><b>เปิดนำทาง Google Maps</b></a>`)
        .addTo(layerGroup);
    });

    if (lastElderPts.length) {
      fitElders();
      locateMe(false);
    } else if (ctx.me && ctx.me.row && ctx.me.row.lat && ctx.me.row.lng) {
      const hLat = Number(ctx.me.row.lat), hLng = Number(ctx.me.row.lng);
      map.setView([hLat, hLng], 15);
      setStatus(`แสดงพิกัดบ้านของคุณ (${hLat.toFixed(5)}, ${hLng.toFixed(5)})`);
      locateMe(false);
    } else {
      locateMe(true);
    }

    const btnMy = container.querySelector('#gis-my-loc');
    if (btnMy) btnMy.onclick = () => locateMe(true);
    const btnFit = container.querySelector('#gis-fit-elders');
    if (btnFit) btnFit.onclick = fitElders;
  }

  render();
};
