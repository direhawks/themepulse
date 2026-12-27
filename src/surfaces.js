// Style live layers in each Pulse component. Never replace controls or sensor targets.
function appSurface(p,type){
  const pixel=Number(p.id)>=72;
  const {bg,panel,accent,alt,ink,s}=p;
  const tile=p.tile||panel;
  const edge=`inset 0 0 0 1px color-mix(in srgb,${alt} 26%,transparent)`;
  const trim=pixel?`${edge},inset 0 3px ${ink}14,inset 0 -3px #0004`:edge;
  const band=`linear-gradient(145deg,${bg},${panel})`;
  const accentText=`color-mix(in srgb,${accent} 75%,${ink})`;
  if(type==='trashpulse-card')return `
    ha-card{background:${bg}!important}
    section button:not(.custom-bg){--base:${tile}!important;--fg:${ink}!important;box-shadow:${trim}}
    section button small{color:${ink}}`;
  if(type==='weatherpulse-card')return `
    ha-card,.future{background:${band}!important;color:${ink}!important}
    .forecast button[data-day]{--tint:${panel}!important;background:linear-gradient(160deg,color-mix(in srgb,${alt} 11%,${tile}),${tile} 75%)!important;
      color:${ink}!important;box-shadow:${trim}!important;border-radius:${s}!important}
    .forecast button[data-day]:is(:focus-visible,[aria-pressed=true]){box-shadow:inset 0 0 0 2px ${accent}!important}
    .forecast .stamp,.forecast .stamp small{color:${ink}!important;opacity:1!important}
    .forecast .hi{color:${accentText}!important}.forecast :is(.lo,.rain){color:${alt}!important}
    .now{isolation:isolate;background:${bg}}
    .live-hero{filter:${pixel?'saturate(.55) contrast(1.25)':'saturate(.85)'};opacity:.84}
    .live-heading{background:linear-gradient(90deg,${bg} 0%,transparent 68%)!important;text-shadow:0 1px 3px #000}
    .now:has(.live-hero)::after{content:"";position:absolute;inset:0;pointer-events:none;
      background:${pixel?'repeating-linear-gradient(#0000 0 3px,#0002 3px 4px),':''}linear-gradient(0deg,${panel},transparent 30%,transparent 78%,color-mix(in srgb,${accent} 20%,transparent))}
    ${pixel?weatherSprites(p)+'.forecast .wp-icon{filter:contrast(1.35) drop-shadow(2px 2px 0 #0005)}':''}`;
  if(type==='autopulse-card')return `
    .ap{--battery:${accent}!important;--distance:${alt}!important;background:${band}!important}
    ${p.sky?`.ap .panel:has(.scene){background:linear-gradient(90deg,${panel},transparent 88%),url("${p.sky}") center/cover!important}
    .ap .panel>.scene{opacity:0!important}
    .ap .schematic:has(.scene){background:linear-gradient(90deg,${panel},transparent 88%),url("${p.sky}") center/cover!important}.ap .schematic>.scene{opacity:0!important}`:''}
    .ap .control{background:${tile}!important;box-shadow:${trim}!important;color:${ink}!important;border-radius:${s}!important}
    .ap .control.on{background:color-mix(in srgb,${accent} 14%,${tile})!important;color:${accentText}!important}
    .ap .control .ic,.ap .charge .ico{color:${alt}!important}
    .ap .control.on .ic{color:${accent}!important}
    ${pixel?`.vehicle:has(img){background:url("${p.icons.vehicle}") center/contain no-repeat;image-rendering:pixelated}
    .vehicle img{opacity:0}
    .ap .track{border-radius:1px!important;mask:repeating-linear-gradient(90deg,#000 0 8px,transparent 8px 10px)}`:''}`;
  if(type==='climatepulse-card')return `
    .panel,.compact{--wet:${alt}!important;--tone:${accent}!important;background:${band}!important;color:${ink}!important}
    .panel .stage{background:radial-gradient(ellipse at 50% 65%,color-mix(in srgb,${alt} 20%,transparent),transparent 65%),${panel}!important}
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
  const sun='M7 0h2v2H7zM3 2h2v2H3zM11 2h2v2h-2zM5 4h6v2h2v5h-2v2H5v-2H3V6h2zM0 7h2v2H0zM14 7h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM7 14h2v2H7z';
  const cloud='M1 7h2V5h2V3h5v2h2v1h2v2h1v3H1z';
  const data=[
    ['Skyet|Cloudy',cloud,'M2 10h12v2H2z'],
    ['Let skyet|Partly cloudy','M1 8h3V6h5v2h4v4H1z','M8 1h5v2h2v5h-2V6h-3V4H8z'],
    ['Solskin|Sunny','',sun],
    ['Regn|Rain',cloud,'M3 12h1v3H3zM7 12h1v3H7zM11 12h1v3h-1z'],
    ['Tåge|Fog',cloud,'M2 12h9v1H2zM5 14h9v1H5z'],
    ['Sne|Snow',cloud,'M3 12h2v2H3zM8 13h2v2H8zM12 12h2v2h-2z']
  ];
  return data.map(([labels,path,detail])=>{
    const target=labels.split('|').map(v=>`button[data-day][aria-label*=" ${v} "]`).join(',');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="${p.ink}" d="${path}"/><path fill="${path?p.alt:p.accent}" d="${detail}"/></svg>`;
    return `:is(${target}) .wp-icon{background:url("data:image/svg+xml;base64,${btoa(svg)}") center/85% no-repeat}
      :is(${target}) .wp-icon>*{opacity:0!important}`;
  }).join('');
}

