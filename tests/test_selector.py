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
              window.saved=null;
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
            p.evaluate("anchor.setConfig({...anchor.cfg,background_color:'#879abc'})")
            choose("original")
            self.assertFalse(p.evaluate("anchor.active"))
            self.assertEqual(wall.evaluate("el=>el.style.backgroundImage"), "")
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#123456")
            choose("live")
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#879abc")
            menu()
            expect(p.locator("[data-pick^=u]")).to_have_text("Aften <test>")
            p.locator("#originalTheme").click()
            p.locator("#replaceOriginal").click()
            p.wait_for_function("saved.active==='original'")
            choose("75")
            choose("original")
            self.assertEqual(p.evaluate("anchor.cfg.background_color"), "#879abc")
            self.assertEqual(p.evaluate("anchor.cfg.groups[0].items[0].tap_action.data.color"), "#cccccc")
            self.assertEqual(p.evaluate("saved.custom.length"), 1)
            browser.close()
