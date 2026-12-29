// Style live layers in each Pulse component. Never replace controls or sensor targets.
function appSurface(p,type){
  const pixel=p.pixel;
  const {bg,panel,accent,alt,ink,s}=p;
  const tile=p.tile||panel;
  const edge=`inset 0 0 0 1px color-mix(in srgb,${alt} 26%,transparent)`;
  const trim=pixel?`${edge},inset 0 3px ${ink}14,inset 0 -3px #0004`:edge;
  const band=`linear-gradient(145deg,${bg},${panel})`;
  const accentText=`color-mix(in srgb,${accent} 75%,${ink})`;
  if(type==='trashpulse-card')return `
    ha-card{background:${bg}!important}
    section button:not(.custom-bg){--base:${tile}!important;--fg:${ink}!important;box-shadow:${trim}}
    ${p.icons&&!p.manualTrash?`
    section button>i,button.compact:has(>svg>text:nth-child(4))::after{
      background:url("${p.icons.bin}") center/contain no-repeat!important;mix-blend-mode:screen;pointer-events:none}
    section button>i>*{opacity:0}
    button.compact:has(>svg>text:nth-child(4)){position:relative}
    button.compact:has(>svg>text:nth-child(4))>svg{clip-path:inset(0 0 43% 0)}
    button.compact:has(>svg>text:nth-child(4))::after{content:"";position:absolute;inset:57% 0 1%}
    @media(prefers-reduced-motion:no-preference){
      @keyframes tpBin{50%{transform:translateY(-3%) rotate(4deg)}}
      button.live>i,button.compact.live::after{animation:tpBin 2s ease-in-out infinite}}
    `:''}
    section button small{color:${ink}}`;
  if(type==='weatherpulse-card')return `
    ha-card,.future{background:${band}!important;color:${ink}!important}
    .forecast button[data-day]{--tint:${panel}!important;background:linear-gradient(160deg,color-mix(in srgb,${alt} 11%,${tile}),${tile} 75%)!important;
      color:${ink}!important;box-shadow:${trim}!important;border-radius:${s}!important}
    .forecast button[data-day]:is(:focus-visible,[aria-pressed=true]){box-shadow:inset 0 0 0 2px ${accent}!important}
    .forecast .stamp,.forecast .stamp small{color:${ink}!important;opacity:1!important}
    .forecast .hi{color:${accentText}!important}.forecast :is(.lo,.rain){color:${alt}!important}
    .now{isolation:isolate;background:${bg}}
    ${p.sky?`.now{background:linear-gradient(90deg,${bg},transparent 65%),url("${p.sky}") center/cover!important}
    .now :is(.wp-sky,.live-hero){opacity:.14!important}`:''}
    .live-hero{filter:${pixel?'saturate(.55) contrast(1.25)':'saturate(.85)'};opacity:.84}
    .live-heading{background:linear-gradient(90deg,${bg} 0%,transparent 68%)!important;text-shadow:0 1px 3px #000}
    .now:has(.live-hero)::after{content:"";position:absolute;inset:0;pointer-events:none;
      background:${pixel?'repeating-linear-gradient(#0000 0 3px,#0002 3px 4px),':''}linear-gradient(0deg,${panel},transparent 30%,transparent 78%,color-mix(in srgb,${accent} 20%,transparent))}
    ${p.icons?weatherSprites(p):''}`;
  if(type==='autopulse-card')return `
    .ap{--battery:${accent}!important;--distance:${alt}!important;background:${band}!important}
    ${p.car?`
    .ap{--tp-car:url("${p.car}")}
    .ap :is(.free-stage,.stage):has(.vehicle){isolation:isolate;background:${bg}!important}
    .ap :is(.free-stage,.stage):has(.vehicle)::before{
      content:"";position:absolute;inset:0!important;z-index:-1;pointer-events:none;opacity:1!important;
      background:var(--tp-car) center 55%/cover no-repeat!important;image-rendering:${pixel?'pixelated':'auto'}}
    .ap:has(.vehicle) :is(.scene,.vista){display:none!important}
    .ap .vehicle{opacity:0!important}
    .ap:not(:has(.free-stage,.stage)) .vehicle{opacity:1!important;background:var(--tp-car) center/contain no-repeat}
    .ap .vehicle :is(img,.fallback){opacity:0!important}
    .ap .free-stage .free-object:not(.free-car){text-shadow:0 1px 4px #000,0 0 6px #000}
    @media(prefers-reduced-motion:no-preference){
      @keyframes tpDrive{50%{filter:brightness(1.14) saturate(1.12)}}
      .ap:not(.still) :is(.free-stage,.stage):has(.vehicle)::before{animation:tpDrive ${p.motion==='beat'?'2s':'6s'} ${pixel?'steps(4)':'ease-in-out'} infinite}}`:''}
    .ap .control{background:${tile}!important;box-shadow:${trim}!important;color:${ink}!important;border-radius:${s}!important}
    .ap .control.on{background:color-mix(in srgb,${accent} 14%,${tile})!important;color:${accentText}!important}
    .ap .control .ic,.ap .charge .ico{color:${alt}!important}
    .ap .control.on .ic{color:${accent}!important}
    ${pixel?`    .ap .track{border-radius:1px!important;mask:repeating-linear-gradient(90deg,#000 0 8px,transparent 8px 10px)}`:''}`;
  if(type==='climatepulse-card')return `
    .panel,.compact{--wet:${alt}!important;--tone:${accent}!important;background:${band}!important;color:${ink}!important}
    .panel .stage{background:radial-gradient(ellipse at 50% 65%,color-mix(in srgb,${alt} 20%,transparent),transparent 65%),${panel}!important}
    ${p.icons?`.panel .stage:has(svg[viewBox="0 0 600 215"]){background:${panel} url("${p.icons.pump}") center top/auto 80% no-repeat!important;background-blend-mode:screen!important}
    .panel .stage svg[viewBox="0 0 600 215"]>:not(defs,.flow,.glow,.beam,.rings,.drops){opacity:0!important}
    @media(prefers-reduced-motion:no-preference){
      @keyframes tpAir{from{background-position-y:0}to{background-position-y:18px}}
      .panel .stage.active:not([data-motion=still]):has(svg[viewBox="0 0 600 215"])::after{
        content:"";position:absolute;inset:65% 30% 0;pointer-events:none;
        background:repeating-linear-gradient(transparent 0 13px,${alt} 18px);mask:radial-gradient(ellipse,#0008,transparent 71%);
        animation:tpAir var(--speed,1.5s) linear infinite}}`:''}
    .panel .body>header,.panel .dropsBar,.panel .sensors{background:${bg}!important}
    .panel :is(.unit,.key,.drop,.room){background:${tile}!important;box-shadow:${trim}!important;border-radius:${s}!important}
    .panel .drop,.panel .room :is(.name,.hot){color:${ink}!important}
    .panel .room :is(.wet,.pic),.panel .drop ha-icon{color:${alt}!important}
    .panel .room .wave{filter:saturate(.45);background:color-mix(in srgb,${alt} 26%,transparent)!important}
    .panel .stage [id^=body] stop:nth-child(odd){stop-color:${alt}!important}
    .panel .stage [id^=body] stop:nth-child(even){stop-color:${ink}!important}
    ${pixel?'.panel .stage svg{shape-rendering:crispEdges}.panel .stage .glow{filter:none}.panel .stage .rotor{color:'+accent+'}':''}`;
  if(type==='ecopulse-card')return `
    ha-card{background:${band}!important;--ep-panel-border:color-mix(in srgb,${alt} 33%,transparent)!important}
    .tp-art{pointer-events:none;mix-blend-mode:screen}
    g[data-icon]:has(>.tp-art.ready)>:is(path,rect,circle,polygon,ellipse){opacity:0!important}
    g[data-icon]:has(>.tp-art.ready)>text{paint-order:stroke;stroke:#040710;stroke-width:3px;fill:white}
    .stage .panel-bg{fill:${tile}!important;rx:${s}}
    .stat-group{background:${tile}!important;box-shadow:${trim};border-radius:${s}!important}
    .stat-head.solar,.stat-value.solar{color:${accent}!important}
    .stage [data-reading=solarPower]{fill:${accent}!important}
    .stage [data-icon=solar] path{stroke:${accent}!important}
    .stage [data-icon=solar] path:first-child,.stage [data-icon=house] path:first-child{fill:${panel}!important}
    .stage [data-icon=house] path:first-child{stroke:${ink}!important}
    .stage [data-icon=house] rect{fill:${accent}!important}
    .stage [data-icon=grid]{stroke:${alt}!important}
    .stage [data-icon=battery] rect:first-of-type{fill:${bg}!important;stroke:${alt}!important}
    .stage .flow-active[data-flow=grid]{stroke:${alt}!important}
    .stage .flow-active[data-flow=solar]{stroke:${accent}!important}
    .stage .flow-active[data-flow=home]{stroke:${p.ok}!important}
    ${pixel?'.stage [data-icon]{filter:none;shape-rendering:crispEdges}.stage .flow-active{stroke-linecap:butt;stroke-dasharray:8 10}.stage [data-icon=battery] rect{rx:0}':''}`;
  return '';
}
// Preserve unsupported forecasts and the live animated skyline. Only switch
// pictograms where the forecast has a matching, unambiguous condition.
function weatherSprites(p){
  return [['Skyet|Cloudy','cloud'],['Solskin|Sunny','sun'],['Regn|Rain','rain']].map(([labels,role])=>{
    const target=labels.split('|').map(v=>`button[data-day][aria-label*=" ${v} "]`).join(',');
    return `:is(${target}) .wp-icon{background:url("${p.icons[role]}") center/contain no-repeat;mix-blend-mode:screen}
      :is(${target}) .wp-icon>*{opacity:0!important}
      @media(prefers-reduced-motion:no-preference){
        @keyframes tpForecast{50%{transform:translateY(-4%)}}
        :is(${target}) .wp-icon{animation:tpForecast ${role==='rain'?1.8:4}s ease-in-out infinite}}`;
  }).join('');
}

// Only decorate SVG groups. Keep EcoPulse's click targets, readings and flow logic.
const ecoArt=new WeakMap();
function syncEco(card,p){
  if(card.localName!=='ecopulse-card')return;
  const root=card.shadowRoot,old=ecoArt.get(card);
  if(old?.icons===p?.icons)return;
  old?.observer.disconnect();
  root.querySelectorAll('image.tp-art').forEach(el=>el.remove());
  ecoArt.delete(card);
  if(!p?.icons)return;
  const boxes={solar:[0,-15,74,54],grid:[-7,0,44,52],battery:[-2,-2,92,92],house:[-28,-24,56,56]};
  function draw(){
    for(const [role,box] of Object.entries(boxes)){
      const group=root.querySelector(`g[data-icon="${role}"]`);
      if(!group||group.querySelector('.tp-art'))continue;
      const image=document.createElementNS('http://www.w3.org/2000/svg','image');
      image.classList.add('tp-art');
      ['x','y','width','height'].forEach((key,i)=>image.setAttribute(key,box[i]));
      image.onload=()=>image.classList.add('ready');
      image.setAttribute('href',p.icons[role]);
      group.prepend(image);
    }
  }
  const observer=new MutationObserver(draw);
  observer.observe(root,{childList:true,subtree:true});
  ecoArt.set(card,{icons:p.icons,observer});
  draw();
}
