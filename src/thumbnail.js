// Take a small, local snapshot of the rendered Masonry columns. Walk open
// shadow trees and slots without copying markup, credentials or remote URLs.
function validThumb(value){
  return typeof value==='string'&&value.length<=12500&&/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(value);
}
async function dashboardThumb(view){
  const root=masonry(view).root;
  if(!root)return;
  const box=root.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#111822';ctx.fillRect(0,0,320,192);
  const scale=Math.min(320/box.width,192/box.height);
  ctx.translate((320-box.width*scale)/2,(192-box.height*scale)/2);
  ctx.scale(scale,scale);ctx.translate(-box.left,-box.top);
  const ops=[],images=new Map(),loads=[];
  function image(src,r,cover=false){
    if(!/^data:image\/(webp|png|jpeg|svg\+xml);base64,/.test(src)||src.length>800000)return;
    if(!images.has(src)){
      const img=new Image();
      images.set(src,img);img.src=src;loads.push(img.decode().catch(()=>{}));
    }
    const img=images.get(src);
    ops.push(()=>{
      if(!img.naturalWidth)return;
      const k=(cover?Math.max:Math.min)(r.width/img.naturalWidth,r.height/img.naturalHeight);
      const w=img.naturalWidth*k,h=img.naturalHeight*k;
      ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.width,r.height);ctx.clip();
      ctx.drawImage(img,r.x+(r.width-w)/2,r.y+(r.height-h)/2,w,h);ctx.restore();
    });
  }
  function paint(style,r){
    if(style.backgroundColor!=='rgba(0, 0, 0, 0)')ops.push(()=>{
      ctx.fillStyle=style.backgroundColor;
      ctx.fillRect(r.x,r.y,r.width,r.height);
    });
    const data=style.backgroundImage.match(/url\("(data:image\/[^"]+)"\)/);
    if(data)image(data[1],r,style.backgroundSize.includes('cover'));
  }
  function walk(el){
    if(el.nodeType!==1||el.matches('themepulse-card,dialog,script,style,video,iframe,input,textarea,[hidden]'))return;
    const style=getComputedStyle(el);
    if(style.display==='none'||style.visibility==='hidden'||style.opacity==='0')return;
    const r=el.getBoundingClientRect();
    if(r.width&&r.height){
      paint(style,r);
      if(el.matches('.free-stage,.stage,.icon,button.compact')){
        const pseudo=getComputedStyle(el,el.matches('button.compact')?'::after':'::before');
        if(pseudo.content!=='none')paint(pseudo,r);
      }
      if(el.localName==='img'){
        const src=el.currentSrc||el.src;
        if(src.startsWith(location.origin+'/')&&el.naturalWidth&&!el.closest('video,ha-camera-stream')){
          ops.push(()=>{if(el.naturalWidth&&el.currentSrc===src)ctx.drawImage(el,r.x,r.y,r.width,r.height)});
        }else image(src,r);
      }
      if(el.localName==='image')image(el.getAttribute('href')||'',r);
    }
    const children=el.localName==='slot'?el.assignedNodes({flatten:true}):(el.shadowRoot||el).childNodes;
    for(const node of children){
      if(node.nodeType===1)walk(node);
      else if(node.nodeType===3&&node.textContent.trim()){
        const range=document.createRange();range.selectNodeContents(node);
        const b=range.getBoundingClientRect();
        if(!b.width||!b.height)continue;
        const text=node.textContent.trim().slice(0,60),color=style.color,size=style.fontSize;
        ops.push(()=>{ctx.fillStyle=color;ctx.font=size+' sans-serif';ctx.fillText(text,b.x,b.bottom-b.height*.14,b.width)});
      }
    }
  }
  walk(root);
  await Promise.all(loads);
  for(const draw of ops)draw();
  for(const quality of [.78,.55,.32,.15]){
    const data=canvas.toDataURL('image/webp',quality);
    if(validThumb(data))return data;
  }
  canvas.width=200;canvas.height=120;
  ctx.scale(.625,.625);
  ctx.fillStyle='#111822';ctx.fillRect(0,0,320,192);
  ctx.translate((320-box.width*scale)/2,(192-box.height*scale)/2);
  ctx.scale(scale,scale);ctx.translate(-box.left,-box.top);
  for(const draw of ops)draw();
  const fallback=canvas.toDataURL('image/jpeg',.42);
  if(validThumb(fallback))return fallback;
}
