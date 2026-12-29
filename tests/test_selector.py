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
                p.locator("dialog[open] #saveTheme:enabled").wait_for()

            def choose(key):
                menu()
                names = p.locator('dialog[open] .builtins .choice span')
                expect(p.locator("dialog[open] .builtins img")).to_have_count(12)
                p.locator("dialog[open] .builtins img").evaluate_all("imgs => Promise.all(imgs.map(img => img.decode()))")
                expect(names.last).to_have_text("SpongeBob")
                self.assertEqual(names.all_text_contents()[-12:], [
                    "Bloody Gore", "Commodore 64", "CRT Green", "Cyberpunk", "Deep Sea",
                    "Deep Space", "Moon Theme", "Neon Lights", "Northern Lights",
                    "Pizza Galore", "Radioactive", "SpongeBob",
                ])
                p.locator('dialog[open] [data-pick="' + key + '"]').press("Enter")
                expect(p.locator("dialog[open]")).to_have_count(0)

            p.evaluate("""() => {
              anchor.style.cssText='display:block;width:300px;height:180px;background:#224466';
              anchor.shadowRoot.innerHTML='<div style="background:#ffaa00;height:85px">Dashboard</div>';
            }""")
            choose("72")
            self.assertTrue(p.evaluate("anchor.active"))
            self.assertNotIn("private", p.evaluate("JSON.stringify(saved)"))
            self.assertNotIn("#cccccc", p.evaluate("JSON.stringify(saved)"))
            menu()
            expect(p.get_by_text("Bland temaer")).to_have_count(0)
            p.locator("#saveTheme").click()
            p.locator("#themeName").fill("Aften <test>")
            p.locator("#personal button").click()
            p.wait_for_function("saved.custom.length===1")
            self.assertEqual(p.evaluate("saved.custom[0].base"), "72")
            self.assertNotIn("mix", p.evaluate("saved.custom[0]"))
            wall = p.locator("hui-masonry-view")
            menu()
            p.locator('.personal img').evaluate('img => img.decode()')
            self.assertEqual(p.locator('.personal img').evaluate('img=>img.naturalWidth'),320)
            before = p.evaluate("saved.custom[0].thumbnail")
            p.evaluate("anchor.style.background='#336622'")
            p.locator('#refreshImage').click()
            expect(p.locator('dialog[open]')).to_have_count(0)
            self.assertNotEqual(before, p.evaluate("saved.custom[0].thumbnail"))
            menu()
            p.locator("dialog[open] #editTheme").click()
            expect(p.locator("[data-part]")).to_have_count(0)
            p.locator("#tint").check()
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
            menu()
            expect(p.locator('.personal .remove')).to_have_count(2)
            p.locator('.remove').first.click()
            p.get_by_text('Annuller', exact=True).click()
            expect(p.locator('.personal .remove')).to_have_count(2)
            p.locator('.remove').first.click()
            p.locator('#confirmDelete').click()
            p.wait_for_function("saved.custom.length===1 && saved.active==='original'")
            choose(p.evaluate("saved.custom[0].id"))
            menu()
            p.locator('.remove').click()
            p.locator('#confirmDelete').click()
            p.wait_for_function("!saved.custom.length && !anchor.active && saved.active==='original'")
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
                self.assertTrue(all(a.startswith(('url("data:image/svg+xml', 'url("data:image/webp')) and opacity == "0"
                                    for a, _, opacity in icons), key)
                self.assertTrue(p.evaluate("""()=>art(2,'locked')[0]!==art(2,'unlocked')[0]
                    &&art(1,'unknown')[0]!==art(1,'unavailable')[0]
                    &&new Set(['active','private','detection_off'].map(s=>art(3,s)[1])).size===3
                    &&art(4,'paused')[1]!==art(4,'printing')[1]"""), key)
                p.evaluate("art(1,'on')")
            browser.close()

    def test_motion(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
            p = browser.new_page(viewport={"width":360,"height":700})
            p.set_default_timeout(4000)
            p.route('https://dashboard.test/**',lambda r:r.fulfill(content_type='text/html',body="""
              <hui-masonry-view><div id="columns"><div class="column">
              <homepulse-card></homepulse-card><ecopulse-card></ecopulse-card>
              <weatherpulse-card></weatherpulse-card><climatepulse-card></climatepulse-card>
              <autopulse-card></autopulse-card></div></div></hui-masonry-view>"""))
            p.goto('https://dashboard.test/')
            p.add_script_tag(path=str(Path(__file__).parents[1] / "dist/themepulse-card.js"))
            p.evaluate("""() => {
              window.cards=[...document.querySelector('.column').children];
              for(const c of cards){
                c.cfg={};
                c.style.display='block';
                c.attachShadow({mode:'open'}).innerHTML='<style>@keyframes slide{to{transform:translateX(10px)}}div{height:20px;animation:slide 2s infinite}</style><div></div>';
              }
              window.anchor=cards[0];
              anchor.shadowRoot.innerHTML+='<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">';
              anchor.hass={user:{id:'demo'},callWS:async()=>({value:null})};
              const tp=customElements.get('themepulse-card');
              tp.attachSelector(anchor);
              tp.openFromHomePulse({anchor,hass:anchor.hass,action:'menu'});
              window.times=()=>cards.map(c=>c.shadowRoot.getAnimations()[0].currentTime);
            }""")
            p.locator('[data-do=performance]').click()
            p.wait_for_function('cards.every(c=>c.pulseFrameClock?.rate===30)')
            # The 30 FPS profile must allow a 25 Hz weather scene.
            p.evaluate('''() => {
              window.ticks=0;
              window.stopScene=cards[2].pulseFrameClock.subscribe(()=>ticks++,25);
            }''')
            p.wait_for_timeout(1000)
            assert p.evaluate('stopScene();ticks') >= 19
            # A stale subscriber must stop even if the card forgot to unsubscribe.
            p.evaluate('''() => {
              window.oldClock=cards[1].pulseFrameClock;
              window.staleTicks=0;
              oldClock.subscribe(()=>staleTicks++,30);
            }''')
            p.locator('[value=ecopulse-card]').uncheck()
            p.wait_for_function('cards[1].pulseFrameClock?.rate===0')
            before=p.evaluate('oldClock.subscribe(()=>staleTicks++,30);staleTicks')
            a=p.evaluate('times()')
            p.wait_for_timeout(200)
            b=p.evaluate('times()')
            assert p.evaluate('staleTicks')==before
            assert a[1]==b[1] and all(a[i]<b[i] for i in [0,2,3,4])
            p.locator('#rate').select_option('0')
            a=p.evaluate('times()')
            p.wait_for_timeout(180)
            assert a==p.evaluate('times()')
            assert p.evaluate("anchor.shadowRoot.querySelector('img').src.startsWith('data:image/png')")
            assert p.evaluate("JSON.parse(localStorage.getItem('themepulse.motion.v1')).rate===0")
            p.locator('[value=ecopulse-card]').check()
            p.locator('#rate').select_option('-1')
            p.wait_for_function("cards.every(c=>c.shadowRoot.getAnimations()[0].playState==='running')")
            assert p.evaluate("anchor.shadowRoot.querySelector('img').src.startsWith('data:image/gif')")
            p.evaluate("cards[1].style.display='none'")
            p.wait_for_function("cards[1].pulseFrameClock?.rate===0")
            p.evaluate("cards[1].style.display='block'")
            p.wait_for_function("!cards[1].pulseFrameClock")
            profile=p.locator('#rate')
            profile.select_option(label='Brugerdefineret')
            limits='cards.map(c=>c.pulseFrameClock?.rate??-1)'
            assert p.evaluate(limits)==[15,30,25,15,15]
            eco=p.locator('[data-card-rate=ecopulse-card]')
            assert eco.locator('option').all_text_contents()==[
                'Original','Statisk','5 FPS','10 FPS','15 FPS','20 FPS','25 FPS','30 FPS','45 FPS','60 FPS','90 FPS','120 FPS']
            for rate in [90,120]:
                eco.select_option(str(rate))
                assert p.evaluate(limits)==[15,rate,25,15,15]
            eco.select_option('30')
            eco.focus()
            eco.press('ArrowDown')
            p.locator('[data-card-rate=weatherpulse-card]').select_option('0')
            p.locator('[data-card-rate=autopulse-card]').select_option('-1')
            assert p.evaluate(limits)==[15,45,0,15,-1]
            assert p.evaluate("JSON.parse(localStorage.getItem('themepulse.motion.v1')).rates['ecopulse-card']===45")
            profile.select_option('15')
            assert p.evaluate(limits)==[15]*5
            profile.select_option(label='Brugerdefineret')
            assert p.evaluate(limits)==[15,45,0,15,-1]
            assert p.locator('#motion').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            browser.close()

    def test_motion_deadlines(self):
        # Exercise 30 seconds without wall-clock drift or a screen refresh dependency.
        import subprocess
        source = Path(__file__).parents[1] / "src/motion.js"
        subprocess.run(["node", "-e", source.read_text() + """
          const assert=require('node:assert/strict');
          let clockTime=0, deadline, callback, jitter=0, clears=0;
          const performance={now:()=>clockTime};
          function setTimeout(fn,ms){callback=fn;deadline=clockTime+ms;return 1}
          function clearTimeout(){clears++;callback=null}
          const clock=Object.create(MotionClock.prototype);
          clock.clients=new Map();
          clock.tick=clock.tick.bind(clock);
          const rates=[30,25,15,15,15], counts=rates.map(()=>0);
          const stops=rates.map((rate,i)=>clock.subscribe(t=>{
            counts[i]++;
            jitter=Math.max(jitter,Math.abs(t-counts[i]*1000/rate));
          },rate));
          let calls=0;
          while(deadline<=30000){clockTime=deadline;callback();calls++}
          assert.deepEqual(counts,[900,750,450,450,450]);
          assert.equal(calls,1200);
          assert.equal(clears,rates.length-1);
          assert.ok(jitter<=4.51);
          clockTime+=5000;
          callback();
          assert.deepEqual(counts,[901,751,451,451,451]);
          stops.forEach(stop=>stop());
          assert.equal(callback,null);
        """],check=True)

    def test_preview_mirrors_original_dashboard_and_cleans_up(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
            p = browser.new_page(viewport={"width": 1200, "height": 800})
            p.set_default_timeout(4500)
            p.set_content('<home-assistant></home-assistant>')
            p.add_script_tag(path=str(Path(__file__).parents[1] / "dist/themepulse-card.js"))
            p.evaluate("""() => {
                const shell=document.querySelector('home-assistant').attachShadow({mode:'open'});
                shell.innerHTML='<hui-root></hui-root>';
                const root=shell.querySelector('hui-root').attachShadow({mode:'open'});
                root.innerHTML=`<hui-view-container style="display:block;background-color:#26333e">
                  <hui-view-background style="display:block;position:absolute;opacity:.65;background:linear-gradient(#8194af,#273543) center/cover no-repeat"></hui-view-background>
                  <hui-masonry-view style="display:block;--primary-background-color:#202b35;--primary-text-color:#f0e2d4;color:#f0e2d4;font-family:serif">
                    <div id="columns"><div class="column" style="width:392px">
                      <hui-card style="display:block;width:384px"><homepulse-card></homepulse-card></hui-card>
                    </div></div></hui-masonry-view>
                </hui-view-container>`;
                window.shell=shell;window.wall=root.querySelector('hui-view-background');
                window.view=root.querySelector('hui-masonry-view');
                view.lovelace={editMode:false};
                const wrapper=view.querySelector('hui-card');
                wrapper.config={type:'vertical-stack',cards:[{type:'custom:homepulse-card'}]};
                const anchor=wrapper.querySelector('homepulse-card');
                anchor.cfg={groups:[{items:[{kind:'theme'}]}]};
                anchor.attachShadow({mode:'open'});
                anchor.setConfig=c=>anchor.cfg=c;
                anchor.setThemePulseState=()=>{};
                window.saved={version:1,active:'original',original:null,custom:[]};
                window.requests=[];
                anchor.hass={user:{id:'demo'},callWS:async m=>{
                  requests.push(m.type);
                  if(m.type==='frontend/get_user_data')return {value:structuredClone(saved)};
                  saved=structuredClone(m.value);
                }};
                customElements.get('themepulse-card').attachSelector(anchor);
                window.openEditor=()=>{
                  const dialog=document.createElement('hui-dialog-edit-card');
                  dialog._params={cardConfig:wrapper.config};
                  dialog.attachShadow({mode:'open'}).innerHTML='<style>.element-preview{width:500px;background:#111} hui-card{display:block;padding:10px} .editor{background:#aaa}</style><div class="editor">Edit</div><div class="element-preview"><hui-card></hui-card></div>';
                  shell.append(dialog);window.editor=dialog;
                };
                window.readPreview=()=>{
                  const preview=editor.shadowRoot.querySelector('.element-preview');
                  const css=getComputedStyle(preview),layer=getComputedStyle(preview,'::before');
                  return {base:css.backgroundColor,image:layer.backgroundImage,opacity:layer.opacity,
                    text:css.getPropertyValue('--primary-text-color').trim(),
                    width:preview.firstElementChild.getBoundingClientRect().width,
                    editor:getComputedStyle(editor.shadowRoot.querySelector('.editor')).backgroundColor,
                    sheets:editor.shadowRoot.adoptedStyleSheets.length};
                };
            }""")
            p.evaluate("openEditor()")
            self.assertEqual(p.evaluate("readPreview().sheets"), 0)
            # Original edit mode can be a JS property only (no added class).
            p.evaluate("view.lovelace.editMode=true")
            p.wait_for_function("readPreview().sheets===1")
            result = p.evaluate("readPreview()")
            self.assertEqual(result["base"], "rgb(38, 51, 62)")
            self.assertIn("rgb(129, 148, 175)", result["image"])
            self.assertEqual(result["opacity"], "0.65")
            self.assertEqual(result["text"], "#f0e2d4")
            self.assertEqual(result["width"], 384)
            self.assertEqual(result["editor"], "rgb(170, 170, 170)")
            p.evaluate("wall.style.backgroundImage='linear-gradient(red, blue)'")
            p.wait_for_function("readPreview().image.includes('rgb(255, 0, 0)')")
            # Dialog re-render and close must not retain an injected sheet.
            p.evaluate("editor.remove()")
            p.wait_for_function("readPreview().sheets===0")
            p.evaluate("openEditor()")
            p.wait_for_function("readPreview().sheets===1")
            p.evaluate("view.lovelace.editMode=false")
            p.wait_for_function("readPreview().sheets===0")
            self.assertEqual(p.evaluate("readPreview().base"), "rgb(17, 17, 17)")
            self.assertNotIn("frontend/set_user_data", p.evaluate("requests"))
            # The preference is local and can be disabled from the normal menu.
            p.evaluate("""() => {
                const anchor=view.querySelector('homepulse-card');
                customElements.get('themepulse-card').openFromHomePulse({anchor,hass:anchor.hass,action:'menu'});
            }""")
            expect(p.locator('[data-do=preview],[data-do=measure],[data-do=stored]')).to_have_count(0)
            p.get_by_role('button', name='Indstillinger', exact=True).press('Enter')
            expect(p.locator('[data-do=measure]')).to_be_visible()
            control = p.get_by_role('switch', name='Synkroniser dashboard-preview')
            expect(control).to_be_checked()
            expect(control.locator('b')).to_have_text('Til')
            control.locator('small').click()
            expect(control).not_to_be_checked()
            expect(control.locator('b')).to_have_text('Fra')
            control.press('Space')
            expect(control).to_be_checked()
            expect(control).to_be_focused()
            control.press('Enter')
            expect(control).not_to_be_checked()
            expect(control.locator('b')).to_have_text('Fra')
            p.locator('themepulse-card dialog').press("Escape")
            p.evaluate("view.lovelace.editMode=true")
            p.wait_for_timeout(450)
            self.assertEqual(p.evaluate("readPreview().sheets"), 0)
            browser.close()
