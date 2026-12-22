async function showChooser(card){
  const area=card.panel.querySelector('#themes');
  const cat=catalogFor(card.homeAnchor||card,card.ha);
  area.textContent='Henter temaer …';
  try{
    if(!cat)throw Error();
    await cat.ready;
    await cat.load();
    if(cat.closed||cat.busy)throw Error();
  }catch{
    area.innerHTML='Kunne ikke hente temaer fra HA. '+action('menu','Prøv igen');
    return;
  }
  if(!area.isConnected)return;
  const {active,custom,original}=cat.pack;
  const current=custom.find(t=>t.id===active);
  const design=resolveProfile(cat.pack).paint;
  const tile=(id,name,p)=>`<button class="choice" data-pick="${id}" aria-pressed="${id===active}">
    ${p?`<i style="background:linear-gradient(115deg,${p.panel} 46%,${p.accent} 47% 72%,${p.alt} 73%)"></i>`:svg('layout',20)}
    <span>${clean(name)}</span>${id===active?svg('check',16):''}</button>`;
  area.innerHTML=`<div class="picks">${tile('original','Original')}
    ${original?tile('live','Dashboard nu'):''}</div>
    ${custom.length?'<div class="legend"><span>Mine temaer</span></div><div class="picks">'+
      custom.map(t=>tile(t.id,t.name,resolveProfile({...cat.pack,active:t.id}).paint)).join('')+'</div>':''}
    <div class="legend"><span>Pulse</span></div>
    <div class="picks">${PRESETS.map(p=>tile(p.id,p.id+' · '+p.name,p)).join('')}</div>
    <div class="picks tools"><button id="newTheme" class="primary">Bland temaer</button>
    <button id="originalTheme">Opdatér Original</button>
    ${current?'<button id="editTheme">Redigér eget tema</button>':''}</div>`;
  async function commit(change){
    if(cat.busy||cat.closed||!card.isConnected)return;
    const buttons=[...card.panel.querySelectorAll('button:not(:disabled)')];
    buttons.forEach(b=>b.disabled=true);
    try{
      await cat.update(change);
      card.panel.close();
      cat.apply();
    }catch(error){
      buttons.forEach(b=>b.disabled=false);
      card.say(error.message==='conflict'?'Et andet vindue har ændret temaerne. Åbn menuen igen.':
        'Kunne ikke bekræfte lagringen. Åbn menuen igen og kontrollér forbindelsen til HA.');
      card.panel.querySelector('#status')?.scrollIntoView({block:'nearest'});
    }
  }
  area.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>commit(pack=>pack.active=b.dataset.pick));
  area.querySelector('#originalTheme').onclick=()=>{
    card.present('Opdatér Original',`<p>Gem udseendet fra dit senest gemte HA-dashboard som Original? Det erstatter din tidligere Original. Et valgt tema kommer ikke med.</p>
      <div class="picks">${action('menu','Annuller')}<button class="primary" id="replaceOriginal">Gem Original</button></div>`);
    card.panel.querySelector('#replaceOriginal').onclick=()=>commit(pack=>{
      pack.original=cat.snapshot(true);
      pack.active='original';
    });
  };
  function editor(edit){
    const colors=design||PRESETS[0];
    const labels=['Bund','Kort','Accent','Detaljer','Tekst'];
    card.present(edit?'Redigér eget tema':'Bland temaer',`<form id="personal">
      <label>Navn<input id="themeName" maxlength="40" required autocomplete="off" value="${edit?clean(current.name):''}"></label>
      <p class="caption">Du kan kombinere dele fra flere temaer. Original bevares.</p><div id="mixer"></div>
      <label><input id="tint" type="checkbox" ${current?.colors?'checked':''}> Brug egne farver</label>
      <div id="paints">${paletteKeys.map((k,i)=>`<label><input type="color" name="${k}" value="${colors[k]}">${labels[i]}</label>`).join('')}</div>
      <div id="opacity"></div><button class="primary">${edit?'Gem ændringer':'Gem og brug'}</button></form>`);
    const form=card.panel.querySelector('#personal'),input=form.querySelector('#themeName');
    const tint=form.querySelector('#tint');
    const base=current?.base||(active==='live'?'original':active);
    const readMix=mixEditor(form,current?.mix,base,colors);
    input.focus({preventScroll:true});
    form.onsubmit=e=>{
      e.preventDefault();
      const name=input.value.trim();
      if(!profileName(name)||['original','dashboard nu',...PRESETS.map(t=>t.name),...custom.filter(t=>!edit||t!==current).map(t=>t.name)]
          .some(n=>n.toLowerCase()===name.toLowerCase()))return card.say('Vælg et andet navn.');
      if(!edit&&custom.length>=64)return card.say('Du har gemt 64 temaer. Redigér et af dem.');
      const colors=tint.checked?Object.fromEntries(paletteKeys.map(k=>[k,form.elements.namedItem(k).value])):null;
      commit(pack=>{
        const id=edit?current.id:'u'+Date.now().toString(36);
        const mix=readMix();
        const snapshot=cat.snapshot();
        for(const [key,value] of Object.entries(pack.original)){
          if(mix[key.split('-card-')[0]+'-card']==='original')snapshot[key]=value;
        }
        const item={id,name,base,colors,mix,snapshot};
        if(edit)pack.custom[custom.indexOf(current)]=item;
        else pack.custom.push(item);
        pack.active=id;
      });
    };
  }
  area.querySelector('#newTheme').onclick=()=>editor(false);
  if(current)area.querySelector('#editTheme').onclick=()=>editor(true);
}
