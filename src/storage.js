// A single private reference per signed-in HA user, independent of dashboard path.
// A different screen may read the reference without running its own calibration.
const REFERENCE_KEY = 'themepulse.calibration.v1';
const shape = (obj,keys) => obj && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).every(k=>keys.includes(k));
const metrics = (obj,keys) => keys.every(k=>Number.isFinite(obj[k]) && Math.abs(obj[k])<1e6);
const rectangle = ['x','y','width','height'];
const partNames = [...PULSE.values()];
const viewportFields = ['width','height','scale','dpr'];
const colFields = ['x','width','top','bottom','height','gapTop','endMargin'];
const totals = ['top','bottom','usedHeight','availableHeight','maxHeight','bottomReserve','viewportBottom','free'];

function validReference(r,source) {
  // A v1 reference contains geometry only. Do not copy unknown properties from
  // a local migration or an unexpected HA response into a new save or export.
  function part(p) {
    return shape(p,[...rectangle,'type','surface','scroll']) && metrics(p,rectangle) &&
      partNames.includes(p.type) && (p.scroll===undefined || typeof p.scroll==='boolean') &&
      (p.surface===undefined || (shape(p.surface,rectangle) && metrics(p.surface,rectangle)));
  }
  function card(c) {
    return shape(c,[...rectangle,'type','gap','parts']) && metrics(c,[...rectangle,'gap']) &&
      (partNames.includes(c.type)||c.type==='Gruppe'||c.type==='Kort') &&
      Array.isArray(c.parts) && c.parts.length<=256 && c.parts.every(part);
  }
  function column(c) {
    return shape(c,[...colFields,'cards']) && metrics(c,colFields) && c.height>0 &&
      Array.isArray(c.cards) && c.cards.length>0 && c.cards.length<=256 && c.cards.every(card);
  }
  return Boolean(shape(r,[...totals,'version','source','unit','time','warnings','columns','viewport']) &&
    r.version===1 && r.source===source && r.unit==='CSS px' && metrics(r,totals) &&
    typeof r.time==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r.time) && Number.isFinite(Date.parse(r.time)) &&
    Number.isInteger(r.maxHeight) && r.maxHeight>0 && r.maxHeight<=Math.min(r.usedHeight,r.availableHeight) &&
    shape(r.viewport,viewportFields) && metrics(r.viewport,viewportFields) && viewportFields.every(k=>r.viewport[k]>0) &&
    Array.isArray(r.columns) && r.columns.length===3 && r.columns.every(column) &&
    Array.isArray(r.warnings) && r.warnings.length<=8 && r.warnings.every(t=>typeof t==='string'&&t.length<=250) &&
    JSON.stringify(r).length<=131072);
}

// Home Assistant is free to reorder JSON object keys when writing user data.
function sameReference(a,b) {
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k)&&sameReference(a[k],b[k]));
}

async function referenceRequest(ha,value) {
  if(!ha?.callWS || ha.connected===false || ha.connection?.connected===false)throw Error('offline');
  const message=value===undefined
    ? {type:'frontend/get_user_data',key:REFERENCE_KEY}
    : {type:'frontend/set_user_data',key:REFERENCE_KEY,value};
  let timer;
  try {
    const reply=await Promise.race([
      ha.callWS(message),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),8000);})
    ]);
    if(value!==undefined)return;
    if(reply?.value===undefined)throw Error('response');
    return reply.value;
  } finally {
    clearTimeout(timer);
  }
}
