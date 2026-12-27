function mixEditor(form,initial,base,colors){
  const m={...defaultMix(),...initial};

  const options=PRESETS.map(p=>`<option value="${p.id}">${p.id} · ${clean(p.name)}</option>`).join('');
  const select=(key,label,first)=>`<label class="mixRow"><span>${label}</span>
    <select data-part="${key}">${first}${options}</select></label>`;
  const original='<option value="original">Original</option>';
  const follow=label=>`<option value="follow">${label}</option>`;
  const names=['Opacitet','Kort','Knapper','Accent','Detaljer'];
  const range=k=>`<label class="mixRange"><span>${names[opacityKeys.indexOf(k)]}</span>
    <input data-part="${k}" type="range" min="0" max="100" step="1"><output></output></label>`;
  const tint=form.querySelector('#tint');
  const panel=form.querySelector('#mixer');
  const start=presetFor(base);
  panel.innerHTML=`<div class="mixPreview" aria-hidden="true"><div><b>Stue</b><span>21,5 °C</span>
      <i></i><strong>68 %</strong></div></div>
    <div class="mixSection">Kort</div>
    <p>Vælg en stil pr. app. Original fritager kortet for fælles farver og opacitet.</p>
    ${[...PULSE].map(([key,title])=>select(key,title,follow(start?'Basis · '+start.name:'Basis · HA')+original)).join('')}
    <label class="mixRow"><span>TrashPulse · design</span>
      <select data-part="trashDesign">${follow('Fra kortet')}</select></label>
    <div class="mixSection">HomePulse</div>
    ${select('icons','Ikoner',follow('Følg HomePulse')+original)}
    ${select('clock','Ur',follow('Følg HomePulse')+original)}
    <div class="mixSection">Baggrund</div>
    ${select('wall','Dashboard',original+'<option value="custom">Egen farve</option>')}
    <label class="mixRow"><span>Baggrundsfarve</span><input type="color" data-part="wallColor"></label>
    ${range('wallOpacity')}
    <div class="mixSection">Fælles farver</div>
    ${select('palette','Farvepalet',follow('Følg hvert kort'))}`;
  form.querySelector('#opacity').innerHTML=`<div class="mixSection">Opacitet</div>
    <p>0 % er gennemsigtig. 100 % er dækkende. Tekst og ikoner påvirkes ikke af kortets opacitet.</p>
    ${opacityKeys.slice(1).map(range).join('')}`;
  const fields=Object.fromEntries([...form.querySelectorAll('[data-part]')].map(el=>[el.dataset.part,el]));
  const dropdown=fields.trashDesign;
  function refreshDesigns(value){
    const selected=resolveTrash(value);
    const names=trashDesigns();
    if(safeTrashName(selected)&&selected!=='follow'&&!names.includes(selected))names.push(selected);
    dropdown.replaceChildren(new Option('Fra kortet','follow'),...names.map(n=>new Option(n,n)));
    dropdown.value=selected;
  }
  for(const [k,el] of Object.entries(fields))if(k!=='trashDesign')el.value=m[k];
  refreshDesigns(m.trashDesign);
  if(!customElements.get('trashpulse-card')){
    const ref=new WeakRef(dropdown);
    customElements.whenDefined('trashpulse-card').then(()=>{
      const field=ref.deref();
      if(field?.isConnected)field.dispatchEvent(new Event('designs-ready'));
    });
    dropdown.addEventListener('designs-ready',()=>refreshDesigns(dropdown.value),{once:true});
  }
  const read=()=>Object.fromEntries(Object.entries(fields).map(([k,el])=>[k,el.type==='range'?el.valueAsNumber:el.value]));
  const update=()=>{
    const mix=read();
    fields.wallColor.parentElement.hidden=mix.wall!=='custom';
    fields.wallOpacity.parentElement.hidden=mix.wall==='original';
    fields.palette.disabled=tint.checked;
    form.querySelector('#paints').hidden=!tint.checked;
    for(const k of opacityKeys)fields[k].nextElementSibling.value=mix[k]+' %';
    const example=panel.querySelector('.mixPreview');
    const custom=tint.checked?Object.fromEntries(paletteKeys.map(k=>[k,form.elements.namedItem(k).value])):null;
    const fallback=presetFor(mix['homepulse-card'])||start||colors;
    const p=custom||presetFor(mix.palette)||fallback;
    example.style.backgroundImage=backdrop(mix)||'none';
    example.firstElementChild.style.background=alpha(p.panel,mix.cardOpacity);
    example.firstElementChild.style.color=p.ink;
    example.querySelector('span').style.color=alpha(p.alt,mix.detailOpacity);
    example.querySelector('i').style.background=`linear-gradient(90deg,${alpha(p.accent,mix.accentOpacity)} 68%,#ffffff30 68%)`;
    example.querySelector('strong').style.background=alpha(p.bg,mix.tileOpacity);
  };
  form.addEventListener('input',update);
  form.addEventListener('change',update);
  update();
  return read;
}

