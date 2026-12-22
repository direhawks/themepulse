// Dashboard appearance only. Never persist actions, bindings or live states.
const catalogs=new WeakMap();
const selectorOwners=new WeakMap();
const configOf=card=>card.cfg??card.config??card._config??card.c;
const paletteKeys=['bg','panel','accent','alt','ink'];
const hex=v=>typeof v==='string' && /^#[\da-f]{6}$/i.test(v);
const profileName=v=>typeof v==='string' && v.trim()===v && v.length>0 && v.length<=40 && !/[\x00-\x1f]/.test(v);
function visualField(k,v){
  if(/(?:color|colour)$|^(background|fill|text|icon|accent|tint)$/i.test(k)&&hex(v))return true;
  if(/^(icon|icon_source|icon_on|icon_off)$/.test(k)&&typeof v==='string')
    return /^(?:[\w-]+:[\w-]+|\/(?:local|affalddk\/img)\/[\w./ %+-]+\.(?:png|webp|gif|svg|jpe?g))$/i.test(v)&&!v.includes('..');
  if(/^(?:motion|animations|show_card_border|show_border)$/.test(k))return typeof v==='boolean';
  if(/^(?:theme|strip_theme|font)$/.test(k))return typeof v==='string'&&/^[\w -]{1,48}$/.test(v);
  return /(?:opacity|radius)$|^animation$/.test(k)&&Number.isFinite(v)&&v>=0&&v<=100;
}
const sections=/^(?:groups|items|style|appearance|clock|icons|menu_icons|(?:secondary2?_)?(?:state_colors|thresholds))$/;
const skipField=k=>/action|service|command|payload|target|^data$|^entity/.test(k);
function visual(obj,nested=false,depth=0){
  const out={};
  if(!obj||typeof obj!=='object'||depth>9)return out;
  for(const [k,v] of Object.entries(obj)){
    if(skipField(k)||!/^[a-zA-Z0-9_-]+$/.test(k)||['__proto__','constructor','prototype'].includes(k))continue;
    if(visualField(k,v))out[k]=v;
    else if((sections.test(k)||nested)&&v&&typeof v==='object'){
      const child=visual(v,true,depth+1);
      if(Object.keys(child).length)out[k]=child;
    }
  }
  return out;
}
function restoreVisual(live,saved,nested=false){
  const copy=Array.isArray(live)?[...live]:{...live};
  for(const [key,value] of Object.entries(live)){
    if(skipField(key))continue;
    if(visualField(key,value))delete copy[key];
    else if((sections.test(key)||nested)&&value&&typeof value==='object')
      copy[key]=restoreVisual(value,saved?.[key],true);
  }
  for(const [key,value] of Object.entries(saved||{})){
    if(visualField(key,value))copy[key]=value;
    else if(!Object.hasOwn(live,key)&&['style','appearance','clock','icons','menu_icons'].includes(key))
      copy[key]=restoreVisual({},value,true);
  }
  return copy;
}
function pulseList(view){
  const result=[];
  function walk(node){
    if(PULSE.has(node.localName)){if(configOf(node)&&node.shadowRoot)result.push(node);return;}
    if(node.localName==='themepulse-card'||node.localName==='hui-media-control-card')return;
    for(const child of node.children)walk(child);
    if(node.shadowRoot)walk(node.shadowRoot);
  }
  const columns=view.shadowRoot?.querySelector('#columns')||view.querySelector('#columns');
  if(columns)walk(columns);
  return result;
}
// Type + stable structural signature disambiguates the HomePulse stacks after Masonry reflows.
function cardKey(card,cfg){
  let h=2166136261;
  const fields=(cfg.groups||[]).map(g=>(g.items||[]).map(i=>[i.kind,i.entity,i.name]));
  for(const c of JSON.stringify(fields))h=Math.imul(h^c.charCodeAt(0),16777619);
  return card.localName+'-'+(h>>>0).toString(36);
}
function iconCSS(p){
  if(!p?.icons)return '';
  const pixelRules=Object.entries(p.icons).map(([name,url])=>{
    const selector=['unknown','unavailable'].includes(name)?'[data-state='+name+']':
      ['on','off'].includes(name)?'[data-kind=light][data-state='+name+']':
      ['locked','unlocked'].includes(name)?'[data-kind=lock][data-state='+name+']':
      '[data-kind='+name+']:not([data-state=unknown],[data-state=unavailable])';
    const target='.tile'+selector+' .icon:has(ha-icon)';
    return `${target}{background:url("${url}") center/contain no-repeat!important}${target} ha-icon{opacity:0}`;
  }).join('');
  return `${pixelRules}
    .tile[data-kind=theme] .icon:has(ha-icon){background:${p.accent} url("${p.mark}") center/contain no-repeat}
    .tile[data-kind=theme] .icon:has(ha-icon) ha-icon{opacity:0}
    ${['61','62'].includes(p.id)?'.tile:not(.row):is([data-kind=lock],[data-kind=theme],[data-kind=alarm]) .icon{border-radius:17%;box-shadow:0 3px 4px #0005,inset 0 -3px #714220;background-color:'+p.accent+';color:#362513}':''}
    ${['64','66','68'].includes(p.id)?'.tile .icon{border-radius:50%;background-color:'+p.accent+'17}':''}
    ${Number(p.id)>=72?`.icon{image-rendering:pixelated}.tile[data-kind=theme] .icon{background:url("${p.mark}") center/contain no-repeat!important}
    .tile[data-kind=theme] .icon>*{opacity:0}`:''}
  `;
}
function clockCSS(p){
  if(!p)return '';
  return `.clock-location,.clock-location *{color:${p.alt}!important}.clock-time,.clock-date{color:${p.id==='72'?p.accent:p.ink}!important}
    ${Number(p.id)>=72?'.clock-time{display:inline-block;vertical-align:top;line-height:1;transform:scaleX(.78);font-family:ThemePulsePixel,monospace!important;letter-spacing:-.03em}':''}`;
}
function profileCSS(profile,type){
  const {surface,icons,clock}=cardDesign(type,profile);
  const home=type==='homepulse-card';
  return surfaceCSS(surface,type)+surfaceExtras(type,profile.mix,surface)+(home?iconCSS(icons)+clockCSS(clock):'');
}
function surfaceCSS(p,type){
  if(!p)return '';
  const retro=Number(p.id)>=72;
  const base=`
  ha-card,.compact,.panel,.ap{
    --paper:${p.panel}!important;--base:${p.panel}!important;--top:${p.bg}!important;
    --bg:${p.panel}!important;--surface:${p.panel}!important;--detail:${p.bg}!important;
    --fg:${p.ink}!important;--text:${p.ink}!important;--ink:${p.ink}!important;
    --gold:${p.accent}!important;--fill:${p.accent}!important;--accent:${p.accent}!important;
    --green:${p.ok}!important;--red:${p.bad}!important;--blue:${p.alt}!important;
    --light:${p.alt}!important;--warm:${p.accent}!important;--cold:${p.alt}!important;--rain:${p.alt}!important;
    --ep-top:${p.bg}!important;--ep-bottom:${p.panel}!important;--ep-fg:${p.ink}!important;
    --ep-battery:${p.ok}!important;--ep-grid:${p.alt}!important;--ep-panel:${p.panel}!important;
    --muted:color-mix(in srgb,${p.ink} 70%,${p.panel})!important;
    --dim:var(--muted)!important;--sub:var(--muted)!important;--ep-muted:var(--muted)!important;
  }
  ha-card{border-radius:${p.r}!important;color:${p.ink}!important;border-color:${p.alt.slice(0,7)}38!important}
  `;
  if(type==='homepulse-card')return base+`
    ha-card:not(:has(.clock-time)){background:linear-gradient(145deg,${p.bg},${p.panel})!important}
    .tile:not([data-kind=clock]){background:${p.tile||p.panel}!important;border-radius:${p.s}!important;
      border-color:${p.alt.slice(0,7)}26!important;box-shadow:inset 0 1px ${p.ink}0c}
    .name{color:${p.ink}!important}
    .slider{--rail:color-mix(in srgb,${p.ink} 15%,${p.panel})!important;--fill:${p.accent}!important;--thumb:${p.ink}!important}
    .tile[data-kind=light] .icon{color:${p.accent.slice(0,7)}!important}
    .tile[data-state=off] .icon{color:var(--dim)!important}
    .tile[data-kind=theme] .state{color:${p.accent}!important}
    ${['65','69'].includes(p.id)?'.tile:not(.row){box-shadow:inset 0 -2px '+p.accent+'87}':''}
    ${retro?`.tile:not(.row){box-shadow:inset 0 2px ${p.ink}33,inset 0 -4px #0005}
    .tile .slider{--track-radius:1px!important}
    .tile .slider::-webkit-slider-runnable-track{background:repeating-linear-gradient(90deg,transparent 0 6px,${p.panel} 6px 8px),linear-gradient(90deg,var(--fill) var(--progress),var(--rail) var(--progress))}
    ${p.id==='72'&&!p.override&&(!p.tile||p.tile.length===7)?'.tile:not(.row){background:linear-gradient(#59483c,#40372f)!important}':''}
    ${p.id==='75'?'.tile{box-shadow:inset 0 3px '+p.accent+'!important}':''}
    ${p.id==='76'?'.slider::-webkit-slider-thumb{border-radius:50%;background:#ff6b5c;width:16px}':''}`:''}
  `;
  if(type==='autopulse-card')return !p.sky?base:base+`.ap .stage{background:linear-gradient(90deg,${p.panel},transparent 60%),url("${p.sky}") center/cover!important}.ap .control{border-radius:${p.s}!important}`;
  if(type==='climatepulse-card')return base+`.panel,.compact{background:${p.panel}!important;color:${p.ink}!important}.stage{background:radial-gradient(ellipse at top,${p.alt.slice(0,7)}28,transparent 74%)}`;
  return base+`ha-card{background:linear-gradient(155deg,${p.bg},${p.panel})!important}`;
}
const defaultPack=()=>({version:1,active:'original',original:null,custom:[]});
function checkPack(p){
  const validSnapshot=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.entries(s).every(([k,v])=>
    /^[a-z]+pulse-card-[a-z0-9]+-\d+$/.test(k)&&sameReference(v,visual(v)));
  if(!p||p.version!==1||!Array.isArray(p.custom)||p.custom.length>64||JSON.stringify(p).length>480000||
    (p.original!==null&&!validSnapshot(p.original)))return false;
  const ids=new Set(['original','live',...PRESETS.map(p=>p.id)]);
  for(const t of p.custom){
    if(!t||!/^u[a-z0-9]+$/.test(t.id)||ids.has(t.id)||!profileName(t.name)||!validSnapshot(t.snapshot)||
       (t.mix!==undefined&&!validMix(t.mix))||
       !(t.base==='original'||PRESETS.some(x=>x.id===t.base))||
       !(t.colors===null||paletteKeys.every(k=>hex(t.colors?.[k]))))return false;
    ids.add(t.id);
  }
  return ids.has(p.active);
}
function resolveProfile(pack){
  const custom=pack.custom.find(t=>t.id===pack.active);
  const preset=PRESETS.find(t=>t.id===(custom?.base||pack.active));
  const paint=custom?.colors?{...(preset||PRESETS[0]),...Object.fromEntries(paletteKeys.map(k=>[k,custom.colors[k]]))}:preset;
  const mix=custom?.mix;
  const colors=custom?.colors?paint:null;
  return {paint:colors||presetFor(mix?.palette)||preset||presetFor(mix?.['homepulse-card']),base:preset,colors,mix,snapshot:custom?.snapshot??(pack.active==='original'?pack.original:null)};
}
class ThemeCatalog {
  constructor(view,ha){
    this.view=view;this.ha=ha;this.path=location.pathname;
    this.key='themepulse.themes.v1.'+this.path;
    this.pack=defaultPack();this.records=new Map();
    this.changed=()=>{clearTimeout(this.timer);this.timer=setTimeout(()=>this.apply(),120)};
    this.ready=this.load().catch(()=>{this.failed=true});
    this.observer=new MutationObserver(this.changed);
    this.observe();
    this.changed();
    this.initial=setTimeout(async()=>{
      await this.ready;
      if(this.closed||this.failed||this.busy||this.pack.original!==null||masonry(view).editing||
        !view.isConnected||!pulseList(view).some(c=>c.setThemePulseState))return;
      try{await this.update(()=>{})}catch{this.failed=true}
    },1500);
    this.onFocus=()=>{if(!view.isConnected)this.dispose();else if(!this.busy&&!openController?.panel.open)this.load().catch(()=>{this.failed=true})};
    window.addEventListener('focus',this.onFocus);
  }
  observe(){
    this.observer.disconnect();
    const root=this.view.shadowRoot||this.view;
    const watch=node=>{
      this.observer.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
      node.querySelectorAll('hui-vertical-stack-card,hui-horizontal-stack-card,hui-card').forEach(el=>{
        if(el.shadowRoot)watch(el.shadowRoot);
      });
    };
    watch(root);
  }
  async load(){
    const sequence=this.sequence=(this.sequence||0)+1;
    const value=await referenceRequest(this.ha,undefined,this.key);
    if(this.closed||this.busy||sequence!==this.sequence)return;
    if(value!=null&&!checkPack(value))throw Error('invalid');
    this.raw=value;this.pack=value??defaultPack();this.failed=false;
    this.apply();
  }
  scan(){
    const list=pulseList(this.view),seen={};
    for(const [card,record] of this.records)if(!list.includes(card)){
      this.reset(card,record);this.records.delete(card);
    }
    for(const card of list){
      const cfg=configOf(card),id=cardKey(card,cfg);
      const key=id+'-'+(seen[id]=(seen[id]||0)+1);
      const old=this.records.get(card);
      if(!old||old.last!==cfg)this.records.set(card,{key,live:cfg,last:cfg,sheet:old?.sheet});
    }
  }
  snapshot(live=false){
    this.scan();
    return Object.fromEntries([...this.records].map(([card,r])=>[r.key,visual(live?r.live:configOf(card))]));
  }
  reset(card,r){
    if(r.sheet)card.shadowRoot.adoptedStyleSheets=card.shadowRoot.adoptedStyleSheets.filter(s=>s!==r.sheet);
    r.sheet=null;r.css='';
    if(r.last!==r.live&&configOf(card)===r.last){card.setConfig(r.live);r.last=configOf(card)}
    card.setThemePulseState?.(false);
  }
  setBackdrop(value){
    const style=this.view.style;
    if(this.wall===value)return;
    if(this.wall&&style.backgroundImage===this.appliedWall){
      style.setProperty('background-image',this.previousWall,this.wallPriority);
    }
    this.wall=value;
    if(!value)return;
    this.previousWall=style.backgroundImage;
    this.wallPriority=style.getPropertyPriority('background-image');
    style.setProperty('background-image',value,'important');
    this.appliedWall=style.backgroundImage;
  }
  dispose(){
    this.setBackdrop('');
    clearTimeout(this.initial);
    this.closed=true;this.observer.disconnect();clearTimeout(this.timer);
    window.removeEventListener('focus',this.onFocus);
    for(const [c,r] of this.records)this.reset(c,r);
    this.records.clear();
  }
  apply(){
    if(this.closed)return;
    if(!this.view.isConnected||this.path!==location.pathname){this.dispose();return}
    this.observe();
    this.scan();
    const profile=resolveProfile(this.pack);
    const {snapshot}=profile;
    const editing=masonry(this.view).editing;
    this.setBackdrop(editing?'':backdrop(profile.mix));
    if(Number(cardDesign('homepulse-card',profile).clock?.id)>=72&&!this.pixelFont){
      this.pixelFont=new FontFace('ThemePulsePixel','url(data:font/ttf;base64,'+PIXEL_FONT+')');
      this.pixelFont.load().then(f=>document.fonts.add(f)).catch(()=>{});
    }
    for(const [card,r] of this.records){
      if(editing){this.reset(card,r);continue}
      const saved=snapshot?.[r.key];
      const next=saved?restoreVisual(r.live,saved):r.live;
      if(!sameReference(visual(next),visual(r.last))){
        card.setConfig(next);r.last=configOf(card);
      }
      const css=profileCSS(profile,card.localName);
      if(css&&!r.sheet){
        r.sheet=new CSSStyleSheet();
        card.shadowRoot.adoptedStyleSheets=[...card.shadowRoot.adoptedStyleSheets,r.sheet];
      }
      if(r.sheet&&r.css!==css){r.sheet.replaceSync(css);r.css=css}
      card.setThemePulseState?.(this.pack.active!=='original');
    }
  }
  async update(fn){
    if(this.busy||this.closed||this.failed)throw Error('busy');
    clearTimeout(this.initial);
    this.busy=true;
    try{
      const ha=this.ha;
      const latest=await referenceRequest(ha,undefined,this.key);
      if(this.closed||!sameReference(latest,this.raw))throw Error('conflict');
      const pack=structuredClone(this.pack);
      if(pack.original===null)pack.original=this.snapshot(true);
      fn(pack);
      if(!checkPack(pack))throw Error('invalid');
      await referenceRequest(ha,pack,this.key);
      if(!sameReference(pack,await referenceRequest(ha,undefined,this.key)))throw Error('verify');
      this.raw=this.pack=pack;
    }finally{this.busy=false}
  }
}
function catalogFor(anchor,ha){
  const {view}=masonry(anchor);
  if(!view||!ha?.callWS||!ha.user?.id)return;
  let cat=catalogs.get(view);
  if(!cat||cat.closed||cat.path!==location.pathname||cat.ha.user?.id!==ha.user.id){
    cat?.dispose();cat=new ThemeCatalog(view,ha);catalogs.set(view,cat);
  }else cat.ha=ha;
  selectorOwners.set(anchor,cat);
  return cat;
}
