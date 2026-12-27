// All distances are CSS pixels. No entity data or user-provided labels leave the card.
const PULSE = new Map([
  ['homepulse-card', 'HomePulse'], ['weatherpulse-card', 'WeatherPulse'],
  ['climatepulse-card', 'ClimatePulse'], ['ecopulse-card', 'EcoPulse'],
  ['autopulse-card', 'AutoPulse'], ['trashpulse-card', 'TrashPulse']
]);
const round = value => Math.round(value * 100) / 100;
const px = value => parseFloat(value) || 0;
const parentOf = node => node?.assignedSlot || node?.parentElement || node?.getRootNode()?.host;
function ancestor(element, predicate) {
  for (let node = element; node; node = parentOf(node)) if (predicate(node)) return node;
}
function masonry(element) {
  const view = ancestor(element, node => node.localName === 'hui-masonry-view');
  const root = view?.shadowRoot?.querySelector('#columns') || view?.querySelector('#columns');
  const own = ancestor(element, node => node.parentElement?.parentElement === root && node.parentElement?.classList.contains('column'));
  const editing = Boolean(view?.lovelace?.editMode || root?.classList.contains('edit-mode') || element.preview || element.editMode);
  return { view, root, own, editing };
}
function ownCard(card, slot) {
  if (!slot) return false;
  if (slot === card) return true;
  if (slot.localName !== 'hui-card') return false;
  const type = slot.config?.type;
  if (type) return type === 'custom:themepulse-card';
  return card.parentElement === slot || (card.parentElement?.localName === 'ha-skeleton-overlay' && card.parentElement?.parentElement === slot);
}
function visible(el) {
  if (!el || el.hidden || !el.getClientRects().length) return false;
  const css = getComputedStyle(el);
  return css.display !== 'none' && css.visibility !== 'hidden' && css.visibility !== 'collapse';
}
function box(rect) {
  return {x: round(rect.left), y: round(rect.top), width: round(rect.width), height: round(rect.height)};
}
function spill(el) {
  if (!el || !el.clientHeight) return false;
  const style = getComputedStyle(el);
  return (/^(auto|scroll)$/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1) ||
    (/^(auto|scroll)$/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1);
}
function pulseParts(element) {
  const parts = [];
  let loading = false;
  function visit(el) {
    if (!el || el.hidden || el.localName === 'themepulse-card') return;
    if (el.localName === 'hui-error-card' || el.localName === 'hui-error-badge') {
      throw new Error('Home Assistant viser en kortfejl. Ret fejlen og mål igen.');
    }
    if (el.localName === 'ha-skeleton-overlay' &&
        (el.loading || el.estimating || el.shadowRoot?.querySelector('.content[inert]'))) loading = true;
    const type = PULSE.get(el.localName);
    if (type) {
      const ha = el.shadowRoot?.querySelector('ha-card');
      const surface = (type === 'ClimatePulse' && ha?.querySelector('.panel')) || ha;
      const rect = el.getBoundingClientRect();
      const visual = surface?.getBoundingClientRect();
      const allocated = rect.width && rect.height ? rect : ha?.getBoundingClientRect();
      if (!allocated?.width || !allocated.height) {
        if (getComputedStyle(el).display !== 'none') loading = true;
        return;
      }
      const part = {type, ...box(allocated)};
      if (visual?.width && visual.height) part.surface = box(visual);
      if (spill(ha)) part.scroll = true;
      if (el.shadowRoot && [...el.shadowRoot.querySelectorAll('img')].some(img =>
        !img.complete && img.loading !== 'lazy' && img.getClientRects().length)) loading = true;
      parts.push(part);
      return;
    }
    // Top-level stacks can contain nested Pulse cards in either light DOM or open shadow roots.
    if (el.localName !== 'hui-card' && el.localName !== 'ha-skeleton-overlay' &&
        el.localName !== 'slot' && !el.localName.includes('stack') &&
        el.localName !== 'hui-grid-card' && el.localName !== 'hui-conditional-card' &&
        el.localName !== 'hui-entity-filter-card' && el !== element &&
        !['div','section','ha-card'].includes(el.localName)) return;
    if (el.localName !== 'slot' && getComputedStyle(el).display === 'none') return;
    for (const child of el.children) visit(child);
    if (el.shadowRoot) for (const child of el.shadowRoot.children) visit(child);
  }
  visit(element);
  return {parts, loading};
}
function edges(parts, field, fallback) {
  const values = [fallback];
  for (const p of parts) {
    for (const rect of [p, p.surface].filter(Boolean)) {
      values.push(({left:rect.x, right:rect.x+rect.width, top:rect.y, bottom:rect.y+rect.height})[field]);
    }
  }
  return (field === 'top' || field === 'left' ? Math.min : Math.max)(...values);
}
// Preserve the kiosk's normal page scale. A physical panel resolution cannot tell
// us how many CSS pixels are visible inside its WebView.
function screenArea() {
  const vv = window.visualViewport;
  return {
    width:Math.min(document.documentElement.clientWidth || innerWidth, vv?.width || innerWidth),
    height:Math.min(innerHeight, vv?.height || innerHeight),
    left:vv?.offsetLeft || 0, top:vv?.offsetTop || 0,
    scale:vv?.scale || 1, dpr:window.devicePixelRatio || 1
  };
}
function viewportFor(root) {
  const {width,height,left,top,scale,dpr} = screenArea();
  if (Math.abs(left) > 1 || Math.abs(top) > 1)
    throw new Error('Flyt visningen helt op i venstre hjørne, og mål igen med din normale zoom.');
  const result = {width: round(width), height: round(height), dpr: round(dpr), scale:round(scale)};
  let limit = height, padding = 0;
  if (Math.abs(window.scrollY)>1 || Math.abs(window.scrollX)>1)
    throw new Error('Rul helt til toppen af dashboardet og mål igen.');
  for (let el = root; el && el !== document.documentElement; el = parentOf(el)) {
    const css = getComputedStyle(el);
    if (el.localName === 'hui-view-container' || el === root || el.localName === 'hui-masonry-view')
      padding += Math.max(0, px(css.paddingBottom));
    if (/^(scroll|auto|hidden|clip)$/.test(css.overflowY)) {
      if (el.scrollTop > 1 || Math.abs(el.scrollLeft)>1)
        throw new Error('Rul helt til toppen af dashboardet og mål igen.');
      if (el.clientHeight && el !== document.body)
        limit = Math.min(limit, el.getBoundingClientRect().top + el.clientTop + el.clientHeight);
    }
  }
  return {viewport:result, limit, padding};
}
function geometry(card) {
  const {view,root,own,editing} = masonry(card.homeAnchor || card);
  if (editing) throw new Error('Luk redigering af dashboardet, før du måler.');
  if (card.homeAnchor && (!root || !own || !card.homeAnchor.isConnected))
    throw new Error('Åbn HomePulse i en Masonry-visning for at måle dashboardet.');
  if (!card.homeAnchor && (!root || !view || !ownCard(card,own)))
    throw new Error('Tilføj ThemePulse som sidste selvstændige kort i en Masonry-visning.');
  if (root.classList.contains('placing') || document.fonts?.status === 'loading') return null;
  const {viewport,limit,padding} = viewportFor(root);
  const columns = [];
  let commonTop = Infinity, bottom = -Infinity, tail = 0, xOverflow = false, internalScroll = false;
  const placed = new Set();
  for (const col of root.children) {
    if (!col.classList.contains('column') || !visible(col)) continue;
    const cards = [];
    let left = Infinity, right = -Infinity, colBottom = -Infinity, previous, last;
    for (const wrapper of col.children) {
      placed.add(wrapper);
      // When HomePulse opened the dialog, its entire stack still counts.
      if ((!card.homeAnchor && wrapper === own) || wrapper.config?.type === 'custom:themepulse-card' || !visible(wrapper)) continue;
      const r = wrapper.getBoundingClientRect();
      const {parts, loading} = pulseParts(wrapper);
      if (loading) return null;
      if (!r.width || !r.height) {
        if (wrapper.querySelector('hui-error-card')) throw new Error('Ret kortfejl og mål igen.');
        if (PULSE.has(wrapper.config?.type?.replace(/^custom:/,''))) return null;
        if (!parts.length) continue;
      }
      const name = parts.length === 1 ? parts[0].type : parts.length ? 'Gruppe' : 'Kort';
      const rec = {type:name, ...box(r), gap:previous===undefined?0:round(r.top-previous), parts};
      previous = r.bottom;
      last = wrapper;
      const currentBottom = edges(parts,'bottom',r.bottom);
      const currentTop = edges(parts,'top',r.top);
      colBottom = Math.max(colBottom,currentBottom);
      commonTop = Math.min(commonTop,currentTop);
      left = Math.min(left,edges(parts,'left',r.left));
      right = Math.max(right,edges(parts,'right',r.right));
      internalScroll ||= parts.some(p=>p.scroll);
      cards.push(rec);
    }
    if (!cards.length) continue;
    const bottomMargin = Math.max(0,px(getComputedStyle(last).marginBottom));
    tail = Math.max(tail,bottomMargin);
    const columnBox = col.getBoundingClientRect();
    xOverflow ||= left<-.5 || right>viewport.width+.5 || left<columnBox.left-1 || right>columnBox.right+1;
    columns.push({x:round(left),width:round(right-left),top:cards[0].y,bottom:colBottom,
      endMargin:round(bottomMargin),cards});
    bottom = Math.max(bottom,colBottom);
  }
  if (Array.isArray(view.cards) && view.cards.some(el=>!placed.has(el)&&!el.hidden)) return null;
  if (!columns.length) return null;
  if (commonTop < -1 || commonTop >= limit) throw new Error('Dashboardet skal stå øverst og være synligt.');
  columns.sort((a,b)=>a.x-b.x);
  const used = bottom-commonTop;
  const room = limit-padding-tail-commonTop;
  if (room<=0) throw new Error('Der er ikke plads til kortene i den aktuelle visning.');
  for (const col of columns) {
    col.height = round(col.bottom-commonTop);
    col.bottom = round(col.bottom);
    col.gapTop = round(col.top-commonTop);
  }
  const maxHeight = Math.floor(Math.min(used,room)+1e-6);
  const warnings = [];
  if (columns.length !== 3) warnings.push('Visningen har '+columns.length+' kolonner. Mål tabletvisningen med tre kolonner for at gemme.');
  if (used > room+.5) warnings.push('Dashboardet går '+Math.ceil(used-room)+' px ud over den tilgængelige højde. Grænsen er sat ned.');
  if (xOverflow) warnings.push('Et kort går ud over kolonnens bredde.');
  if (internalScroll) warnings.push('Et Pulse-kort har intern rulning.');
  return {
    version:1, source:view.themePulseExample===true?'demo':'masonry',
    unit:'CSS px', viewport, columns, top:round(commonTop), bottom:round(bottom),
    usedHeight:round(used), availableHeight:round(room), maxHeight, bottomReserve:round(tail+padding),
    viewportBottom:round(limit), free:round(room-used), warnings
  };
}

