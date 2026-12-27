// One clock per dashboard. Only continuous decoration participates.
// HA state changes, interactions and finite transitions remain on their normal path.
const customRate=-2;
const cardRates=[-1,0,5,10,15,20,25,30,45,60];
const ratesFor=key=>['ecopulse-card','trashpulse-card'].includes(key)?[...cardRates,90,120]:cardRates;
const suggestedRates={'homepulse-card':15,'weatherpulse-card':25,'climatepulse-card':15,
  'ecopulse-card':30,'autopulse-card':15,'trashpulse-card':15};
const motionRates = new Map([[customRate,'Brugerdefineret'],[-1,'Original'],[60,'Høj kvalitet · 60 FPS'],
  [30,'Balanceret · 30 FPS'],[15,'Energibesparende · 15 FPS'],
  [10,'Ultra energibesparende · 10 FPS'],[0,'Statisk']]);
const motionKey='themepulse.motion.v1';
function readMotion(){
  let p;
  try { p=JSON.parse(localStorage.getItem(motionKey)); } catch {}
  return {rate:motionRates.has(p?.rate)?p.rate:30,
    rates:Object.fromEntries([...PULSE.keys()].map(k=>[k,
      ratesFor(k).includes(p?.rates?.[k])?p.rates[k]:suggestedRates[k]])),
    off:[...PULSE.keys()].filter(k=>Array.isArray(p?.off)&&p.off.includes(k)),gif:p?.gif!==false};
}

class MotionClock {
  constructor(){
    this.clients=new Map();
    this.tick=this.tick.bind(this);
    this.cards=new Map();
    this.settings=readMotion();
    this.visibility=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const state=this.cards.get(entry.target);
        if(state && state.visible!==entry.isIntersecting){state.visible=entry.isIntersecting;state.refresh()}
      }
    });
    this.refresh=()=>this.cards.forEach(s=>s.refresh());
    this.storage=e=>{
      if(e.key===motionKey||e.key===null){this.settings=readMotion();this.refresh()}
    };
    document.addEventListener('visibilitychange',this.refresh);
    window.addEventListener('storage',this.storage);
  }
  subscribe(fn,rate){
    if(rate<=0)return ()=>{};
    const period=1000/rate;
    // A common origin keeps equal rates in phase, including after navigating back.
    const next=(Math.floor(performance.now()/period)+1)*period;
    this.clients.set(fn,{period,next});
    this.schedule();
    return ()=>{if(this.clients.delete(fn))this.schedule()};
  }
  schedule(){
    if(this.timer!=null)clearTimeout(this.timer);
    this.timer=null;
    if(!this.clients.size)return;
    // Two nearby ticks can share a paint. Meet halfway so neither moves
    // more than 3.5 ms. Long-term rates still follow the original deadlines.
    let first=Infinity;
    for(const c of this.clients.values())first=Math.min(first,c.next);
    let last=first;
    for(const c of this.clients.values())if(c.next<=first+7)last=Math.max(last,c.next);
    this.batchEnd=last;
    this.timer=setTimeout(this.tick,Math.max(0,Math.ceil((first+last)/2-performance.now())));
  }
  tick(){
    this.timer=null;
    const now=performance.now();
    const due=Math.max(now,this.batchEnd);
    for(const [fn,c] of this.clients){
      if(c.next>due)continue;
      c.next+=c.period*(Math.floor((due-c.next)/c.period)+1);
      try{fn(now)}catch(error){console.warn('ThemePulse',error);this.clients.delete(fn)}
    }
    this.schedule();
  }
  sync(records){
    for(const [card,state] of this.cards)if(!records.has(card)){
      this.visibility.unobserve(card);
      state.dispose();
      this.cards.delete(card);
    }
    for(const card of records.keys())if(!this.cards.has(card)){
      this.cards.set(card,new MotionCard(card,this));
      this.visibility.observe(card);
    }
  }
  dispose(){
    document.removeEventListener('visibilitychange',this.refresh);
    window.removeEventListener('storage',this.storage);
    this.sync(new Map());
    this.visibility.disconnect();
    clearTimeout(this.timer);
  }
}

// Keep the original GIF URL and mask in memory only while a still is needed.
function freezeIcon(img){
  if(!img.naturalWidth||!img.naturalHeight)return;
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,512/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const src=img.getAttribute('src'),mask=img.nextElementSibling;
  try{
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const still=canvas.toDataURL(),old=mask?.style.maskImage;
    img.src=still;
    if(old)mask.style.maskImage='url("'+still+'")';
    return ()=>{
      if(img.src===still)img.setAttribute('src',src);
      if(old&&mask.style.maskImage.includes(still))mask.style.maskImage=old;
    };
  }catch{return}
}

class MotionCard {
  constructor(card,clock){
    this.card=card;
    this.clock=clock;
    this.root=card.shadowRoot;
    this.visible=false;
    this.subscriptions=new Set();
    this.animations=new Map();
    this.stills=new Map();
    this.queue=()=>{
      if(this.pending)return;
      this.pending=requestAnimationFrame(()=>{this.pending=0;this.collect()});
    };
    // Removed SVG paths can lose their event target before animationcancel bubbles.
    this.observer=new MutationObserver(changes=>{
      if(changes.some(m=>m.type==='attributes'||[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1)))this.queue();
    });
    const options={childList:true,subtree:true};
    if(card.localName==='homepulse-card')options.attributeFilter=['src'];
    this.observer.observe(this.root,options);
    this.root.addEventListener('animationstart',this.queue,true);
    this.root.addEventListener('animationcancel',this.queue,true);
    if(card.localName==='homepulse-card')this.root.addEventListener('load',this.queue,true);
    this.refresh();
  }
  stopClients(){
    for(const cancel of this.subscriptions)cancel();
    this.subscriptions.clear();
  }
  refresh(){
    const {rate,off,gif,rates}=this.clock.settings;
    const type=this.card.localName;
    const selected=rate===customRate?rates[type]:off.includes(type)?0:rate;
    const limit=document.hidden||!this.visible?0:selected;
    if(this.rate!==limit){
      this.stop?.();
      this.stop=null;
      this.stopClients();
      this.rate=limit;
      if(limit<0)delete this.card.pulseFrameClock;
      else {
        const handle=this.card.pulseFrameClock={
          rate:limit,
          subscribe:(fn,max)=>{
            if(!limit||this.card.pulseFrameClock!==handle)return ()=>{};
            const cancel=this.clock.subscribe(now=>fn(now),Math.min(limit,max));
            this.subscriptions.add(cancel);
            return ()=>{if(this.subscriptions.delete(cancel))cancel()};
          }
        };
      }
      this.card.dispatchEvent(new Event('pulse-clock-change'));
    }
    this.freeze=limit===0||!gif;
    this.collect();
  }
  collect(){
    // A synchronous refresh also covers any pending mutation scan.
    if(this.pending){cancelAnimationFrame(this.pending);this.pending=0}
    if(this.card.localName==='homepulse-card'){
      for(const [img,restore] of this.stills)if(!this.freeze||!this.root.contains(img)){
        restore();this.stills.delete(img);
      }
      if(this.freeze)for(const img of this.root.querySelectorAll('img')){
        if(!/\.gif(?:[?#]|$)|^data:image\/gif/i.test(img.src)||this.stills.has(img))continue;
        const restore=freezeIcon(img);
        if(restore)this.stills.set(img,restore);
      }
    }
    if(this.rate<0){this.release();return}
    const live=new Set(this.root.getAnimations().filter(a=>a.effect?.getTiming().iterations===Infinity));
    for(const a of this.animations.keys())if(!live.has(a))this.animations.delete(a);
    for(const a of live){
      if(this.animations.has(a)||a.playState!=='running')continue;
      const time=a.currentTime??0;
      a.pause();
      a.currentTime=time;
      this.animations.set(a,{time,speed:a.playbackRate});
    }
    if(!this.animations.size||!this.rate){this.stop?.();this.stop=null;return}
    if(!this.stop){
      let last=performance.now();
      this.stop=this.clock.subscribe(now=>{
        // Batch writes. Reading CSS animation state between seeks forces style/layout.
        for(const [a,phase] of this.animations){
          phase.time+=(now-last)*phase.speed;
          a.currentTime=phase.time;
        }
        last=now;
        if(!this.animations.size){this.stop();this.stop=null}
      },this.rate);
    }
  }
  release(){
    for(const a of this.animations.keys())if(a.playState==='paused')a.play();
    this.animations.clear();
  }
  dispose(){
    this.observer.disconnect();
    this.root.removeEventListener('animationstart',this.queue,true);
    this.root.removeEventListener('animationcancel',this.queue,true);
    this.root.removeEventListener('load',this.queue,true);
    cancelAnimationFrame(this.pending);
    this.stop?.();
    this.stopClients();
    this.release();
    this.stills.forEach(restore=>restore());
    delete this.card.pulseFrameClock;
    this.card.dispatchEvent(new Event('pulse-clock-change'));
  }
}

