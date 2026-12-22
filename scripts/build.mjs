import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read = file=>readFileSync(file,'utf8').trimEnd();
const version = read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)$/m)?.[1];
if(!version) throw Error('Missing release version');
const manifest=JSON.parse(read('hacs.json'));
if(manifest.filename!=='themepulse-card.js'||manifest.content_in_root||!manifest.hide_default_branch)
  throw Error('HACS must install the release asset');
const panel=read('src/panel.js').replace('/* THEMEPULSE_CSS */',()=>read('src/panel.css'));
const bundle=`// ThemePulse ${version} • Masonry calibration for Home Assistant
(() => {
'use strict';
if (customElements.get('themepulse-card')) return;
${read('src/geometry.js')}

${read('src/storage.js')}

${panel}

customElements.define('themepulse-card',ThemePulseCard);
window.customCards = window.customCards || [];
if (!window.customCards.some(card=>card.type==='themepulse-card')) {
  window.customCards.push({
    type:'themepulse-card',name:'ThemePulse',preview:false,
    documentationURL:'https://github.com/direhawks/themepulse#installation',
    description:'Flytbar knap til måling af et dashboard med tre Masonry-kolonner.'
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
