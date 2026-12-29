import { readdirSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read = file=>readFileSync(file,'utf8').trimEnd();
const version = read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)$/m)?.[1];
if(!version) throw Error('Missing release version');
const manifest=JSON.parse(read('hacs.json'));
if(manifest.filename!=='themepulse-card.js'||manifest.content_in_root||!manifest.hide_default_branch)
  throw Error('HACS must install the release asset');
const presets=readdirSync('themes').filter(id=>/^\d+$/.test(id)).sort().map(id=>{
  const dir='themes/'+id;
  const entry=JSON.parse(read(dir+'/theme.json'));
  if(entry.id!==id)throw Error('Incorrect theme ID');
  const image=file=>'data:image/webp;base64,'+readFileSync(dir+'/media/'+file).toString('base64');
  entry.sky=image('backgrounds/sky.webp');
  entry.car=image('backgrounds/car.webp');
  entry.icons={};
  for(const file of readdirSync(dir+'/media/icons').filter(f=>f.endsWith('.webp')).sort()){
    entry.icons[file.slice(0,-5)]=image('icons/'+file);
  }
  if(Object.keys(entry.icons).length!==43||!entry.icons.theme)throw Error('Incomplete artwork '+id);
  return entry;
}).sort((a,b)=>a.name.localeCompare(b.name,'da',{sensitivity:'base'}));
const font=readFileSync('themes/72/media/fonts/PulseGrid400.ttf').toString('base64');
const panel=read('src/panel.js').replace('/* THEMEPULSE_CSS */',()=>read('src/panel.css'));
const bundle=`// ThemePulse ${version} • Masonry calibration for Home Assistant
(() => {
'use strict';
if (customElements.get('themepulse-card')) return;
${read('src/geometry.js')}

${read('src/storage.js')}

const PRESETS=${JSON.stringify(presets)};
const PIXEL_FONT=${JSON.stringify(font)};
/* ${read('themes/72/media/fonts/OFL.txt')} */
${read('src/mix.js')}
const SYMBOLS=${read('themes/_shared/media/icons/symbols.json')};
${read('src/icons.js')}
${read('src/surfaces.js')}
${read('src/motion.js')}
${read('src/preview.js')}
${read('src/profiles.js')}
${read('src/thumbnail.js')}
${read('src/selector.js')}
${panel}

customElements.define('themepulse-card',ThemePulseCard);
window.customCards = window.customCards || [];
if (!window.customCards.some(card=>card.type==='themepulse-card')) {
  window.customCards.push({
    type:'themepulse-card',name:'ThemePulse',preview:false,
    documentationURL:'https://github.com/direhawks/themepulse#installation',
    description:'Vælg og bland temaer eller kalibrér et dashboard med tre Masonry-kolonner.'
  });
}
})();
`;
new Script(bundle);
if(/<\/script/i.test(bundle)) throw Error('Script closing tag in bundle.');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/themepulse-card.js',bundle);
writeFileSync('dist/ThemePulse-kalibrering.html',read('tests/fixture.html').replace('/* CARD_CODE */',()=>bundle));
console.log('Built ThemePulse card and offline calibration fixture');
