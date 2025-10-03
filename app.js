// Puntos & Líneas (UI mejorada) + editar punto + PAN con Ctrl + cerrar polígono + DESELECCIONAR (Esc o Alt+clic vacío)
(function(){
  // ====== Estado ======
  const state = {
    points: [],             // [{x,y,id,active}]
    selectedId: null,
    close: false,
    view: { scale: 1, ox: 0, oy: 0 }, // screen = world*scale + offset
    opts: { r: 6, stroke: 3 }
  };
  const LS_KEY = 'pl_ui_mejorada_v1';

  // ====== DOM ======
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');

  const chkClose = document.getElementById('chkClose');
  const btnClear = document.getElementById('btnClear');
  const zoomIn = document.getElementById('zoomIn');
  const zoomOut = document.getElementById('zoomOut');
  const zoomReset = document.getElementById('zoomReset');

  const xVal = document.getElementById('xVal');
  const yVal = document.getElementById('yVal');
  const btnAdd = document.getElementById('btnAdd');
  const pointsList = document.getElementById('pointsList');
  const countBadge = document.getElementById('countBadge');

  // ====== Utils ======
  const uid = () => Math.random().toString(36).slice(2,9);
  const round = n => Math.round(n);

  function resize(){
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    draw();
  }
  window.addEventListener('resize', resize);

  function w2s(p){ return { x: p.x*state.view.scale + state.view.ox, y: p.y*state.view.scale + state.view.oy }; }
  function s2w(p){ return { x: (p.x - state.view.ox)/state.view.scale, y: (p.y - state.view.oy)/state.view.scale }; }

  function zoomAt(factor, sx, sy){
    const before = s2w({x:sx, y:sy});
    state.view.scale = Math.max(0.1, Math.min(40, state.view.scale*factor));
    const after = w2s(before);
    state.view.ox += (sx - after.x);
    state.view.oy += (sy - after.y);
    draw();
  }
  function getMouse(evt){
    const r = canvas.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }

  function hitTestScreen(sx, sy){
    const R = Math.max(12, state.opts.r + 6);
    let best = Infinity, hit = null;
    for(const p of state.points){
      const sp = w2s(p);
      const d2 = (sp.x - sx)**2 + (sp.y - sy)**2;
      if(d2 < R*R && d2 < best){ best = d2; hit = p; }
    }
    return hit;
  }

  // ====== Persistencia ======
  function save(){
    localStorage.setItem(LS_KEY, JSON.stringify({
      points: state.points, close: state.close, view: state.view
    }));
  }
  function load(){
    try{
      const obj = JSON.parse(localStorage.getItem(LS_KEY)||'null');
      if(obj){
        if(Array.isArray(obj.points)){
          state.points = obj.points.map(p=> ({x:+p.x, y:+p.y, id: p.id||uid(), active: p.active!==false}));
        }
        if(obj.view){ state.view = {...state.view, ...obj.view}; }
        state.close = !!obj.close;
        if (chkClose) chkClose.checked = state.close;
      }
    }catch{}
  }

  // ====== Selección ======
  function clearSelection(){
    state.selectedId = null;
    fillFormForSelected();
    draw();
  }

  // ====== Dibujo ======
  function drawGrid(){
    const {width, height} = canvas;
    const {scale, ox, oy} = state.view;
    const stepMinor = 50, stepMajor = 100;

    const minW = s2w({x:0,y:0});
    const maxW = s2w({x:width,y:height});

    // verticales
    const startX = Math.floor(minW.x/stepMinor)*stepMinor;
    for(let x = startX; x <= maxW.x; x += stepMinor){
      const sx = x*scale + ox;
      ctx.beginPath();
      ctx.strokeStyle = (x % stepMajor === 0) ? '#ffffff1f' : '#ffffff10';
      ctx.lineWidth = 1;
      ctx.moveTo(sx, 0); ctx.lineTo(sx, height); ctx.stroke();
      if(x % stepMajor === 0){
        ctx.fillStyle = '#c9ceff';
        ctx.font = '12px Inter, system-ui, sans-serif';
        ctx.fillText(`${x}`, sx+4, 14);
      }
    }
    // horizontales
    const startY = Math.floor(minW.y/stepMinor)*stepMinor;
    for(let y = startY; y <= maxW.y; y += stepMinor){
      const sy = y*scale + oy;
      ctx.beginPath();
      ctx.strokeStyle = (y % stepMajor === 0) ? '#ffffff1f' : '#ffffff10';
      ctx.lineWidth = 1;
      ctx.moveTo(0, sy); ctx.lineTo(width, sy); ctx.stroke();
      if(y % stepMajor === 0){
        ctx.fillStyle = '#c9ceff';
        ctx.font = '12px Inter, system-ui, sans-serif';
        ctx.fillText(`${y}`, 6, sy-4);
      }
    }
  }

  function draw(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    drawGrid();

    // líneas: solo puntos activos
    const activePts = state.points.filter(p=> p.active!==false);
    if(activePts.length > 1){
      ctx.save();
      const grad = ctx.createLinearGradient(0,0,canvas.width,canvas.height);
      grad.addColorStop(0,'#9aa0ff');
      grad.addColorStop(1,'#6cf');
      ctx.strokeStyle = grad;
      ctx.lineWidth = state.opts.stroke;
      ctx.lineJoin='round'; ctx.lineCap='round';
      ctx.beginPath();
      const p0 = w2s(activePts[0]); ctx.moveTo(p0.x, p0.y);
      for(let i=1;i<activePts.length;i++){
        const pi = w2s(activePts[i]); ctx.lineTo(pi.x, pi.y);
      }
      if(state.close && activePts.length>2){
        const back = w2s(activePts[0]); ctx.lineTo(back.x, back.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // puntos
    for(const p of state.points){
      const sp = w2s(p);
      const sel = p.id === state.selectedId;
      const inactive = p.active===false;

      ctx.beginPath();
      ctx.arc(sp.x, sp.y, state.opts.r + (sel?2:0), 0, Math.PI*2);
      ctx.fillStyle = inactive ? 'rgba(215,225,255,0.28)' : (sel ? '#cfe2ff' : '#d7e1ff');
      ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = inactive ? 'rgba(107,121,255,0.35)' : (sel ? '#9aa0ff' : '#6b79ff');
      ctx.stroke();

      ctx.fillStyle = inactive ? 'rgba(201,206,255,0.45)' : '#c9ceff';
      ctx.font = '12px Inter, system-ui, sans-serif';
      ctx.fillText(`(${round(p.x)}, ${round(p.y)})`, sp.x + 8, sp.y - 8);
    }

    renderList();
    if (countBadge) countBadge.textContent = String(state.points.length);
  }

  // ====== Lista ======
  function renderList(){
    pointsList.innerHTML = '';
    state.points.forEach((p, idx)=>{
      const li = document.createElement('li');
      li.className = 'point-item' + (p.id===state.selectedId ? ' selected':'');
      const idxEl = el('span','idx', idx+1);
      const coords = el('span','coords', `x:${round(p.x)}, y:${round(p.y)}`);

      const toggle = el('button','toggle'+(p.active===false?' inactive':''), (p.active===false?'Inactivo':'Activo'));
      toggle.title = 'Activar/Desactivar';
      toggle.onclick = (e)=>{
        e.stopPropagation();
        p.active = !(p.active===false);
        save(); draw();
      };

      const del = el('button','del','✕');
      del.title = 'Borrar definitivamente';
      del.onclick = (e)=>{
        e.stopPropagation();
        const i = state.points.findIndex(q=> q.id===p.id);
        if(i>=0){
          state.points.splice(i,1);
          if(state.selectedId===p.id) state.selectedId=null;
          save(); draw();
          fillFormForSelected();
        }
      };

      li.append(idxEl, coords, toggle, del);
      li.onclick = ()=>{
        state.selectedId = p.id;
        draw();
        fillFormForSelected(); // carga X/Y en el formulario para editar
      };
      pointsList.appendChild(li);
    });
  }
  function el(tag, cls, text){ const n = document.createElement(tag); if(cls) n.className=cls; if(text!=null) n.textContent=text; return n; }

  // ====== Formulario: agregar / actualizar ======
  function addPoint(x,y,active=true, selectNew=false){
    if(!Number.isFinite(x) || !Number.isFinite(y)) return;
    const p = { x:+round(x), y:+round(y), id: uid(), active };
    state.points.push(p);
    if(selectNew){ state.selectedId = p.id; }
    save(); draw();
    if(selectNew) fillFormForSelected(); // si se agregó desde canvas, entra a edición
  }

  function fillFormForSelected(){
    const p = state.points.find(q=> q.id === state.selectedId);
    if(p){
      xVal.value = p.x;
      yVal.value = p.y;
      btnAdd.textContent = 'Actualizar';
      btnAdd.dataset.mode = 'edit';
    }else{
      xVal.value = '';
      yVal.value = '';
      btnAdd.textContent = 'Agregar';
      delete btnAdd.dataset.mode;
    }
  }

  btnAdd.onclick = ()=>{
    const mode = btnAdd.dataset.mode;
    const nx = parseFloat(xVal.value);
    const ny = parseFloat(yVal.value);

    if(mode === 'edit' && state.selectedId){
      if(Number.isFinite(nx) && Number.isFinite(ny)){
        const p = state.points.find(q=> q.id === state.selectedId);
        if(p){
          p.x = round(nx); p.y = round(ny);
          save(); draw();
          // salir de modo edición para poder seguir agregando
          state.selectedId = null;
          fillFormForSelected();
          xVal.focus();
        }
      }
    }else{
      // agregar nuevo SIN seleccionar (para seguir agregando)
      if(Number.isFinite(nx) && Number.isFinite(ny)){
        addPoint(nx, ny, true, false);
        xVal.value = ''; yVal.value = '';
        xVal.focus();
        fillFormForSelected(); // asegura modo "Agregar"
      }
    }
  };

  yVal.addEventListener('keydown', (e)=>{
    if(e.key === 'Enter'){ btnAdd.click(); }
  });

  // ====== Interacción Canvas ======
  let draggingPointId = null;
  let isPanning = false;
  let panStart = { sx:0, sy:0, ox:0, oy:0 };

  canvas.addEventListener('mousedown', (e)=>{
    const m = getMouse(e);

    // PAN con Ctrl + arrastrar
    if(e.ctrlKey){
      isPanning = true;
      panStart = { sx:m.x, sy:m.y, ox: state.view.ox, oy: state.view.oy };
      canvas.style.cursor = 'grabbing';
      return;
    }

    const hit = hitTestScreen(m.x, m.y);
    if(hit){
      draggingPointId = hit.id;
      state.selectedId = hit.id;
      draw();
      fillFormForSelected(); // al seleccionar desde canvas, carga X/Y
    }else{
      // Alt + clic vacío = deseleccionar (no agrega)
      if(e.altKey){
        clearSelection();
        return;
      }
      // clic vacío normal = agregar
      const w = s2w(m);
      addPoint(round(w.x), round(w.y), true, true); // selecciona el nuevo para poder arrastrarlo
    }
  });

  canvas.addEventListener('mousemove', (e)=>{
    const m = getMouse(e);

    if(isPanning){
      state.view.ox = panStart.ox + (m.x - panStart.sx);
      state.view.oy = panStart.oy + (m.y - panStart.sy);
      draw();
      return;
    }

    if(!draggingPointId) return;
    const w = s2w(m);
    const p = state.points.find(q=> q.id === draggingPointId);
    if(p){
      p.x = round(w.x); p.y = round(w.y);
      save(); draw();
      if(state.selectedId === p.id){
        xVal.value = p.x; yVal.value = p.y;
      }
    }
  });

  window.addEventListener('mouseup', ()=>{
    draggingPointId = null;
    if(isPanning){
      isPanning = false;
      canvas.style.cursor = 'default';
    }
  });

  window.addEventListener('keydown', (e)=>{
    if((e.key === 'Delete' || e.key === 'Backspace') && state.selectedId){
      const i = state.points.findIndex(p=> p.id === state.selectedId);
      if(i>=0){
        state.points.splice(i,1);
        state.selectedId = null;
        save(); draw();
        fillFormForSelected();
      }
    }
    // ESC = deseleccionar
    if(e.key === 'Escape'){
      clearSelection();
    }
  });

  // Zoom rueda
  canvas.addEventListener('wheel', (e)=>{
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1/1.12;
    const m = getMouse(e);
    zoomAt(factor, m.x, m.y);
  }, { passive:false });

  // Botones topbar
  zoomIn.onclick = ()=> zoomAt(1.2, canvas.width/2, canvas.height/2);
  zoomOut.onclick = ()=> zoomAt(1/1.2, canvas.width/2, canvas.height/2);
  zoomReset.onclick = ()=>{ state.view.scale = 1; state.view.ox = 0; state.view.oy = 0; draw(); };
  chkClose.onchange = ()=>{ state.close = chkClose.checked; save(); draw(); };
  btnClear.onclick = ()=>{
    state.points = [];
    state.selectedId=null;
    save(); draw();
    fillFormForSelected();
  };

  // ====== Init ======
  load();
  resize();
  draw();
  fillFormForSelected();
})();
