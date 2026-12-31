"""Exercise the HA user-data boundary with isolated kiosk and desktop browsers."""
import json
import os
from pathlib import Path
import unittest

from playwright.sync_api import expect, sync_playwright


FIXTURE = Path(__file__).resolve().parents[1] / "dist/ThemePulse-kalibrering.html"
FIXTURE_URL = "https://dashboard.test/" + FIXTURE.name
KEY = "themepulse.calibration.v1"
GET, SET = "frontend/get_user_data", "frontend/set_user_data"
USER = "private-user"


class Sync(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.data, self.calls, self.errors = {}, [], []
        self.fault = None

    def server(self, user, request):
        # HA determines the user from the connection, never from the payload.
        if request.get("key") == "themepulse.themes.v1./" + FIXTURE.name:
            self.assertEqual(request, {"type": GET, "key": request["key"]})
            return {"value": None}
        self.calls.append((user, request))
        if request["type"] == GET:
            if self.fault == "offline":
                raise RuntimeError("private-network-error")
            return {"value": self.data.get(user)}
        if request["type"] != SET or self.fault == "denied":
            raise RuntimeError("private-write-error")
        if self.fault != "discard":
            # A server need not preserve object key order.
            self.data[user] = json.loads(json.dumps(request["value"], sort_keys=True))

    def client(self, user=USER, tablet=False):
        p = self.browser.new_page(
            viewport={"width": 1100, "height": 680} if tablet else {"width": 1440, "height": 900},
            device_scale_factor=2 if tablet else 1, has_touch=tablet, reduced_motion="reduce")
        self.addCleanup(p.close)
        p.set_default_timeout(4500)
        p.set_default_navigation_timeout(30000)
        p.on("pageerror", lambda exc: self.errors.append(str(exc)))
        # Serve the local fixture on an isolated origin. Block all other network traffic.
        def serve(route):
            request = route.request
            if (request.url == FIXTURE_URL and request.is_navigation_request()
                    and request.frame == p.main_frame and request.method == 'GET'):
                return route.fulfill(path=FIXTURE)
            self.errors.append(request.url)
            route.abort()
        p.route("http*://**/*", serve)
        if tablet:
            p.on("download", lambda d: self.errors.append(d.suggested_filename))
            p.add_init_script("""Object.defineProperty(window, 'localStorage', {
                get() { throw new DOMException('Kiosk', 'SecurityError'); }
            });""")
        p.expose_function("haRequest", lambda request: self.server(user, request))
        p.goto(FIXTURE_URL)
        p.locator("themepulse-card").evaluate("""(el, user) => {
            delete view.themePulseExample;
            columns.firstElementChild.firstElementChild.config.entity = 'sensor.private-meter';
            el.hass = {
                user: {id:user}, callWS: window.haRequest,
                callService: () => window.haRequest({type:'unexpected-service'}),
                get states() { window.haRequest({type:'unexpected-states'}); return {}; }
            };
        }""", user)
        return p

    def tearDown(self):
        self.assertEqual(self.errors, [])
        for _, request in self.calls:
            self.assertIn(request["type"], (GET, SET))
            self.assertEqual(request["key"], KEY)
            fields = {"key", "type", "value"} if request["type"] == SET else {"key", "type"}
            self.assertEqual(set(request), fields)
            self.assertNotIn("private-", json.dumps(request))

    def measure(self, p):
        p.locator("#launcher").tap()
        p.locator("[data-do=settings]").tap()
        p.locator("[data-do=measure]").tap()
        p.locator(".hero").wait_for()
        report = p.locator("themepulse-card").evaluate("el => el.report")
        self.assertEqual(report["source"], "masonry")
        self.assertEqual([len(c["cards"]) for c in report["columns"]], [5, 5, 3])
        self.assertEqual(report["viewport"], {"width": 1100, "height": 680, "dpr": 2, "scale": 1})
        self.assertEqual(set(report), {
            "version", "time", "source", "unit", "columns", "viewport", "top", "bottom",
            "usedHeight", "availableHeight", "maxHeight", "bottomReserve", "viewportBottom",
            "free", "warnings"})
        return report

    def test_roundtrip(self):
        tablet = self.client(tablet=True)
        report = self.measure(tablet)
        self.assertFalse(any(req["type"] == SET for _, req in self.calls))
        tablet.locator("[data-do=store]").tap()
        expect(tablet.locator("#tp-title")).to_contain_text("Gemt på HA")
        self.assertEqual(self.data, {USER: report})
        self.assertEqual([req for _, req in self.calls if req["type"] == SET],
                         [{"type": SET, "key": KEY, "value": report}])
        self.assertEqual(self.calls[-1], (USER, {"type": GET, "key": KEY}))

        mac = self.client()
        mac.locator("#launcher").click()
        mac.locator("[data-do=settings]").click()
        mac.locator("[data-do=stored]").click()
        expect(mac.locator("#tp-title")).to_contain_text("Hentet fra HA")
        expect(mac.locator(".hero")).to_contain_text(f'{report["maxHeight"]} px')
        expect(mac.locator("dialog")).to_contain_text("anden skærmstørrelse")
        self.assertEqual(mac.locator("themepulse-card").evaluate("el => el.report"), report)
        with mac.expect_download() as download:
            mac.locator("[data-do=file]").click()
        self.assertEqual(download.value.suggested_filename, "ThemePulse-kalibrering.json")
        self.assertEqual(json.loads(download.value.path().read_text()), report)

        # A session change must also remove an already displayed report.
        card = mac.locator("themepulse-card")
        card.evaluate("el => { el.hass = {user:{id:'other-user'}}; }")
        expect(mac.locator("dialog")).not_to_be_visible()
        self.assertIsNone(card.evaluate("el => el.report"))

        other = self.client("other-user")
        other.locator("#launcher").click()
        other.locator("[data-do=settings]").click()
        other.locator("[data-do=stored]").click()
        expect(other.locator("#tp-title")).to_contain_text("Ingen måling på HA")
        expect(other.locator(".hero, [data-do=file]")).to_have_count(0)
        self.assertEqual(self.calls[-1], ("other-user", {"type": GET, "key": KEY}))
        self.assertEqual(self.data, {USER: report})

    def test_overwrite(self):
        tablet = self.client(tablet=True)
        report = self.measure(tablet)
        old = self.data[USER] = dict(report, time="2025-01-02T03:04:05.000Z")
        for fault in ("denied", "discard", None):
            with self.subTest(fault=fault):
                self.fault = fault
                writes = sum(req["type"] == SET for _, req in self.calls)
                tablet.locator("[data-do=store]").tap()
                expect(tablet.locator("[data-do=replace]")).to_be_visible()
                self.assertEqual(sum(req["type"] == SET for _, req in self.calls), writes)
                tablet.locator("[data-do=replace]").tap()
                title = "Kunne ikke bekræfte" if fault else "Gemt på HA"
                expect(tablet.locator("#tp-title")).to_contain_text(title)
                expect(tablet.locator("dialog")).not_to_contain_text("private-")
                self.assertEqual(self.data[USER], old if fault else report)
                self.assertEqual(sum(req["type"] == SET for _, req in self.calls), writes + 1)

    def test_fetch_retry(self):
        report = self.measure(self.client(tablet=True))
        self.data[USER] = dict(report, entity="sensor.private-meter")
        mac = self.client()
        mac.locator("#launcher").click()
        mac.locator("[data-do=settings]").click()
        for fault in ("offline", None):
            self.fault = fault
            mac.locator("[data-do=stored]").click()
            expect(mac.locator("#tp-title")).to_contain_text("Kunne ikke hente")
            expect(mac.locator("dialog")).not_to_contain_text("private-")
            expect(mac.locator(".hero, [data-do=file]")).to_have_count(0)
        self.data[USER] = report
        mac.locator("[data-do=stored]").click()
        expect(mac.locator("#tp-title")).to_contain_text("Hentet fra HA")
        self.assertTrue(all(req["type"] == GET for _, req in self.calls))

    def test_explicit_migration(self):
        report = self.measure(self.client(tablet=True))
        desktop = self.client()
        card = desktop.locator("themepulse-card")
        card.evaluate("""(el,r) => localStorage.setItem(el.key("reference"),JSON.stringify(r))""", report)
        desktop.locator("#launcher").click()
        desktop.locator("[data-do=settings]").click()
        desktop.locator("[data-do=legacy]").click()
        expect(desktop.locator("#tp-title")).to_contain_text("Lokal måling")
        self.assertEqual(self.calls, [])
        desktop.locator("[data-do=store]").click()
        expect(desktop.locator("#tp-title")).to_contain_text("Gemt på HA")
        self.assertEqual(self.data, {USER: report})
        desktop.locator("[data-do=done]").click()
        desktop.locator("#launcher").click()
        desktop.locator("[data-do=settings]").click()
        desktop.locator("[data-do=legacy]").click()
        desktop.locator("[data-do=store]").click()
        expect(desktop.locator("#tp-title")).to_contain_text("Gemt på HA")
        self.assertEqual(sum(m["type"] == SET for _,m in self.calls), 1)

    def test_changed_while_confirming(self):
        tablet = self.client(tablet=True)
        report = self.measure(tablet)
        self.data[USER] = dict(report, time="2025-01-02T03:04:05.000Z")
        tablet.locator("[data-do=store]").tap()
        expect(tablet.locator("[data-do=replace]")).to_be_visible()
        updated = self.data[USER] = dict(report, time="2025-02-02T03:04:05.000Z")
        tablet.locator("[data-do=replace]").tap()
        expect(tablet.locator("[data-do=review]")).to_be_visible()
        tablet.locator("[data-do=review]").tap()
        expect(tablet.locator("[data-do=store]")).to_be_visible()
        self.assertEqual(self.data[USER], updated)
        self.assertTrue(all(req["type"] == GET for _,req in self.calls))

    def test_cancel_pending_save(self):
        p = self.client(tablet=True)
        self.measure(p)
        card = p.locator("themepulse-card")
        card.evaluate("""el => {
            el.ha.callWS = msg => msg.type==='frontend/get_user_data'
                ? new Promise(resolve=>{window.finishRead=resolve}) : window.haRequest(msg);
        }""")
        p.locator("[data-do=store]").tap()
        p.wait_for_function("() => typeof window.finishRead === 'function'")
        p.locator("[data-do=menu]").tap()
        p.evaluate("() => window.finishRead({value:null})")
        p.locator("[data-do=settings]").click()
        expect(p.locator("[data-do=stored]")).to_be_visible()
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
