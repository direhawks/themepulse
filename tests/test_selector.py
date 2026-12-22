"""Profiles use their own HA user-data key and preserve HA bindings."""
import os
from pathlib import Path
import unittest

from playwright.sync_api import expect, sync_playwright


class Selector(unittest.TestCase):
    def test_select_save_and_restore(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
            p = browser.new_page(viewport={"width": 360, "height": 650}, reduced_motion="reduce")
            p.set_default_timeout(3500)
            p.set_content('<hui-masonry-view><div id="columns"><div class="column">'
                          '<homepulse-card></homepulse-card></div></div></hui-masonry-view>')
            p.add_script_tag(path=str(Path(__file__).parents[1] / "dist/themepulse-card.js"))
            p.evaluate("""() => {
              const anchor=window.anchor=document.querySelector('homepulse-card');
              anchor.attachShadow({mode:'open'});
              anchor.cfg={background_color:'#123456',groups:[{items:[{kind:'theme',
                entity:'sensor.private',tap_action:{data:{color:'#cccccc'}}}]}]};
              anchor.setConfig=c=>anchor.cfg=c;
              anchor.setThemePulseState=v=>anchor.active=v;
              window.saved={version:1,active:'live',original:{},custom:[]};
              anchor.hass={user:{id:'demo'},callWS:async m=>{
                if(!m.key.startsWith('themepulse.themes.v1.'))throw Error();
                if(m.type==='frontend/get_user_data')return {value:structuredClone(saved)};
                if(m.type==='frontend/set_user_data')window.saved=structuredClone(m.value);
              }};
              const tp=customElements.get('themepulse-card');
              window.show=()=>tp.openFromHomePulse({anchor,hass:anchor.hass,action:'menu'});
              tp.attachSelector(anchor);
            }""")

            def menu():
                # Native dialog close events remove the previous controller asynchronously.
                expect(p.locator("themepulse-card")).to_have_count(0)
                p.evaluate("show()")
                p.locator("dialog[open] #newTheme").wait_for()

            def choose(key):
                menu()
                p.locator('dialog[open] [data-pick="' + key + '"]').press("Enter")
                expect(p.locator("dialog[open]")).to_have_count(0)

            choose("72")
            self.assertTrue(p.evaluate("anchor.active"))
            self.assertNotIn("private", p.evaluate("JSON.stringify(saved)"))
            self.assertNotIn("#cccccc", p.evaluate("JSON.stringify(saved)"))
            menu()
            p.locator("#newTheme").click()
            p.locator("#themeName").fill("Aften <test>")
            p.locator('[data-part="icons"]').select_option("75")
            p.locator('[data-part="ecopulse-card"]').select_option("63")
            p.locator('[data-part="climatepulse-card"]').select_option("original")
            p.locator('[data-part="wall"]').select_option("custom")
            p.locator('[data-part="wallColor"]').fill("#345678")
            p.locator('[data-part="wallOpacity"]').fill("50")
            p.locator('[data-part="tileOpacity"]').fill("0")
            p.locator("#tint").check()
            p.locator("#personal button").click()
            p.wait_for_function("saved.custom.length===1")
            self.assertEqual(p.evaluate("saved.custom[0].base"), "72")
            mix = p.evaluate("saved.custom[0].mix")
            self.assertEqual(mix["icons"], "75")
            self.assertEqual(mix["tileOpacity"], 0)
            self.assertEqual(mix["ecopulse-card"], "63")
            self.assertEqual(mix["climatepulse-card"], "original")
            wall = p.locator("hui-masonry-view")
            self.assertIn("52, 86, 120", wall.evaluate("el=>el.style.backgroundImage"))
            menu()
            p.locator("dialog[open] #editTheme").click()
            expect(p.locator('[data-part="wallOpacity"]')).to_have_value("50")
            p.locator('dialog[open] .close').click()
            p.evaluate("document.querySelector('#columns').classList.add('edit-mode')")
            p.wait_for_function("!anchor.active && saved.active==='original'")
            self.assertEqual(wall.evaluate("el=>el.style.backgroundImage"), "")
            p.evaluate("""() => {
              anchor.setConfig({...anchor.cfg,background_color:'#879abc'});
              document.querySelector('#columns').classList.remove('edit-mode');
              window.dispatchEvent(new Event('focus'));
            }""")
            menu()
            expect(p.locator("dialog[open] [data-pick=original]")).to_have_attribute("aria-pressed","true")
            expect(p.locator("dialog[open] [data-pick=live], #originalTheme")).to_have_count(0)
            expect(p.locator("dialog[open] [data-pick^=u]")).to_have_text("Aften <test>")
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#879abc")
            p.locator("dialog[open] #saveTheme").click()
            p.locator("#themeName").fill("Efter redigering")
            p.locator("#personal button").click()
            p.wait_for_function("saved.custom.length===2 && anchor.active")
            self.assertIsNone(p.evaluate("saved.original"))
            wall.evaluate("el=>el.lovelace={editMode:true}")
            p.wait_for_function("saved.active==='original' && !anchor.active")
            p.evaluate("anchor.setConfig({...anchor.cfg,background_color:'#234567'})")
            wall.evaluate("el=>el.lovelace.editMode=false")
            choose(p.evaluate("saved.custom[1].id"))
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#879abc")
            choose("original")
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#234567")
            # Legacy snapshots must never override the real dashboard, even on focus.
            p.evaluate("""() => {
              saved.original=saved.custom[1].snapshot;
              window.dispatchEvent(new Event('focus'));
            }""")
            menu()
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#234567")
            p.locator("dialog[open] .close").click()
            choose("75")
            choose("original")
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#234567")
            self.assertEqual(p.evaluate("anchor.cfg.groups[0].items[0].tap_action.data.color"), "#cccccc")
            self.assertEqual(p.evaluate("saved.custom.length"), 2)
            browser.close()

    def test_artwork_for_configured_images_and_states(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
            p = browser.new_page(reduced_motion="reduce")
            p.set_content('<hui-masonry-view><div id="columns"><div class="column">'
                          '<homepulse-card></homepulse-card></div></div></hui-masonry-view>')
            p.add_script_tag(path=str(Path(__file__).parents[1] / "dist/themepulse-card.js"))
            p.evaluate("""() => {
              const anchor=document.querySelector('homepulse-card');
              const root=anchor.attachShadow({mode:'open'});
              const kinds=['theme','light','lock','camera','printer','button','button','light'];
              const states=['on','on','locked','active','idle','off','off','off'];
              anchor.cfg={groups:[{items:kinds.map((kind,i)=>({kind,name:['','','','','','Plast','Alarm',''][i],
                entity:'sensor.test_'+i}))}]};
              root.innerHTML=kinds.map((k,i)=>`<div class="tile" data-kind="${k}" data-state="${states[i]}">
                <button class="control" data-item="0:${i}"><span class="icon">${i===7?'<ha-icon></ha-icon>':
                '<img alt=""><span class="image-mask"></span>'}</span></button></div>`).join('');
              let store=null;
              anchor.hass={user:{id:'demo'},callWS:async m=>{
                if(m.type==='frontend/get_user_data')return {value:structuredClone(store)};
                store=structuredClone(m.value);
              }};
              const tp=customElements.get('themepulse-card');
              window.show=()=>tp.openFromHomePulse({anchor,hass:anchor.hass,action:'menu'});
              window.art=(i,state)=>{
                const tile=root.querySelectorAll('.tile')[i];
                if(state)tile.dataset.state=state;
                const icon=tile.querySelector('.icon');
                return [getComputedStyle(icon,'::before').backgroundImage,
                  getComputedStyle(icon,'::after').content,getComputedStyle(icon.firstElementChild).opacity];
              };
              tp.attachSelector(anchor);
            }""")
            for key in [*range(61, 70), 72, 75, 76, "original"]:
                p.evaluate("show()")
                p.locator(f'dialog[open] [data-pick="{key}"]').click()
                expect(p.locator("dialog[open]")).to_have_count(0)
                icons = p.evaluate("Array.from({length:8},(_,i)=>art(i))")
                if key == "original":
                    self.assertTrue(all(a == "none" and opacity == "1" for a, _, opacity in icons))
                    break
                self.assertTrue(all(a.startswith('url("data:image/svg+xml') and opacity == "0"
                                    for a, _, opacity in icons), key)
                self.assertTrue(p.evaluate("""()=>art(2,'locked')[0]!==art(2,'unlocked')[0]
                    &&art(1,'unknown')[0]!==art(1,'unavailable')[0]
                    &&new Set(['active','private','detection_off'].map(s=>art(3,s)[1])).size===3
                    &&art(4,'paused')[1]!==art(4,'printing')[1]"""), key)
                p.evaluate("art(1,'on')")
            browser.close()
