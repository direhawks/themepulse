// A mix only contains preset IDs and presentation values. No CSS from storage.
const fallbackTrashDesigns=["Terrarium", "Paper Peaks", "Moon Pool", "City Grid", "Prism", "Botanical", "Tide Chart", "Nordic Clay", "Signal Ring", "Parcel Lab", "Rail Station", "Arcade Alley", "Enamel Sign", "Vinyl Club", "Polaroid", "Workshop", "Nixie Tube", "Post Office", "Space Age", "Luggage Tag", "Launch Pad", "Curious Fox", "Harbour Crane", "Jack in the Box", "Night Train", "Sorting Robot", "Magic Hat", "Garden Swing", "Deep Dive", "Balloon Ride", "Morgenruten", "Byruten", "Klaptavlen", "Svævebanen", "Baglæsseren", "Fraktionsbåndet", "Varevognen", "Tipladet"];
const retiredTrash={"Kerbside": "Baglæsseren", "Night Loader": "Byruten", "Dockside": "Svævebanen", "Paper Press": "Klaptavlen", "Bottle Line": "Fraktionsbåndet", "Urban Sweeper": "Varevognen", "Timber Yard": "Varevognen", "Skip Express": "Tipladet", "Canal Cleanup": "Morgenruten", "Depot Shift": "Byruten"};
const mixKeys=[...PULSE.keys(),'icons','clock','palette','wall'];
const opacityKeys=['wallOpacity','cardOpacity','tileOpacity','accentOpacity','detailOpacity'];
const presetFor=id=>PRESETS.find(p=>p.id===id);
// Discover designs at use time, including cards loaded after ThemePulse.
const safeTrashName=name=>typeof name==='string'&&name.trim()===name&&/^[\p{L}\p{M}\p{N} ._&()+-]{1,64}$/u.test(name);
function trashDesigns(){
  const names=customElements.get('trashpulse-card')?.themeNames;
  const valid=Array.isArray(names)?names.filter(n=>safeTrashName(n)&&n!=='follow'):[];
  return valid.length?[...new Set(valid)]:fallbackTrashDesigns;
}
function resolveTrash(name){
  const card=customElements.get('trashpulse-card');
  if(typeof card?.resolveTheme==='function')return card.resolveTheme(name);
  return Object.hasOwn(retiredTrash,name)?retiredTrash[name]:name;
}
function defaultMix(){
  return {...Object.fromEntries(mixKeys.map(k=>[k,'follow'])),trashDesign:'follow',wall:'original',wallColor:'#182635',
    ...Object.fromEntries(opacityKeys.map(k=>[k,100]))};
}
function validMix(m){
  return m&&shape(m,Object.keys(defaultMix()))&&hex(m.wallColor)&&
    opacityKeys.every(k=>Number.isInteger(m[k])&&m[k]>=0&&m[k]<=100)&&
    (m.trashDesign===undefined||m.trashDesign==='follow'||safeTrashName(m.trashDesign))&&
    mixKeys.every(k=>(k==='trashpulse-card'&&m[k]===undefined)||presetFor(m[k])||(k==='wall'?['custom','original']:['original','follow']).includes(m[k]));
}
const alpha=(hexColor,n)=>n===100?hexColor:hexColor+Math.round(255*n/100).toString(16).padStart(2,'0');
function backdrop(m){
  if(!m||m.wall==='original')return '';
  const src=presetFor(m.wall);
  return src?`linear-gradient(145deg,${alpha(src.bg,m.wallOpacity)},${alpha(src.panel,m.wallOpacity)})`:
    `linear-gradient(${alpha(m.wallColor,m.wallOpacity)},${alpha(m.wallColor,m.wallOpacity)})`;
}
function cardDesign(type,profile){
  const {paint,mix:m}=profile;
  if(!m)return {surface:paint,icons:paint,clock:paint};
  const source=m[type]??'follow';
  const base=source==='follow'?profile.base:presetFor(source);
  const palette=profile.colors||presetFor(m.palette);
  const tint=palette||base;
  const surface=source==='original'||!tint?null:{
    ...(base||{id:'',s:'var(--radius,10px)',r:'var(--ha-card-border-radius,12px)'}),
    ...Object.fromEntries([...paletteKeys,'bad','ok'].map(k=>[k,tint[k]])),
    bg:alpha(tint.bg,m.cardOpacity),panel:alpha(tint.panel,m.cardOpacity),
    manualTrash:!!m.trashDesign&&m.trashDesign!=='follow',
    tile:alpha(tint.tile||tint.panel,m.tileOpacity),accent:alpha(tint.accent,m.accentOpacity),
    alt:alpha(tint.alt,m.detailOpacity),override:!!palette
  };
  const pick=k=>m[k]==='follow'?(base||surface):presetFor(m[k]);
  return {surface,icons:pick('icons'),clock:m.clock==='follow'?surface:pick('clock')};
}
function surfaceExtras(type,m,s){
  if(!m||m[type]==='original')return '';
  const fade=(color,n)=>`color-mix(in srgb,${color} ${n}%,transparent)`;
  let css='';
  if(!s&&m.cardOpacity!==100){
    const fill=color=>fade(color,m.cardOpacity);
    const gradient=(a,b)=>`linear-gradient(145deg,${fill(a)},${fill(b)})`;
    const background={
      'homepulse-card':['ha-card:not(:has(.clock-time))',gradient('var(--top)','var(--base)')],
      'autopulse-card':['.ap',fill('var(--bg)')],
      'weatherpulse-card':['ha-card',fill('var(--paper)')],
      'ecopulse-card':['ha-card',gradient('var(--ep-top)','var(--ep-bottom)')],
      'climatepulse-card':['.panel,.compact',fill('var(--base,var(--bg,#202226))')]
    }[type];
    if(background)css+=`${background[0]}{background:${background[1]}!important}`;
  }
  if(!s&&type==='homepulse-card'){
    if(m.tileOpacity!==100)css+=`.tile:not([data-kind=clock]){background:${fade('var(--tile-fill)',m.tileOpacity)}!important}`;
    if(m.accentOpacity!==100)css+=`.slider{--fill:${fade('var(--gold)',m.accentOpacity)}!important}`;
    if(m.detailOpacity!==100)css+=`.clock-location{color:${fade('var(--location-color,var(--dim))',m.detailOpacity)}!important}`;
  }
  if(m.tileOpacity!==100){
    const tile=s?.tile||fade('var(--surface,var(--bg,#232830))',m.tileOpacity);
    if(type==='climatepulse-card')css+=`.compact .body>header,.compact .dropsBar{background:${tile}!important}`;
    if(type==='autopulse-card')css+=`.ap .control{background-color:${tile}!important}`;
    if(type==='ecopulse-card')css+=`ha-card .stat-group{background:${tile}!important}`;
  }
  return css;
}

