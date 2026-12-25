// Mirror only the presentation of HA's card preview. No saved card configuration,
// theme pack or live dashboard styles are modified by this feature.
const previewKey='themepulse.preview.v1';
let previewEnabled=true;
try { previewEnabled=localStorage.getItem(previewKey)!=='off'; } catch {}
function togglePreview(){
  previewEnabled=!previewEnabled;
  try {localStorage.setItem(previewKey,previewEnabled?'on':'off')} catch {}
}
const editorTag='hui-dialog-edit-card';
const previewSelector='.element-preview';
const backgroundProps=['background-color','background-image','background-position','background-size',
  'background-repeat','background-origin','background-clip','background-attachment','background-blend-mode'];
function previewRoots(view){
  const roots=new Set();
  for(let n=view;n;n=parentOf(n))roots.add(n.getRootNode());
  return [...roots].filter(r=>r?.querySelectorAll);
}
function previewBackground(view){
  const container=ancestor(view,n=>n.localName==='hui-view-container');
  const root=ancestor(view,n=>n.localName==='hui-root');
  const wall=container?.querySelector('hui-view-background') ||
    container?.shadowRoot?.querySelector('hui-view-background') ||
    root?.shadowRoot?.querySelector('hui-view-background');
  const computed=getComputedStyle(view);
  const own=computed.backgroundImage!=='none'||!['transparent','rgba(0, 0, 0, 0)'].includes(computed.backgroundColor);
  const source=own?view:wall||view;
  let base=computed.getPropertyValue('--primary-background-color').trim()||'transparent';
  for(let n=parentOf(view);n instanceof Element;n=parentOf(n)){
    const color=getComputedStyle(n).backgroundColor;
    if(color&&!['transparent','rgba(0, 0, 0, 0)'].includes(color)){base=color;break}
  }
  const fallback=!wall&&!own?(computed.getPropertyValue('--lovelace-background').trim()
    ||computed.getPropertyValue('--ha-panel-background').trim()):'';
  return {source,base,theme:computed,background:getComputedStyle(source),fallback};
}
function previewWidth(view,dialog){
  const columns=view.shadowRoot?.querySelector('#columns')||view.querySelector('#columns');
  if(!columns)return 0;
  const config=dialog._params?.cardConfig;
  const matches=[];
  const walk=node=>{
    if(node.localName==='hui-card'&&config&&sameReference(node.config,config)&&visible(node)) matches.push(node);
    if(PULSE.has(node.localName))return;
    for(const child of node.children)walk(child);
    if(node.shadowRoot)walk(node.shadowRoot);
  };
  if(config)walk(columns);
  if(matches.length===1)return matches[0].getBoundingClientRect().width;
  // A new card or a duplicate config has no reliable identity. Equal-width
  // Masonry columns still provide a safe reference; otherwise keep HA sizing.
  const widths=[...columns.children].filter(c=>c.classList.contains('column')&&visible(c))
    .map(c=>c.getBoundingClientRect().width);
  return widths.length&&Math.max(...widths)-Math.min(...widths)<2
    ? Math.max(0,Math.min(...widths)-8):0;
}
class EditorPreview {
  constructor(view){
    this.view=view;this.sheets=new Map();
    this.observer=new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>
        n instanceof Element&&(n.matches(editorTag)||n.querySelector(editorTag)||
          n.matches(previewSelector)||n.querySelector(previewSelector)))))this.schedule();
    });
    this.resize=()=>this.schedule();
  }
  schedule(){
    if(!this.active||this.pending)return;
    this.pending=true;queueMicrotask(()=>{this.pending=false;if(this.active)this.sync()});
  }
  start(){
    if(!previewEnabled){this.stop();return}
    if(!this.active){
      this.active=true;window.addEventListener('resize',this.resize);
    }
    this.sync();
  }
  sync(){
    if(!this.active||!this.view.isConnected)return;
    const roots=previewRoots(this.view);
    const dialogs=new Set(roots.flatMap(root=>[...root.querySelectorAll(editorTag)]));
    const {source,base,theme,background,fallback}=previewBackground(this.view);
    this.observer.disconnect();
    for(const root of roots)this.observer.observe(root,{childList:true,subtree:true});
    this.observer.observe(source,{attributes:true,attributeFilter:['style','class','fixed-background']});
    for(let n=this.view;n instanceof Element;n=parentOf(n))
      if(n!==source)this.observer.observe(n,{attributes:true,attributeFilter:['style','class','theme']});
    for(const [dialog,sheet] of this.sheets)if(!dialogs.has(dialog)||!dialog.shadowRoot?.querySelector(previewSelector)){
      if(dialog.shadowRoot)dialog.shadowRoot.adoptedStyleSheets=dialog.shadowRoot.adoptedStyleSheets.filter(s=>s!==sheet);
      this.sheets.delete(dialog);
    }
    for(const dialog of dialogs){
      const root=dialog.shadowRoot;
      if(!root)continue;
      this.observer.observe(root,{childList:true,subtree:true});
      const preview=root.querySelector(previewSelector);
      if(!preview)continue;
      let sheet=this.sheets.get(dialog);
      if(!sheet){
        sheet=new CSSStyleSheet();
        sheet.replaceSync(`${previewSelector}{} ${previewSelector}::before{} ${previewSelector} > hui-card{}`);
        root.adoptedStyleSheets=[...root.adoptedStyleSheets,sheet];this.sheets.set(dialog,sheet);
      }
      const [surface,layer,card]=[...sheet.cssRules].map(r=>r.style);
      // CSSOM setters keep the copied values confined to declarations. The HA
      // editor, dialog chrome and other dashboards never receive these values.
      surface.cssText='';layer.cssText='';card.cssText='';
      for(const name of theme)if(name.startsWith('--')){
        const value=theme.getPropertyValue(name);
        if(value)surface.setProperty(name,value);
      }
      surface.setProperty('background',base,'important');
      surface.setProperty('position','relative');
      surface.setProperty('isolation','isolate');
      surface.setProperty('color',theme.color);
      surface.setProperty('font-family',theme.fontFamily);
      layer.cssText='content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit';
      for(const name of backgroundProps)layer.setProperty(name,background.getPropertyValue(name));
      // Fixed viewport backgrounds cannot be positioned identically inside a
      // dialog; show the same artwork fitted to the preview instead.
      if(fallback)layer.setProperty('background',fallback);
      layer.setProperty('background-attachment','scroll');
      layer.setProperty('opacity',background.opacity||'1');
      const width=previewWidth(this.view,dialog);
      if(width>0){
        card.setProperty('box-sizing','border-box');
        card.setProperty('width','100%');
        card.setProperty('max-width',width+'px','important');
        card.setProperty('padding-inline','0');
        card.setProperty('margin-inline','auto');
      }
    }
  }
  stop(){
    this.active=false;this.observer.disconnect();
    window.removeEventListener('resize',this.resize);
    for(const [dialog,sheet] of this.sheets)if(dialog.shadowRoot)
      dialog.shadowRoot.adoptedStyleSheets=dialog.shadowRoot.adoptedStyleSheets.filter(s=>s!==sheet);
    this.sheets.clear();
  }
}
