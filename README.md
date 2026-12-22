# ThemePulse

A floating button for measuring a three-column Home Assistant Masonry dashboard. It recognizes HomePulse, WeatherPulse, AutoPulse, ClimatePulse and EcoPulse, including cards in stacks. Your existing layout and controls stay in place.

<img src="assets/preview.png" width="600" alt="ThemePulse showing the three measured columns of a fictional dashboard">

## Installation

1. [Open ThemePulse in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=direhawks&repository=themepulse&category=plugin) or add `https://github.com/direhawks/themepulse` as a custom **Dashboard** repository.
2. Download ThemePulse and reload Home Assistant in your browser.
3. In the dashboard editor, choose **Add card → ThemePulse**. Save it as the **last standalone card** in the Masonry view, outside any stack. Exit edit mode.

If you manage dashboard resources in YAML, register `/hacsfiles/themepulse/themepulse-card.js` as a module. Avoid loading a second copy from a manual installation.

## Calibration

- Tap the button to move it or review a saved measurement. Hold it for 0.6 seconds to measure. Use the tablet's usual fullscreen mode at the top of the dashboard.
- The height limit is the smaller of the current footprint from the common top to the lowest visible card edge and the usable screen height after margins, rounded down in CSS pixels.
- **Gem måling** saves the reference in this browser for this view. **JSON-fil** requests a download on this device. **Kopiér mål** copies the report. No file is written to the Home Assistant server.

Reports contain geometry, card types, screen metrics, warnings and time. No sensor values, credentials or entity IDs are exported. Measure again after layout, zoom or frontend changes. This release covers calibration only.

## Development

Run `node scripts/build.mjs` to build the HACS module and an offline test dashboard. With Python Playwright and Chromium installed, run `python tests/test_demo.py -v`.
