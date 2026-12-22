# Changelog

## 1.2.0

- Open ThemePulse from a HomePulse 1.7.0 or newer **Theme selector** button. Keep the ThemePulse module installed and remove the standalone card if you no longer want a floating button.
- Tap for the theme list and saved measurements. Hold for half a second and release to calibrate. Original is the only theme in this release.
- Measure the complete three-column dashboard, including the HomePulse card that opened the dialog. The standalone button remains available.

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
