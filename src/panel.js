const glyphs = {
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  settings:'M10 2h4l.6 2.5 2 .9 2.3-1.3 2.1 3.5-1.9 1.8.2 2.5 2.2 1.4-1.2 3.9-2.7-.1-1.6 1.6-.1 2.5H8.1L8 18.7l-1.6-1.6-2.7.1-1.2-3.9 2.2-1.4.2-2.5L3 7.6l2.1-3.5 2.3 1.3 2-.9ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z',
  pulse:'M3 9V5a2 2 0 0 1 2-2h4M15 3h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4M15 21h4a2 2 0 0 0 2-2v-4M2 12h6l2.8-5.3L14 17l2.5-5H22',
  cross:'M6 6l12 12M6 18L18 6', next:'M9 5l7 7-7 7', back:'M15 5l-7 7 7 7',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3',
  check:'M4 12l5 5L20 6', clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  copy:'M9 8h10a1 1 0 0 1 1 1v11H9zM15 5V3H4v12h2', save:'M12 3v12M7 10l5 5 5-5M4 16v4h16v-4',
  layout:'M3 4h18v16H3zM9 4v16M15 4v16', redo:'M4 5v6h6M4 11a8 8 0 1 1 1 6'
};
const svg = (key,n=20) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`;
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
const clamp = (n,l,h) => Math.max(l,Math.min(n,h));
const number = (value,fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const names = ['Venstre','Midten','Højre'];
const fmt = n => Number(n).toLocaleString('da-DK',{maximumFractionDigits:2,useGrouping:false});
const clean = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const action = (id,text,key='',cls='') => `<button type="button" class="${cls}" data-do="${id}">${key?svg(key,17):''}${text}</button>`;
const option = (id,title,sub,key) => `<button type="button" class="option" data-do="${id}">${svg(key,23)}<span>${title}<small>${sub}</small></span>${svg('next',16)}</button>`;
const dateLabel = value => new Date(value).toLocaleString('da-DK',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function rowsFor(column){
  return column.cards.flatMap(card=>{
    if(!Array.isArray(card.parts)||card.parts.length<2)return [card];
    // Keep the outer stack footprint in JSON, but show each Pulse card to the user.
    return card.parts.map((part,index)=>{
      const prev=card.parts[index-1];
      const gap=!prev?card.gap:part.y===prev.y?null:round(part.y-prev.y-prev.height);
      return {...part,gap};
    });
  });
}

// Module-private. Never share the HA connection via window or DOM events.
let openController;
class ThemePulseCard extends HTMLElement {
  static attachSelector(anchor){catalogFor(anchor,anchor.hass)}
  static detachSelector(anchor){
    const cat=selectorOwners.get(anchor);
    queueMicrotask(()=>{if(cat&&!cat.view.isConnected&&!cat.closed)cat.dispose()});
  }
  static openFromHomePulse({anchor,hass,action}={}) {
    if(anchor?.localName!=='homepulse-card'||!anchor.isConnected||!anchor.shadowRoot||
       !hass||!['menu','calibrate'].includes(action))return false;
    if(openController?.panel.open)openController.panel.close();
    const card=document.createElement('themepulse-card');
    card.homeAnchor=anchor;
    card.hass=hass;
    card.button.hidden=true;
    card.ignoreClick=true;
    // Let the HomePulse lifecycle remove the dialog when the card goes away.
    // Only the native top-layer dialog is rendered. The original card keeps
    // its width, height, margin, position and every interactive control.
    card.style.display='contents';
    anchor.shadowRoot.append(card);
    try {
      if(action==='calibrate')card.measure();else card.menu();
      return true;
    }catch{
      card.remove();
      return false;
    }
  }
  constructor() {
    super();
    const root=this.attachShadow({mode:'open'});
    root.innerHTML=`<style>/* THEMEPULSE_CSS */</style>
      <button id="launcher" class="mark" type="button" aria-label="ThemePulse" aria-haspopup="dialog" aria-expanded="false" title="Tryk for menu · Hold for kalibrering">${svg('pulse',30)}</button>
      <dialog aria-labelledby="tp-title"></dialog>`;
    this.button=root.getElementById('launcher');
    this.panel=root.querySelector('dialog');
    this.run=0;
    this.point={x:38,y:7};
    this.size=46;
    this.reposition=()=>this.place(this.draft || this.point);
    this.button.addEventListener('contextmenu',e=>e.preventDefault());
    this.button.addEventListener('pointerdown',e=>this.press(e));
    this.button.addEventListener('pointermove',e=>{
      if(this.finger && Math.hypot(e.clientX-this.finger.x,e.clientY-this.finger.y)>11) this.cancelPress(true);
    });
    this.button.addEventListener('pointerup',()=>this.cancelPress(false));
    this.button.addEventListener('pointercancel',()=>this.cancelPress(true));
    this.button.addEventListener('click',e=>{
      e.stopPropagation();
      if(this.ignoreClick && e.detail!==0) { this.ignoreClick=false; return; }
      if(!this.panel.open)this.menu();
    });
    // On touchscreens a long press can generate a second click on the newly
    // opened dialog. Only allow a fresh pointer gesture or a keyboard click.
    this.panel.addEventListener('pointerdown',()=>{this.ignoreClick=false;},true);
    this.panel.addEventListener('click',e=>{
      if(this.ignoreClick && e.detail!==0) {
        this.ignoreClick=false;
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    this.panel.addEventListener('click',e=>{
      e.stopPropagation();
      const cmd=e.target.closest('button[data-do]');
      if(cmd&&!cmd.disabled){this.execute(cmd.dataset.do);return;}
      if(e.target===this.panel && !this.draft) {
        const r=this.panel.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.panel.close();
      }
    });
    this.panel.addEventListener('close',()=>this.closed());
    this.panel.addEventListener('keydown',e=>{
      if(!this.draft || !e.key.startsWith('Arrow'))return;
      e.preventDefault();
      const p=this.draft;
      p.x=clamp(p.x+({ArrowLeft:-1,ArrowRight:1}[e.key]||0),0,100);
      p.y=clamp(p.y+({ArrowUp:-1,ArrowDown:1}[e.key]||0),0,100);
      this.place(p);
    });
  }
  static getStubConfig(){return {size:46};}
  static getConfigForm(){
    return {
      schema:[{name:'size',default:46,selector:{number:{min:40,max:76,step:1,mode:'slider',unit_of_measurement:'px'}}}],
      computeLabel:()=>'Knapstørrelse',
      computeHelper:()=>'Tilføj kortet sidst i Masonry-visningen. Luk redigering, og tryk på knappen for at flytte den. Hold den inde for at måle.'
    };
  }
  getCardSize(){return 0;}
  set hass(value) {
    // Keep the current authenticated HA connection. No state or service access.
    if(this.ha && this.ha.user?.id!==value?.user?.id) {
      this.run++;
      if(this.panel.open)this.panel.close();
      this.report=null;
      this.previous=null;
    }
    const init=!this.ha||this.ha.user?.id!==value?.user?.id;
    this.ha=value;
    if(init&&this.isConnected&&!this.homeAnchor&&this.source()!=='demo')catalogFor(this,value);
  }
  setConfig(config) {
    this.size=clamp(number(config?.size,46),40,76);
    this.defaults={x:clamp(number(config?.x,38),0,100),y:clamp(number(config?.y,7),0,100)};
    this.style.setProperty('--tp-size',this.size+'px');
    if(this.isConnected)this.sync();
  }
  connectedCallback(){
    if(this.homeAnchor)this.reposition();else {
      this.sync();
      if(this.source()!=='demo')catalogFor(this,this.ha);
    }
    window.addEventListener('resize',this.reposition);
    window.visualViewport?.addEventListener('resize',this.reposition);
    window.visualViewport?.addEventListener('scroll',this.reposition);
  }
  disconnectedCallback(){
    ThemePulseCard.detachSelector(this);
    this.run++;
    this.cancelPress(true);
    this.releaseSlot();
    window.removeEventListener('resize',this.reposition);
    window.visualViewport?.removeEventListener('resize',this.reposition);
    window.visualViewport?.removeEventListener('scroll',this.reposition);
    if(this.panel.open)this.panel.close();
    if(openController===this)openController=null;
    if(this.homeAnchor){
      this.ha=null;
      this.remove();
    }
  }
  sync(){
    this.releaseSlot();
    const {own,editing}=masonry(this);
    const ok=ownCard(this,own)&&!editing;
    this.toggleAttribute('inline',!ok);
    if(ok){
      // Only the controller's own slot is removed from normal layout.
      const inline={position:'fixed',top:'0px',left:'0px',width:'0px',height:'0px',margin:'0px',
        'min-height':'0px','pointer-events':'none','z-index':'5'};
      const saved=Object.keys(inline).map(k=>[k,own.style.getPropertyValue(k),own.style.getPropertyPriority(k)]);
      for(const [k,v] of Object.entries(inline))own.style.setProperty(k,v,'important');
      this.restore=()=>{
        for(const [key,old,priority] of saved) {
          if(own.style.getPropertyValue(key)!==inline[key])continue;
          if(old)own.style.setProperty(key,old,priority);else own.style.removeProperty(key);
        }
      };
    }
    const position=this.read('position');
    this.point=(Number.isFinite(position?.x)&&Number.isFinite(position?.y))?position:{...(this.defaults||{x:38,y:7})};
    this.place(this.point);
  }
  releaseSlot(){this.restore?.();this.restore=null;}
  key(name){return 'themepulse:v1:'+location.pathname+':'+name;}
  read(name){try{return JSON.parse(localStorage.getItem(this.key(name)));}catch{return null;}}
  write(name,value){
    try{localStorage.setItem(this.key(name),JSON.stringify(value));return true;}catch{return false;}
  }
  place({x,y}){
    const edge=this.size/2+5;
    const {width:w,height:h,left,top}=screenArea();
    const props={w,h,left,top,x:left+clamp(w*x/100,edge,w-edge),y:top+clamp(h*y/100,edge,h-edge)};
    for(const [key,value] of Object.entries(props))this.style.setProperty('--tp-'+key,value+'px');
    this.panel.querySelector('.dock')?.classList.toggle('above',y>60);
  }
  press(e){
    if(e.button!==0||!e.isPrimary)return;
    this.cancelPress(false);this.ignoreClick=false;
    this.finger={x:e.clientX,y:e.clientY};
    try{this.button.setPointerCapture(e.pointerId);}catch{}
    this.button.classList.add('holding');
    this.timer=setTimeout(()=>{
      if(!this.finger||!this.isConnected)return;
      this.cancelPress(true);
      this.measure();
    },580);
  }
  cancelPress(swallow){
    clearTimeout(this.timer);
    this.finger=null;
    this.button.classList.remove('holding');
    if(swallow)this.ignoreClick=true;
  }
  closed(){
    if(this.panel.open)return;
    if(openController===this)openController=null;
    this.run++;
    this.report=null;
    this.previous=null;
    this.draft=null;
    if(this.homeAnchor){
      this.remove();
      return;
    }
    this.button.hidden=false;
    this.button.setAttribute('aria-expanded','false');
    this.panel.className='';
    this.panel.replaceChildren();
    this.place(this.point);
    if(this.isConnected)this.button.focus({preventScroll:true});
  }
  present(title,markup,back=true,settings=false) {
    this.panel.className='';
    this.panel.innerHTML=`<div class="head"><div class="title" id="tp-title">${back?'<button type="button" class="back" data-do="menu" aria-label="Tilbage">'+svg('back')+'</button>':svg('pulse',24)}${title}</div>
      ${settings?`<button type="button" data-do="settings" class="gear" aria-label="Indstillinger" title="Indstillinger">${svg('settings',19)}</button>`:''}
      <button type="button" data-do="close" class="close" aria-label="Luk">${svg('cross')}</button></div>
      <div class="main">${markup}<p id="status" role="status" aria-live="polite"></p></div>`;
    this.panel.scrollTop=0;
    if(!this.panel.open){
      if(openController?.panel.open)openController.panel.close();
      this.button.setAttribute('aria-expanded','true');
      this.panel.showModal();
      openController=this;
    }else this.panel.querySelector('.close').focus({preventScroll:true});
  }
  say(text){
    const status=this.panel.querySelector('#status');
    if(status){status.className='caption';status.textContent=text;}
  }
  source(){
    return masonry(this).view?.themePulseExample===true?'demo':'masonry';
  }
  legacy(){
    const report=this.read('reference');
    return validReference(report,this.source())?report:null;
  }
  menu(){
    this.run++;
    this.report=null;
    this.previous=null;
    if(this.homeAnchor && masonry(this.homeAnchor).editing) {
      this.present('ThemePulse','<p>Luk redigering af dashboardet, før du bruger ThemePulse.</p>',false);
      return;
    }
    if(!this.homeAnchor && (this.hasAttribute('inline')||masonry(this).editing)) {
      this.present('ThemePulse','<p>Placér knappen som det sidste selvstændige kort i din Masonry-visning. Luk redigering, før du kalibrerer.</p>',false);
      return;
    }
    this.present('Vælg tema',`<div id="themes">Original</div>
      <div class="picks gallery-footer">
        <button id="saveTheme" disabled>＋ Gem som nyt tema</button>
        ${action('performance','Ydeevne')}</div>
      ${this.homeAnchor?'':option('move','Flyt knappen','Placeringen gælder kun på denne enhed','move')+
        '<p class="caption">Hold knappen inde for at måle direkte.</p>'}`,false,true);
    if(this.source()!=='demo')showChooser(this);
  }
  settingsMenu(){
    const saved=this.legacy();
    this.present('Indstillinger',`
      ${this.source()!=='demo'?`<button type="button" class="option preview-switch" data-do="preview"
        role="switch" aria-checked="${previewEnabled}" aria-labelledby="sync-label" aria-describedby="sync-description">
        ${svg('layout',23)}
        <span><strong id="sync-label">Synkroniser dashboard-preview</strong>
          <small id="sync-description">Vis dashboardets baggrund, farver og kortbredde i editoren på denne enhed.</small></span>
        <b aria-hidden="true">${previewEnabled?'Til':'Fra'}</b>
      </button>`:''}
      <div class="legend"><span>Kalibrering</span></div>
      ${option('measure','Kalibrér dashboard','Mål kort, kolonner og ledig plads på tabletten i fuldskærm. Vælg derefter Gem på HA.','pulse')}
      ${option('stored','Hent fra HA','Åbn din senest gemte måling. På din Mac kan du hente den som JSON med samme HA-bruger.','save')}
      ${saved?option('legacy','Tidligere lokal måling',fmt(saved.maxHeight)+' px · '+dateLabel(saved.time),'clock'):''}
    `);
  }
  performanceMenu(){
    const clock=catalogFor(this.homeAnchor||this,this.ha)?.motion;
    if(!clock)return this.say('Åbn menuen fra dit dashboard.');
    const {rate,off,gif,rates}=clock.settings;
    const toggle=(key,name,on)=>`<label class="motion-row">${name}<input type="checkbox" value="${key}" ${on?'checked':''}></label>`;
    this.present('Ydeevne',`<form id="motion">
      <label for="rate">Animationsprofil</label>
      <select id="rate">${[...motionRates].map(([n,label])=>`<option value="${n}" ${n===rate?'selected':''}>${label}</option>`).join('')}</select>
      <p class="caption">Gælder kun i denne browser. FPS er en øvre grænse for effekter. GIF-ikoner bruger deres egen hastighed.</p>
      <div class="legend">Animationer pr. korttype</div>
      <div id="shared-rates" ${rate===customRate?'hidden':''}>
        ${[...PULSE].map(([key,name])=>toggle(key,name,!off.includes(key))).join('')}
      </div>
      <div id="card-rates" ${rate===customRate?'':'hidden'}>
        ${[...PULSE].map(([key,name])=>`<label class="motion-row">${name}
          <select data-card-rate="${key}">${ratesFor(key).map(n=>
            `<option value="${n}" ${n===rates[key]?'selected':''}>${n<0?'Original':n===0?'Statisk':n+' FPS'}</option>`).join('')}</select>
        </label>`).join('')}
        <p class="caption">Vejrscener tegnes med op til 25 FPS og fugtbølger med op til 20 FPS. Original følger kortets egen hastighed.</p>
      </div>
      ${toggle('gif','GIF-ikoner i HomePulse',gif)}
      <p class="caption">Slå én korttype fra ad gangen for at måle forskellen. Statisk sætter alle effekter på pause. Sensorer og knapper virker stadig.</p>
      </form>`);
    const form=this.panel.querySelector('#motion');
    form.onchange=()=>{
      const inputs=[...form.querySelectorAll('input')];
      const rate=Number(form.querySelector('#rate').value);
      form.querySelector('#shared-rates').hidden=rate===customRate;
      form.querySelector('#card-rates').hidden=rate!==customRate;
      clock.settings={rate,
        rates:Object.fromEntries([...form.querySelectorAll('[data-card-rate]')].map(el=>[el.dataset.cardRate,Number(el.value)])),
        off:inputs.filter(i=>PULSE.has(i.value)&&!i.checked).map(i=>i.value),
        gif:inputs.find(i=>i.value==='gif').checked};
      clock.refresh();
      try{
        localStorage.setItem(motionKey,JSON.stringify(clock.settings));
        this.say('Gemt i denne browser.');
      }catch{this.say('Kun aktiv indtil siden genindlæses.')}
    };
  }
  move(){
    this.run++;
    this.draft={...this.point};
    this.panel.className='move';
    this.panel.innerHTML=`<div class="placement"><div class="mark marker">${svg('pulse',30)}</div></div>
      <div class="dock"><span id="tp-title">Tryk eller træk til en ledig plads</span>${action('cancel','Annuller')}${action('place','Gem placering','','primary')}</div>`;
    this.button.hidden=true;
    const surface=this.panel.querySelector('.placement');
    const locate=e=>{
      const {width,height,left,top}=screenArea();
      this.draft={x:round(clamp((e.clientX-left)/width*100,0,100)),y:round(clamp((e.clientY-top)/height*100,0,100))};
      this.place(this.draft);
    };
    surface.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      surface.setPointerCapture(e.pointerId);locate(e);
    };
    surface.onpointermove=e=>{if(surface.hasPointerCapture(e.pointerId))locate(e);};
    this.place(this.draft);
    this.panel.querySelector('[data-do="place"]').focus({preventScroll:true});
  }
  async measure(){
    const ticket=++this.run;
    this.present('Kalibrering','<div class="load" role="status">Venter på en stabil visning…<span><i></i></span></div>');
    let last='',start=performance.now(),since=start;
    try{
      while(ticket===this.run && this.panel.open && this.isConnected){
        await delay(120);
        if(ticket!==this.run || !this.panel.open || !this.isConnected)return;
        if(document.hidden)throw new Error('Åbn dashboardet i forgrunden og prøv igen.');
        const report=geometry(this);
        const signature=JSON.stringify(report);
        const now=performance.now();
        if(signature!==last){last=signature;since=now;}
        if(report && now-since>=720){
          report.time=new Date().toISOString();
          this.result(report);return;
        }
        if(now-start>6500)throw new Error('Kortene er ikke færdige med at indlæse eller skifter stadig størrelse. Vent lidt og prøv igen.');
      }
    }catch(error){
      if(ticket!==this.run || !this.panel.open)return;
      this.problem(error instanceof Error && error.constructor===Error?error.message:'Kunne ikke aflæse visningen. Kontrollér, at den bruger Masonry.');
    }
  }
  problem(reason){
    this.present('Måling afbrudt',`<p>${clean(reason)}</p>${action('measure','Prøv igen','redo','primary wide')}`);
  }
  result(r,origin='new'){
    this.report=r;
    this.origin=origin;
    this.previous=null;
    const stored=origin!=='new';
    const remote=origin==='saved'||origin==='loaded';
    const {columns:cols,viewport:v}=r;
    const three=cols.length===3;
    const screen=screenArea();
    const changed=stored&&(Math.abs(screen.width-v.width)>2||Math.abs(screen.height-v.height)>2||
      round(screen.scale)!==v.scale||round(screen.dpr)!==v.dpr);
    const max=Math.max(...cols.map(c=>c.height));
    const label=(i)=>three?names[i]:'Kolonne '+(i+1);
    const rows=cols.map(rowsFor);
    const count=rows.reduce((n,list)=>n+list.length,0);
    const tips=[...r.warnings];
    if(changed)tips.unshift('Målingen er fra en anden skærmstørrelse eller zoom. De oprindelige mål er bevaret.');
    const table=cols.map((c,i)=>`<table><caption>${label(i)} · ${fmt(c.width)} px bred</caption><thead><tr><th>Kort</th><th>Top</th><th>Højde</th><th>Afstand</th></tr></thead>
      <tbody>${rows[i].map(item=>`<tr><td>${clean(item.type)}</td><td>${fmt(item.y)}</td><td>${fmt(item.height)}</td><td>${item.gap===null?'–':fmt(item.gap)}</td></tr>`).join('')}</tbody></table>`).join('');
    const heading=({new:'Kalibrering',saved:'Gemt på HA',loaded:'Hentet fra HA',legacy:'Lokal måling'})[origin]+(r.source==='demo'?' · Testkort':'');
    const caption={
      new:'Gem målingen i Home Assistant, og hent den med samme bruger på en anden enhed.',
      saved:'Åbn ThemePulse på din Mac med samme HA-bruger, og vælg Indstillinger → Hent fra HA.',
      loaded:'Vælg JSON-fil for at hente den oprindelige måling på denne enhed.',
      legacy:'Denne måling ligger i browseren. Vælg Gem på HA for at overføre den til din HA-bruger.'
    }[origin];
    this.present(heading,`<div class="hero"><div><strong>${fmt(r.maxHeight)} <small>px</small></strong><span class="minor">${three?'Maks. temahøjde':'Højde i denne visning'}</span></div>
      <div class="secondary">${fmt(v.width)} × ${fmt(v.height)}<span class="minor">CSS-pixels · ${count} kort${v.scale!==1?' · '+fmt(round(v.scale*100))+' % zoom':''}</span></div></div>
      <div class="row">${cols.map((c,i)=>`<div class="col ${c.height===max?'best':''}"><small>${label(i)}</small><b>${fmt(c.height)} px</b>
      <div class="track"><i style="width:${clamp(c.height/max*100,0,100)}%"></i></div><small>${fmt(c.width)} px bred</small></div>`).join('')}</div>
      <div class="values"><span>Top <b>${fmt(r.top)} px</b></span><span>Til rådighed <b>${fmt(r.availableHeight)} px</b></span><span>${r.free<0?'Over':'Fri'} <b>${fmt(Math.abs(r.free))} px</b></span></div>
      ${tips.map(t=>`<p class="notice">${clean(t)}</p>`).join('')}
      <details><summary>Vis kortmål og mellemrum</summary>${table}<p class="caption">Alle mål er i CSS-pixels fra skærmens top. Der er afsat ${fmt(r.bottomReserve)} px til bundafstand.</p></details>
      <div class="foot">${action('copy','Kopiér mål','copy')}${action('file','JSON-fil','save')}
      ${origin==='saved'?action('done','Færdig','check','primary'):
        three&&!remote?action('store','Gem på HA','check','primary'):action('measure','Mål igen','redo',remote?'':'primary')}</div>
      <p class="caption">${stored?dateLabel(r.time)+' · ':''}${three?caption:'Der skal være tre kolonner for at gemme målingen.'}</p>`);
    if(origin==='loaded')this.panel.querySelector('[data-do="file"]').classList.add('primary');
  }
  active(ticket){
    return ticket===this.run && this.panel.open && this.isConnected;
  }
  async loadReference(){
    const ticket=++this.run;
    this.present('Hent fra HA','<p role="status">Henter din måling…</p>');
    try{
      const data=await referenceRequest(this.ha);
      if(!this.active(ticket))return;
      if(data===null){
        this.present('Ingen måling på HA',`<p>Vælg Gem på HA på tabletten. Kontrollér, at begge enheder bruger samme Home Assistant-bruger.</p>
          ${action('stored','Hent igen','redo','primary wide')}`);
        return;
      }
      if(!validReference(data,this.source()))throw Error('invalid');
      this.result(data,'loaded');
    }catch(error){
      if(!this.active(ticket))return;
      const message=error?.message==='invalid'?'Den gemte måling har et ukendt format.':'Kontrollér forbindelsen til Home Assistant, og prøv igen.';
      this.present('Kunne ikke hente',`<p>${message}</p>${action('stored','Prøv igen','redo','primary wide')}`);
    }
  }
  checkLayout(){
    if(this.origin==='legacy')return true;
    try{
      const {time,...snapshot}=this.report;
      if(this.origin==='new' && sameReference(geometry(this),snapshot))return true;
    }catch{}
    this.problem('Layoutet har ændret sig. Mål igen for at gemme de aktuelle mål.');
    return false;
  }
  async saveReference(replace){
    const candidate=this.report;
    if(!['new','legacy'].includes(this.origin)||!validReference(candidate,this.source())){
      this.problem('Mål dashboardet igen, før du gemmer.');return;
    }
    if(!this.checkLayout())return;
    const ticket=++this.run;
    this.present('Gem på HA','<p role="status">Kontrollerer målingen på Home Assistant…</p>');
    try{
      const current=await referenceRequest(this.ha);
      if(!this.active(ticket))return;
      if(current!==null && !validReference(current,this.source()))throw Error('invalid');
      if(!sameReference(current,candidate)){
        // Read again after confirmation so an intervening change is shown first.
        if(current!==null && (!replace||!sameReference(this.previous,current))){
          this.previous=current;
          const describe=r=>fmt(r.viewport.width)+' × '+fmt(r.viewport.height)+' px · '+dateLabel(r.time);
          this.present('Erstat målingen på HA?',`<p>Din HA-bruger har allerede en måling. Begge enheder vil se den nye, hvis du erstatter den.</p>
            <div class="notice">På HA · ${describe(current)}</div>
            <div class="stat">Ny måling · ${describe(candidate)}</div>
            <div class="foot">${action('review','Annuller')}${action('replace','Erstat måling','check','primary')}</div>`);
          return;
        }
        if(!this.checkLayout())return;
        this.present('Gem på HA','<p role="status">Gemmer og kontrollerer målingen…</p>');
        await referenceRequest(this.ha,candidate);
        if(!this.active(ticket))return;
        const verified=await referenceRequest(this.ha);
        if(!this.active(ticket))return;
        if(!validReference(verified,this.source()) || !sameReference(verified,candidate))throw Error('mismatch');
      }
      this.result(candidate,'saved');
    }catch(error){
      if(!this.active(ticket))return;
      const message=error?.message==='invalid'?'Det eksisterende format er ukendt. Målingen på HA er bevaret.':
        'Home Assistant har ikke bekræftet denne måling. Kontrollér forbindelsen, og prøv igen.';
      this.present('Kunne ikke bekræfte',`<p role="alert">${message}</p>
        <div class="foot">${action('review','Vis måling')}${action('store','Prøv igen','redo','primary')}</div>`);
    }
  }
  async exportData(mode){
    const text=JSON.stringify(this.report,null,2);
    if(mode==='file'){
      const blob=new Blob([text],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download='ThemePulse-kalibrering.json';
      this.panel.querySelector('.main').append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      this.say('Se efter ThemePulse-kalibrering.json i enhedens downloads. Hvis Fully Kiosk blokerer filen, kan du bruge Kopiér mål.');
      return;
    }
    try{
      await navigator.clipboard.writeText(text);
      this.say('Målene er kopieret.');
    }catch{
      const main=this.panel.querySelector('.main');
      if(!main)return;
      const area=main.querySelector('textarea')||document.createElement('textarea');
      area.readOnly=true;area.setAttribute('aria-label','Målinger i JSON-format');
      area.value=text;main.append(area);area.focus();area.select();area.setSelectionRange(0,text.length);
      try{if(document.execCommand('copy')){area.remove();this.say('Målene er kopieret.');return;}}catch{}
      this.say('Kopiér den markerede tekst eller tag et skærmbillede.');
    }
  }
  execute(command){
    switch(command){
      case 'menu':this.menu();break;
      case 'performance':this.performanceMenu();break;
      case 'settings':this.settingsMenu();break;
      case 'preview':{
        const control=this.panel.querySelector('[data-do=preview]');
        if(!control)break;
        togglePreview();
        control.setAttribute('aria-checked',String(previewEnabled));
        control.querySelector('b').textContent=previewEnabled?'Til':'Fra';
        break;
      }
      case 'close':case 'cancel':case 'done':this.panel.close();break;
      case 'measure':this.measure();break;
      case 'move':this.move();break;
      case 'place':{
        this.point=this.draft;
        const saved=this.write('position',this.point);
        if(saved)this.panel.close();
        else{
          this.draft=null;this.button.hidden=false;this.menu();
          this.say('Placeringen gælder kun, så længe siden er åben. Lokal lagring er blokeret.');
        }
        break;
      }
      case 'legacy':{
        const r=this.legacy();
        if(r)this.result(r,'legacy');else this.menu();
        break;
      }
      case 'stored':this.loadReference();break;
      case 'store':this.saveReference(false);break;
      case 'replace':this.saveReference(true);break;
      case 'review':this.result(this.report,this.origin);break;
      case 'file':case 'copy':this.exportData(command);break;
    }
  }
}
