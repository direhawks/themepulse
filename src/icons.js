// Match controls by kind and common labels or icon hints, never by position or entity ID.
const roleHints=[
  ['waste0',/rest.*mad|organic|bioaffald/],['waste1',/plast/],['waste2',/papir|paper|cardboard/],
  ['waste3',/metal|glas/],['alarm',/alarm|siren/],['pc',/gamer|gaming|desktop|computer/],
  ['monitor',/monitor/],['tv',/smart.?tv|television/],['radiator',/radiator/],
  ['fridge',/koeleskab|køleskab|fridge/],['wordpress',/wordpress/],['restore',/\bovm\b|restore/],
  ['bar',/barskilt|cocktail/],['moon',/måne|maane|moon/],['fan',/udluftning|ventilation|fan/],
  ['album',/music.?assistant|record-player/],['tape',/cassette|90.s/],['headset',/headphone|throwback/],
  ['music',/mix|music|playlist/]
];
const lightHints=[
  ['strip',/strip|flex/],['kitchen',/køkken|koekken|kitchen|faucet/],['sofa',/sofa|stue-on/],
  ['bed',/seng|bed/],['garden',/have|terrasse|garden|patio/],['bath',/bad|bath/],
  ['door',/entr|skur|door/],['pendant',/bord|pendel|pendant|loft/]
];
function iconRole(i){
  if(i.kind==='clock')return;
  if(i.kind==='theme'||i.kind==='lock'||Object.hasOwn(SYMBOLS,i.kind)&&i.kind!=='light')return i.kind;
  const hints=[i.name,i.icon,...(Array.isArray(i.style?.state_colors)?i.style.state_colors:[]).map(r=>r?.icon_source)]
    .filter(x=>typeof x==='string'&&x.length<180).join(' ').toLowerCase();
  const match=(i.kind==='light'?lightHints:roleHints).find(([,re])=>re.test(hints));
  return match?.[0]||({power:'monitor',ping:'restore',light:'light'})[i.kind];
}
function symbol(p,role){
  const media=p.icons[role==='light'?'on':role];
  if(media)return media;
  if(role==='theme')return p.mark;
  const stroke=['61','62'].includes(p.id)?'#422c19':p.accent;
  const path=SYMBOLS[role];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="${stroke}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${p.id==='67'?1.5:2}"/></svg>`;
  return 'data:image/svg+xml;base64,'+btoa(svg);
}
function iconCSS(p,cfg){
  if(!p?.icons||!cfg?.groups)return '';
  const retro=Number(p.id)>=72,keycap=['61','62'].includes(p.id),round=['64','66','68'].includes(p.id);
  const byRole=new Map();
  cfg.groups.forEach((g,gi)=>g.items.forEach((i,ii)=>{
    const role=iconRole(i);
    if(!role)return;
    if(!byRole.has(role))byRole.set(role,[]);
    byRole.get(role).push(`[data-item="${gi}:${ii}"]`);
  }));
  const rules=[];
  const unbound=[];
  cfg.groups.forEach((g,gi)=>g.items.forEach((i,ii)=>{
    if(!i.entity)unbound.push(`[data-item="${gi}:${ii}"]`);
  }));
  const set=(selector,role)=>rules.push(`${selector}{--tp-art:url("${symbol(p,role)}")}`);
  const targets=[];
  for(const [role,items] of byRole){
    const sel=`:is(${items.join(',')}) .icon`;
    targets.push(sel);
    if(role!=='lock')set(sel,role);
    else for(const state of ['locked','unlocked'])set(`[data-kind=lock][data-state=${state}] .icon`,state);
  }
  for(const state of ['unknown','unavailable']){
    const sel=`[data-state=${state}] .control${unbound.length?":not("+unbound.join(",")+")":""} .icon`;
    targets.push(sel);set(sel,state);
  }
  // Restrict lock replacements to states with an unambiguous representation.
  const art=`.tile:not([data-kind=lock]) :is(${targets.join(',')}),.tile[data-kind=lock]:is([data-state=locked],[data-state=unlocked],[data-state=unknown],[data-state=unavailable]) .icon`;
  const badge=(selector,content,bg)=>`${selector} .icon::after{content:"${content}";position:absolute;right:-5%;bottom:0;display:grid;place-items:center;min-width:53%;height:53%;font:900 calc(var(--size)*.42)/1 sans-serif;background:${bg};color:#101820;border-radius:${retro?'1px':'50%'};box-shadow:0 0 0 1px ${p.panel};pointer-events:none}`;
  return `${rules.join('\n')}
    :is(${art}){position:relative;background:${keycap?'linear-gradient(145deg,#fff1bc,'+p.accent+' 68%,#ba7c38)':round?p.accent+'20':'transparent'}!important;
      border-radius:${keycap?'18%':round?'50%':'0'}!important;box-shadow:${keycap?'inset 0 -3px #714220,0 2px 3px #0006':'none'}}
    :is(${art})>*{opacity:0!important}
    :is(${art})::before{content:"";position:absolute;inset:${keycap?'14% 12% 21%':round?'12%':retro?'2%':'6%'};
      background:var(--tp-art) center/contain no-repeat;pointer-events:none;image-rendering:${retro?'pixelated':'auto'}}
    .tile[data-kind=theme] .icon:before{${!retro&&!keycap?'filter:brightness(0) invert(1)':''}}
    ${badge('[data-kind=camera][data-state=private]','',keycap?p.accent:p.bg)}
    [data-kind=camera][data-state=private] .icon:after{background-image:url("${symbol(p,'locked')}");background-size:82%;background-repeat:no-repeat;background-position:center;box-shadow:0 0 0 1px ${p.alt}}
    .tile[data-state=off]:not([data-kind=camera],[data-kind=theme]) .icon:before{filter:grayscale(1);opacity:.81}
    .tile[data-state=on]:not([data-kind=theme]) .icon:before{filter:drop-shadow(0 0 3px ${p.accent}56)}
    ${badge('[data-kind=camera][data-state=active]','✓',p.ok)}

    ${badge('[data-kind=camera][data-state=detection_off]','–',p.accent)}
    ${badge('[data-kind=power][data-state=on]','✓',p.ok)}
    ${badge('[data-kind=ping][data-state=on]','✓',p.ok)}
    ${badge('[data-kind=ping][data-state=off]','!',p.bad)}
    ${badge('[data-kind=button][data-state=on]','•',p.ok)}
    ${badge('[data-kind=printer][data-state=paused]','Ⅱ',p.accent)}
    ${badge('[data-kind=printer][data-state=printing]','▶',p.ok)}
    ${badge('[data-kind=printer][data-state=idle]','✓',p.ok)}
    ${badge('[data-kind=server]:has(img[src*="green"])','✓',p.ok)}
    ${badge('[data-kind=server]:has(img[src*="yellow"])','!',p.accent)}
    ${badge('[data-kind=server]:has(img[src*="red"])','!',p.bad)}
    @media(prefers-reduced-motion:no-preference){
      @keyframes tpGlow{50%{filter:drop-shadow(0 0 3px ${p.accent}99)}}
      @keyframes tpTurn{to{transform:rotate(360deg)}}
      [data-kind=printer][data-state=printing] .icon:before,[data-kind=camera][data-state=active] .icon:before{animation:tpGlow 3.2s ease-in-out infinite}
      ${byRole.has('fan')?'[data-state=on] :is('+byRole.get('fan').join(',')+') .icon:before{animation:tpTurn 2.8s linear infinite}':''}
    }`;
}
