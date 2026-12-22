# Changelog

## 1.1.0

- Save a three-column calibration to Home Assistant under the current user. Open it on another device signed in to the same account and export the original JSON there.
- Read the saved data back to verify it. Ask before replacing an existing reference, and offer a retry if Home Assistant cannot confirm a save.
- Transfer a previous local measurement explicitly from the original browser. The button position remains device-specific.

## 1.0.0

First public release of ThemePulse for Home Assistant.

- Install the dashboard card through HACS and add it as the last standalone card in a Masonry view.
- Tap the floating button to move it or review a saved calibration. Hold it to measure all three columns, card sizes, gaps, zoom and available height.
- Save a reference in this browser, copy the measurements or download a JSON file on this device.
- Keep the dashboard's original appearance and controls. This release adds calibration only.
