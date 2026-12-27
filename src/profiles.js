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
  if(k==='theme'&&safeTrashName(v))return true;
  if(/^(?:theme|strip_theme|font)$/.test(k))return typeof v==='string'&&/^[\wæøåÆØÅ -]{1,48}$/.test(v);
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
    if(node.localName==='flappulse-card'||node.localName==='themepulse-card'||node.localName==='hui-media-control-card')return;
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
function clockCSS(p){
  if(!p)return '';
  return `.clock-location,.clock-location *{color:${p.alt}!important}.clock-time,.clock-date{color:${p.id==='72'?p.accent:p.ink}!important}
    ${Number(p.id)>=72?'.clock-time{display:inline-block;vertical-align:top;line-height:1;transform:scaleX(.78);font-family:ThemePulsePixel,monospace!important;letter-spacing:-.03em}':''}`;
}
function profileCSS(profile,type,cfg){
  const {surface,icons,clock}=cardDesign(type,profile);
  const home=type==='homepulse-card';
  return surfaceCSS(surface,type)+surfaceExtras(type,profile.mix,surface)+(home?iconCSS(icons,cfg)+clockCSS(clock):'');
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
    .tile:not(.row) .labels .name{font-size:min(var(--name),max(11px,17cqi))}
    .tile:not(.row) .labels .state{font-size:min(var(--second),max(10px,16cqi))}
    .tile[data-kind=clock]{box-shadow:none!important;border-color:transparent!important;background:transparent!important}
    .tile[data-kind=light] .state,.tile[data-kind=volume] .state{color:${p.ink}!important}
    .tile[data-kind=light][data-state=on] .state{color:${p.accent}!important}
    .tile:is([data-state=unknown],[data-state=unavailable]) .state{color:${p.bad}!important}
    .slider{--rail:color-mix(in srgb,${p.ink} 15%,${p.panel})!important;--fill:${p.accent}!important;--thumb:${p.ink}!important}
    .tile[data-kind=light] .icon{color:${p.accent.slice(0,7)}!important}
    .tile[data-state=off] .icon{color:var(--dim)!important}
    .tile[data-kind=theme] .state{color:${p.accent}!important}
    ${['65','69'].includes(p.id)?'.tile:not(.row){box-shadow:inset 0 -2px '+p.accent+'87}':''}
    ${retro?`.tile:not(.row,[data-kind=clock]){box-shadow:inset 0 2px ${p.ink}33,inset 0 -4px #0005}
    .tile .slider{--track-radius:1px!important}
    .tile .slider::-webkit-slider-runnable-track{background:repeating-linear-gradient(90deg,transparent 0 6px,${p.panel} 6px 8px),linear-gradient(90deg,var(--fill) var(--progress),var(--rail) var(--progress))}
    ${p.id==='72'&&!p.override&&(!p.tile||p.tile.length===7)?'.tile:not(.row,[data-kind=clock]){background:linear-gradient(#59483c,#40372f)!important}':''}
    ${p.id==='75'?'.tile:not([data-kind=clock]){box-shadow:inset 0 3px '+p.accent+'!important}':''}
    ${p.id==='76'?'.slider::-webkit-slider-thumb{border-radius:50%;background:#ff6b5c;width:16px}':''}`:''}
  `;
  return base+appSurface(p,type);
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
  return {paint:colors||presetFor(mix?.palette)||preset||presetFor(mix?.['homepulse-card']),base:preset,colors,mix,snapshot:custom?.snapshot};
}
// A Masonry rebuild can replace the whole view while its selection is saving.
// The replacement must wait for the same user's pending write before loading.
const editResets=new Map();
function livePack(value){
  if(value==null)return defaultPack();
  if(!checkPack(value))throw Error('invalid');
  // v1.3 stored a frozen Original and used "live" for the current dashboard.
  return {...value,active:value.active==='live'?'original':value.active,original:null};
}
class ThemeCatalog {
  constructor(view,ha){
    this.view=view;this.ha=ha;this.path=location.pathname;
    this.key='themepulse.themes.v1.'+this.path;
    this.pack=defaultPack();this.records=new Map();
    this.motion=new MotionClock();
    this.preview=new EditorPreview(view);
    this.scope=JSON.stringify([ha.user.id,this.key]);
    this.editing=false;
    this.changed=()=>{
      if(this.checkEditing())return;
      clearTimeout(this.timer);
      this.timer=setTimeout(()=>this.apply(),120);
    };
    this.observer=new MutationObserver(this.changed);
    this.observe();
    this.ready=this.load().catch(()=>{this.failed=true});
    this.changed();
    // Some HA versions only update a JS property when toggling edit mode.
    this.watchEdit=setInterval(()=>{
      if(!view.isConnected||this.path!==location.pathname)this.dispose();
      else if(this.editing||this.busy||this.pack.active!=='original'||view.lovelace?.editMode||view._lovelace?.editMode)this.checkEditing();
    },300);
    this.onFocus=()=>{if(!view.isConnected)this.dispose();else if(!this.busy&&!openController?.panel.open)this.load().catch(()=>{this.failed=true})};
    window.addEventListener('focus',this.onFocus);
  }
  isEditing(){
    return masonry(this.view).editing||!!this.view._lovelace?.editMode||
      this.view.hasAttribute('edit-mode')||[...this.records.keys()].some(c=>c.isConnected&&c.editMode===true);
  }
  checkEditing(){
    if(this.closed||this.editing===this.isEditing())return false;
    this.apply();
    return true;
  }
  selectOriginal(){
    this.pack={...this.pack,active:'original'};
    if(editResets.has(this.scope))return;
    this.sequence++;
    const {scope,ha,key}=this;
    const save=async()=>{
      if(this.writing)await this.writing.catch(()=>{});
      // Read the latest list so an edit never republishes a stale local copy.
      let current=await referenceRequest(ha,undefined,key);
      const next=livePack(current);
      if(next.active!=='original'){
        next.active='original';
        await referenceRequest(ha,next,key);
        const stored=await referenceRequest(ha,undefined,key);
        if(!sameReference(stored,next))throw Error('verify');
        current=stored;
      }
      this.raw=current;
      this.pack=next;
      this.failed=false;
    };
    const pending=save().catch(()=>{this.failed=true;this.retryOriginal=true})
      .finally(()=>editResets.delete(scope));
    editResets.set(scope,pending);
  }
  observe(){
    this.observer.disconnect();
    const root=this.view.shadowRoot||this.view;
    const watch=node=>{
      this.observer.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:['class','edit-mode']});
      node.querySelectorAll('hui-vertical-stack-card,hui-horizontal-stack-card,hui-card').forEach(el=>{
        if(el.shadowRoot)watch(el.shadowRoot);
      });
    };
    watch(root);
    if(root!==this.view)this.observer.observe(this.view,{attributes:true,attributeFilter:['edit-mode']});
    for(const card of this.records.keys()){
      const surface=card.shadowRoot.querySelector('ha-card');
      if(surface)this.observer.observe(surface,{attributes:true,attributeFilter:['class']});
    }
  }
  async load(){
    const sequence=this.sequence=(this.sequence||0)+1;
    if(this.retryOriginal){
      this.retryOriginal=false;
      this.selectOriginal();
    }
    await editResets.get(this.scope);
    if(this.retryOriginal)throw Error('offline');
    const value=await referenceRequest(this.ha,undefined,this.key);
    if(this.closed||this.busy||sequence!==this.sequence)return;
    if(editResets.has(this.scope))return;
    this.pack=livePack(value);this.raw=value;this.failed=false;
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
  snapshot(){
    this.scan();
    return Object.fromEntries([...this.records].map(([card,r])=>[r.key,visual(configOf(card))]));
  }
  reset(card,r){
    if(r.sheet)card.shadowRoot.adoptedStyleSheets=card.shadowRoot.adoptedStyleSheets.filter(s=>s!==r.sheet);
    r.sheet=null;r.css='';r.pack=null;
    if(r.last!==r.live&&configOf(card)===r.last){card.setConfig(r.live);r.live=r.last=configOf(card)}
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
    clearInterval(this.watchEdit);
    this.closed=true;this.observer.disconnect();clearTimeout(this.timer);
    window.removeEventListener('focus',this.onFocus);
    for(const [c,r] of this.records)this.reset(c,r);
    this.motion.dispose();
    this.preview.stop();
    this.records.clear();
  }
  apply(){
    if(this.closed)return;
    if(!this.view.isConnected||this.path!==location.pathname){this.dispose();return}
    this.scan();
    this.motion.sync(this.records);
    this.observe();
    const wasEditing=this.editing;
    this.editing=this.isEditing();
    if(this.editing&&(!wasEditing||this.pack.active!=='original'))this.selectOriginal();
    const profile=resolveProfile(this.pack);
    const {snapshot}=profile;
    const editing=this.editing;
    this.setBackdrop(editing?'':profile.mix?backdrop(profile.mix):
      profile.paint?'linear-gradient(150deg,'+profile.paint.bg+','+profile.paint.panel+')':'');
    if(Number(cardDesign('homepulse-card',profile).clock?.id)>=72&&!this.pixelFont){
      this.pixelFont=new FontFace('ThemePulsePixel','url(data:font/ttf;base64,'+PIXEL_FONT+')');
      this.pixelFont.load().then(f=>document.fonts.add(f)).catch(()=>{});
    }
    for(const [card,r] of this.records){
      if(editing||this.pack.active==='original'){this.reset(card,r);continue}
      const saved=profile.mix?.[card.localName]==='original'?null:snapshot?.[r.key];
      let next=saved?restoreVisual(r.live,saved):r.live;
      const design=card.localName==='trashpulse-card'?resolveTrash(profile.mix?.trashDesign):null;
      if(card.localName==='trashpulse-card'&&profile.mix?.[card.localName]!=='original'&&design&&trashDesigns().includes(design)){
        next={...next,theme:design};
      }
      if(!sameReference(visual(next),visual(r.last))){
        card.setConfig(next);r.last=configOf(card);
      }
      const css=r.pack===this.pack&&r.css!==undefined?r.css:profileCSS(profile,card.localName,configOf(card));
      r.pack=this.pack;
      if(css&&!r.sheet){
        r.sheet=new CSSStyleSheet();
        card.shadowRoot.adoptedStyleSheets=[...card.shadowRoot.adoptedStyleSheets,r.sheet];
      }
      if(r.sheet&&r.css!==css){r.sheet.replaceSync(css);r.css=css}
      card.setThemePulseState?.(this.pack.active!=='original');
    }
    if(editing)this.preview.start();else this.preview.stop();
  }
  async update(fn){
    await editResets.get(this.scope);
    if(this.busy||this.closed||this.failed||this.isEditing())throw Error('busy');
    this.busy=true;
    try{
      const ha=this.ha;
      const latest=await referenceRequest(ha,undefined,this.key);
      if(this.closed||!sameReference(latest,this.raw))throw Error('conflict');
      const pack=structuredClone(this.pack);
      fn(pack);
      if(!checkPack(pack))throw Error('invalid');
      if(this.isEditing())throw Error('busy');
      this.writing=referenceRequest(ha,pack,this.key);
      await this.writing;
      if(this.isEditing()||editResets.has(this.scope)){this.selectOriginal();return}
      if(!sameReference(pack,await referenceRequest(ha,undefined,this.key)))throw Error('verify');
      if(this.isEditing()||editResets.has(this.scope)){this.selectOriginal();return}
      this.raw=this.pack=pack;
    }finally{this.busy=false;this.writing=null}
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

