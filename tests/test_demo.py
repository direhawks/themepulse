"""Regression suite for the real ThemePulse card in the isolated Masonry fixture."""
import json
import math
import os
from pathlib import Path
import unittest

from playwright.sync_api import expect, sync_playwright


class Demo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.errors = []
        p = self.page = self.browser.new_page(
            viewport={"width": 1100, "height": 680}, device_scale_factor=2,
            has_touch=True, reduced_motion="reduce")
        p.set_default_timeout(4000)
        p.set_default_navigation_timeout(30000)
        p.on("pageerror", lambda exc: self.errors.append(str(exc)))
        fixture = Path(__file__).resolve().parents[1] / "dist/ThemePulse-kalibrering.html"
        url = "https://dashboard.test/ThemePulse-kalibrering.html"
        p.route(url, lambda route: route.fulfill(path=fixture))
        p.goto(url)
        self.launcher = p.locator("#launcher")
        self.card = p.locator("themepulse-card")
        self.dialog = self.card.locator("dialog")

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def action(self, name):
        self.dialog.locator(f'[data-do="{name}"]').tap()

    def measure(self):
        self.launcher.tap()
        self.action("settings")
        self.action("measure")
        self.dialog.locator(".hero").wait_for()
        return self.card.evaluate("el => el.report")

    def test_state(self):
        p = self.page
        rect = self.launcher.bounding_box()
        point = {"x": rect["x"] + rect["width"]/2, "y": rect["y"] + rect["height"]/2}
        cdp = p.context.new_cdp_session(p)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
        self.dialog.locator(".load,.hero").first.wait_for()
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        self.action("store")
        expect(self.dialog.locator("#tp-title")).to_contain_text("Gemt")
        p.reload()
        self.launcher.tap()
        self.action("settings")
        self.action("stored")
        self.dialog.locator(".hero").wait_for()
        # Simulate a kiosk with no clipboard access and verify both export paths.
        p.evaluate("""() => {
            Object.defineProperty(navigator,'clipboard',{value:undefined});
            document.execCommand = () => false;
        }""")
        self.action("copy")
        report = json.loads(self.dialog.locator("textarea").input_value())
        self.assertEqual(report["source"], "demo")
        with p.expect_download() as download:
            self.action("file")
        self.assertEqual(download.value.suggested_filename, "ThemePulse-kalibrering.json")
        self.assertEqual(json.loads(download.value.path().read_text()), report)
        self.action("close")
        self.launcher.tap()
        self.action("move")
        p.keyboard.press("ArrowRight")
        self.assertGreater(self.dialog.locator(".marker").bounding_box()["x"], rect["x"])
        self.action("cancel")
        expect(self.launcher).to_be_visible()
        self.assertEqual(self.launcher.bounding_box(), rect)

    def test_energy(self):
        self.page.locator("ecopulse-card").evaluate("""el => {
            const wrapper = el.parentElement;
            wrapper.config.entity = 'sensor.private_meter';
            el.shadowRoot.querySelector('ha-card').textContent = 'private_meter';
            const layer = document.createElement('ha-skeleton-overlay');
            layer.style.display = 'block';
            wrapper.append(layer);
            layer.append(el);
        }""")
        report = self.measure()
        cols = report["columns"]
        self.assertEqual([len(c["cards"]) for c in cols], [5, 5, 3])
        self.assertEqual({item["type"] for col in cols for item in col["cards"]},
                         {"HomePulse", "WeatherPulse", "ClimatePulse", "EcoPulse", "AutoPulse"})
        self.assertEqual(cols[2]["cards"][1]["type"], "EcoPulse")
        self.assertNotIn("private_meter", json.dumps(report))
        self.assertEqual(report["viewport"]["width"], 1100)
        self.assertEqual(report["viewport"]["dpr"], 2)
        self.assertAlmostEqual(cols[0]["cards"][1]["gap"], 8, delta=.01)
        self.assertEqual(report["maxHeight"], math.floor(max(c["height"] for c in cols)))
        self.assertAlmostEqual(report["usedHeight"], cols[1]["height"], delta=.02)
        self.action("close")
        self.page.locator("ecopulse-card").evaluate("el => el.style.height='720px'")
        big = self.measure()
        self.assertLess(big["free"], 0)
        self.assertEqual(big["maxHeight"], math.floor(680 - big["top"] - big["bottomReserve"]))
        self.assertTrue(big["warnings"])

    def test_gallery(self):
        p = self.page
        self.assertTrue(p.evaluate("""() => {
            const Card = customElements.get('themepulse-card');
            const entry = window.customCards.find(c=>c.type === 'themepulse-card');
            const settings = Card.getConfigForm();
            const card = document.createElement(entry.type);
            card.setConfig({type:'custom:'+entry.type,...Card.getStubConfig()});
            return entry.name==='ThemePulse' && card.size===46 && card.getCardSize()===0 &&
                settings.schema[0].name==='size' && settings.schema[0].selector.number.mode==='slider';
        }"""))
        masonry = p.locator("hui-masonry-view")
        masonry.evaluate("e => e.lovelace.editMode=true")
        self.launcher.tap()
        expect(self.dialog).to_contain_text("redigering")
        expect(self.dialog.locator('[data-do="store"]')).to_have_count(0)
        self.action("close")
        masonry.evaluate("e => e.lovelace.editMode=false")
        columns = masonry.locator("#columns")
        columns.evaluate("e => e.classList.add('placing')")
        p.evaluate("() => {window.pending = columns.firstElementChild.firstElementChild; pending.remove()}")
        self.launcher.tap()
        self.action("settings")
        self.action("measure")
        self.dialog.locator(".load").wait_for()
        columns.evaluate("e => e.classList.remove('placing')")
        p.wait_for_timeout(1200)
        expect(self.dialog.locator(".load")).to_be_visible()
        p.evaluate("() => columns.firstElementChild.prepend(pending)")
        self.dialog.locator(".hero").wait_for()
        p.set_viewport_size({"width": 1040, "height": 670})
        self.action("store")
        expect(self.dialog).to_contain_text("ændret")
        self.action("close")
        columns.evaluate("""e => {
            const [a,b] = e.children;
            b.append(...a.children);
            a.remove();
        }""")
        self.assertEqual(len(self.measure()["columns"]), 2)
        expect(self.dialog.locator('[data-do="store"]')).to_have_count(0)

    def test_responsive(self):
        for width, height in [(320, 620), (680, 620), (1440, 900)]:
            with self.subTest(width=width):
                self.page.set_viewport_size({"width": width, "height": height})
                self.assertTrue(self.page.evaluate("""() =>
                    document.documentElement.scrollWidth <= innerWidth &&
                    document.documentElement.scrollHeight <= innerHeight"""))
                r = self.measure()
                self.assertEqual(r["viewport"]["width"], width)
                self.assertLessEqual(r["maxHeight"], min(r["usedHeight"], r["availableHeight"]))
                self.assertTrue(self.dialog.evaluate("el => el.scrollWidth <= el.clientWidth"))
                self.dialog.locator("summary").tap()
                self.assertTrue(self.dialog.evaluate("el => el.scrollWidth <= el.clientWidth"))
                self.assertEqual(self.card.evaluate("el => el.shadowRoot.getAnimations().length"), 0)
                self.action("close")

        # A kiosk may deliberately use a non-default page scale.
        cdp = self.page.context.new_cdp_session(self.page)
        cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor": 1.25})
        report = self.measure()
        v = report["viewport"]
        self.assertEqual(v["scale"], 1.25)
        self.assertAlmostEqual(v["height"], 900/1.25, delta=.01)
        self.assertEqual(report["maxHeight"], math.floor(v["height"]-report["top"]-8))
        self.action("store")
        expect(self.dialog.locator("#tp-title")).to_contain_text("Gemt")

    def test_homepulse(self):
        # A standalone ThemePulse card is not required, even in a stack.
        p = self.page
        p.evaluate("""() => {
            const anchor = columns.children[1].querySelector('homepulse-card');
            const host = anchor.parentElement;
            const stack = document.createElement('hui-vertical-stack-card');
            stack.style.display = 'block';
            stack.attachShadow({mode:'open'}).innerHTML = '<div id="root"></div>';
            host.append(stack);
            stack.shadowRoot.firstElementChild.append(anchor);
            const hass = controller.ha;
            controller.parentElement.remove();
            view.cards = [...columns.querySelectorAll('hui-card')];
            window.openPulse = action => customElements.get('themepulse-card')
                .openFromHomePulse({anchor,hass,action});
            window.detachPulse = () => anchor.remove();
            window.anchorGeometry = () => [host.getAttribute('style'),
                anchor.getBoundingClientRect().toJSON(),
                columns.getBoundingClientRect().toJSON()];
        }""")
        before = p.evaluate('anchorGeometry()')
        self.assertFalse(p.evaluate("openPulse('other')"))
        self.assertTrue(p.evaluate("openPulse('menu')"))
        expect(self.launcher).to_be_hidden()
        expect(self.dialog.locator("#tp-title")).to_contain_text("Vælg tema")
        expect(self.dialog).to_contain_text("Original")
        expect(self.dialog.locator("[data-do=move]")).to_have_count(0)
        self.assertEqual(p.evaluate('anchorGeometry()'), before)
        p.keyboard.press("Escape")
        expect(self.card).to_have_count(0)
        self.assertTrue(p.evaluate("openPulse('calibrate')"))
        # The touch release can land on the newly opened backdrop.
        self.dialog.dispatch_event("click", {"detail": 1, "clientX": 1, "clientY": 1})
        self.dialog.locator(".hero").wait_for()
        report = self.card.evaluate("el => el.report")
        self.assertEqual([len(c["cards"]) for c in report["columns"]], [5, 5, 3])
        self.assertEqual(report["columns"][1]["cards"][0]["type"], "HomePulse")
        self.assertEqual(p.evaluate('anchorGeometry()'), before)
        self.action("store")
        expect(self.dialog.locator("#tp-title")).to_contain_text("Gemt på HA")
        self.action("done")
        expect(self.card).to_have_count(0)
        self.assertTrue(p.evaluate("openPulse('menu')"))
        self.action("settings")
        self.action("stored")
        expect(self.dialog.locator("#tp-title")).to_contain_text("Hentet fra HA")
        self.assertEqual(self.card.evaluate("el => el.report"), report)
        self.action("close")
        expect(self.card).to_have_count(0)
        p.evaluate('view.lovelace.editMode=true')
        self.assertTrue(p.evaluate("openPulse('calibrate')"))
        expect(self.dialog).to_contain_text('redigering')
        p.evaluate("view.lovelace.editMode=false; openPulse('menu'); openPulse('menu')")
        expect(self.dialog).to_have_count(1)
        p.evaluate("detachPulse()")
        expect(self.card).to_have_count(0)
        self.assertFalse(p.evaluate("openPulse('menu')"))

    def test_stack(self):
        # Three vertical stacks, with slotted cards and a separate floating controller.
        p = self.page
        p.evaluate("""() => {
            delete view.themePulseExample;
            for(const col of columns.children) {
                const items = [...col.children].filter(c=>!c.querySelector('themepulse-card'));
                const stack = document.createElement('hui-vertical-stack-card');
                const group = document.createElement('hui-card');
                stack.style.display = 'block';
                stack.attachShadow({mode:'open'}).innerHTML =
                    '<style>#root{display:grid;gap:8px} hui-card{display:block} [hidden]{display:none}</style><div id="root"></div>';
                stack.shadowRoot.lastElementChild.append(...items);
                group.append(stack);
                col.prepend(group);
            }
            view.cards = [...columns.querySelectorAll('hui-card')];
            for(const wrap of view.cards) {
                const o=document.createElement('ha-skeleton-overlay');
                o.style.cssText='display:block;height:100%';
                o.attachShadow({mode:'open'}).innerHTML='<div style="display:contents"><slot></slot></div>';
                o.append(wrap.firstElementChild);
                wrap.append(o);
            }
        }""")
        self.assertEqual(self.card.evaluate("el=>el.closest('hui-card').offsetHeight"), 0)
        report = self.measure()
        self.assertEqual(report["source"], "masonry")
        self.assertEqual([len(c["cards"][0]["parts"]) for c in report["columns"]], [5, 5, 3])
        self.assertEqual(self.dialog.locator("tbody tr").count(), 13)
        self.assertEqual(self.dialog.locator("tbody tr td:first-child").all_text_contents().count("EcoPulse"), 1)
        before = p.evaluate("() => [...columns.children].map(c=>c.firstElementChild.getBoundingClientRect().toJSON())")
        self.action("close")
        self.card.evaluate("el=>el.closest('hui-card').remove()")
        self.assertEqual(before, p.evaluate("() => [...columns.children].map(c=>c.firstElementChild.getBoundingClientRect().toJSON())"))


if __name__ == "__main__":
    unittest.main()
