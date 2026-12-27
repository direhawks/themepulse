# ThemePulse

Select, mix and save styles for a three-column Home Assistant Masonry dashboard from HomePulse or a standalone button. ThemePulse recognizes HomePulse, WeatherPulse, AutoPulse, ClimatePulse, EcoPulse and TrashPulse, including cards in stacks. Your existing layout and controls stay in place.

<img src="assets/selector.png" width="410" alt="ThemePulse selector with a fictional selection and the profile mixer button">

[Compare all 12 themes](assets/themes.png) · [View the calibration example](assets/preview.png)

## Installation

1. [Open ThemePulse in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=direhawks&repository=themepulse&category=plugin) or add `https://github.com/direhawks/themepulse` as a custom **Dashboard** repository.
2. Download ThemePulse and reload Home Assistant in your browser.
3. In [HomePulse](https://github.com/direhawks/homepulse) 1.8.0 or later, edit or add a button and choose **Type → Theme selector**. No entity is required. If a standalone ThemePulse card is present, remove that card to hide the floating button. Keep the ThemePulse resource installed.

For a floating button instead, choose **Add card → ThemePulse** as the last standalone card in the Masonry view, outside any stack. Exit edit mode before testing either option.

If you manage dashboard resources in YAML, register `/hacsfiles/themepulse/themepulse-card.js` as a module. Avoid loading a second copy from a manual installation.

## Card editor preview

ThemePulse mirrors the current dashboard background, theme variables and card width (when identifiable) into Home Assistant’s card editor preview. Original remains active during editing to protect your dashboard configuration. The option is enabled by default; toggle **Synkroniser dashboard-preview** in the ThemePulse menu for this browser.

## Calibration

- **Bland temaer** combines a style per Pulse app with optional HomePulse icons and clock, palette, background and opacity. Choose Original for an app to leave its surfaces unchanged. Save a named mix or edit it later.
- Tap for the theme list and saved measurements. Choose Original, a built-in preset or a named personal palette. ThemePulse remembers the selection for this HA user and view. Original follows the current dashboard. Entering edit mode selects Original and keeps it active after Done. Use **Gem som nyt tema** to save supported appearance settings under a separate name. This is not a YAML backup. Actions, layout, native cards and sensor values stay in Home Assistant. Hold for about a second and release to measure. Use the tablet's usual fullscreen mode at the top of the dashboard.
- The height limit is the smaller of the current footprint from the common top to the lowest visible card edge and the usable screen height after margins, rounded down in CSS pixels.
- On the tablet, select **Gem på HA** and wait for **Gemt på HA**. The card reads back the reference to verify it. No browser download is needed on the tablet.
- On a computer signed in to the same Home Assistant instance and user account, open ThemePulse, choose **Hent fra HA** and then **JSON-fil**. The original measurements are preserved, even on a different screen.

Home Assistant stores one reference per user in frontend user data. Replacing it requires confirmation. No separate server file or additional integration is needed. Button placement stays local. To transfer an earlier v1.0 calibration, select **Tidligere lokal måling → Gem på HA** in the original browser and view.

Reports contain geometry, card types, screen metrics, warnings and time. No sensor values, credentials or entity IDs are exported. Measure again after layout, zoom or frontend changes.

## Development

Run `node scripts/build.mjs` to build the HACS module and an offline dashboard with simulated HA storage. With Python Playwright and Chromium installed, run `python -m unittest discover -s tests -v`.

### Motion

Open **Ydeevne** in the theme menu. Balanced (default) caps continuous CSS effects at 30 FPS. Choose Original for native timing or pause individual card types for comparison. Settings stay in this browser and do not change dashboard YAML. Local GIF icons can be frozen separately. Install WeatherPulse 1.3.0 and ClimatePulse 1.4.0 or later for canvas pacing. Live camera streams and media players are outside these controls.

**Brugerdefineret** remembers independent limits for each card type (Original, static or 5–60 FPS, plus 90 and 120 FPS for EcoPulse and TrashPulse on compatible displays). Suggested limits are 30 for EcoPulse, 25 for WeatherPulse and 15 for the rest. Weather scenes and humidity waves retain their native ceilings of 25 and 20 FPS. Switching profiles keeps your custom limits.


Select a TrashPulse design in the profile mixer and adjust its frame rate under **Ydeevne**. Requires TrashPulse 1.1.0 or later.
The eight new collection designs require TrashPulse 1.3.0. Local theme backgrounds take precedence over the shared tile colour.
With TrashPulse 1.3.1 or later, the mixer reads available designs from the installed card. A fallback list is available during startup.
