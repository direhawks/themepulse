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
  const {active,custom}=cat.pack;
  const current=custom.find(t=>t.id===active);
  const design=resolveProfile(cat.pack).paint;
  const tile=(id,name,p)=>`<button class="choice" data-pick="${id}" aria-pressed="${id===active}">
    ${p?`<i style="background:linear-gradient(115deg,${p.panel} 46%,${p.accent} 47% 72%,${p.alt} 73%)"></i>`:svg('layout',20)}
    <span>${clean(name)}</span>${id===active?svg('check',16):''}</button>`;
  const personal=t=>`<div class="personal-tile">
    <button class="choice" data-pick="${t.id}" aria-pressed="${t.id===active}">
      ${t.thumbnail?`<img alt="" src="${t.thumbnail}">`:svg('layout',24)}
      <span>${clean(t.name)}</span>${t.id===active?svg('check',16):''}</button>
    <button class="remove" data-remove="${t.id}" aria-label="Slet ${clean(t.name)}">${svg('trash',17)}</button></div>`;
  const selected=current||presetFor(active);
  area.innerHTML=`<div class="picks gallery-top">${tile('original','Original')}
    <small>Aktiv · ${clean(selected?.name||'Original')}</small></div>
    <div class="picks gallery builtins">${PRESETS.map(p=>`<button class="choice" data-pick="${p.id}" aria-pressed="${p.id===active}">
      <img alt="" src="${p.car}"><span>${clean(p.name)}</span>${p.id===active?svg('check',16):''}</button>`).join('')}</div>
    ${custom.length?'<div class="legend"><span>Mine temaer</span></div><div class="picks gallery personal">'+
      custom.map(personal).join('')+'</div>':''}
    ${current?'<div class="picks tools"><button id="editTheme">Redigér eget tema</button><button id="refreshImage">Opdatér billede</button></div>':''}`;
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
  area.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{
    const item=custom.find(t=>t.id===button.dataset.remove);
    if(!item)return;
    card.present('Slet tema',`<p>Vil du slette <strong>${clean(item.name)}</strong> permanent?${item===current?' Dashboardet skifter til Original.':''}</p>
      <div class="picks">${action('menu','Annuller')}<button id="confirmDelete">Slet tema</button></div>`);
    card.panel.querySelector('#confirmDelete').onclick=()=>commit(pack=>{
      pack.custom=pack.custom.filter(t=>t.id!==item.id);
      if(pack.active===item.id)pack.active='original';
    });
  });
  card.panel.querySelector('#saveTheme').disabled=false;
  function editor(edit){
    const colors=design||PRESETS[0];
    const labels=['Bund','Kort','Accent','Detaljer','Tekst'];
    card.present(edit?'Redigér eget tema':'Gem som nyt tema',`<form id="personal">
      <label>Navn<input id="themeName" maxlength="40" required autocomplete="off" value="${edit?clean(current.name):''}"></label>
      <p class="caption">Vælg navn og farver til dit eget tema. Original bevares.</p>
      <label><input id="tint" type="checkbox" ${current?.colors?'checked':''}> Brug egne farver</label>
      <div id="paints">${paletteKeys.map((k,i)=>`<label><input type="color" name="${k}" value="${colors[k]}">${labels[i]}</label>`).join('')}</div>
      <button class="primary">${edit?'Gem ændringer':'Gem og brug'}</button></form>`);
    const form=card.panel.querySelector('#personal'),input=form.querySelector('#themeName');
    const tint=form.querySelector('#tint');
    const base=current?.base||active;
    if(!edit){
      form.querySelector('.caption').textContent='Gem en kopi af det viste udseende. Original følger altid dit HA-dashboard.';
      tint.closest('label').hidden=true;
      form.querySelector('#paints').hidden=true;
    }
    input.focus({preventScroll:true});
    form.onsubmit=async e=>{
      e.preventDefault();
      const name=input.value.trim();
      if(!profileName(name)||['original',...PRESETS.map(t=>t.name),...custom.filter(t=>!edit||t!==current).map(t=>t.name)]
          .some(n=>n.toLowerCase()===name.toLowerCase()))return card.say('Vælg et andet navn.');
      if(!edit&&custom.length>=64)return card.say('Du har gemt 64 temaer. Slet et af dem først.');
      const colors=tint.checked?Object.fromEntries(paletteKeys.map(k=>[k,form.elements.namedItem(k).value])):null;
      const submit=form.querySelector('button');
      if(submit.disabled)return;
      submit.disabled=true;
      const thumbnail=await dashboardThumb(cat.view).catch(()=>null);
      if(!form.isConnected||!card.panel.open)return;
      submit.disabled=false;
      if(!thumbnail&&!current?.thumbnail)return card.say('Billedet kunne ikke oprettes. Prøv igen, når dashboardet er indlæst.');
      await commit(pack=>{
        const id=edit?current.id:'u'+Date.now().toString(36);
        const mix=current?.mix;
        const snapshot=cat.snapshot();
        const item={id,name,base,colors,snapshot};
        if(thumbnail||current?.thumbnail)item.thumbnail=thumbnail||current.thumbnail;
        if(mix)item.mix=mix;
        if(edit)pack.custom[custom.indexOf(current)]=item;
        else pack.custom.push(item);
        pack.active=id;
      });
    };
  }
  card.panel.querySelector('#saveTheme').onclick=()=>editor(false);
  if(current){
    area.querySelector('#editTheme').onclick=()=>editor(true);
    area.querySelector('#refreshImage').onclick=async e=>{
      const button=e.currentTarget;
      button.disabled=true;
      const thumbnail=await dashboardThumb(cat.view).catch(()=>null);
      if(!area.isConnected||!card.panel.open)return;
      button.disabled=false;
      if(!thumbnail)return card.say('Billedet kunne ikke oprettes. Prøv igen, når dashboardet er indlæst.');
      await commit(pack=>{pack.custom.find(t=>t.id===current.id).thumbnail=thumbnail});
    };
  }
}
