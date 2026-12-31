# Changelog

## 1.10.3

Reduce the size of embedded artwork while preserving original image dimensions and transparency.

## 1.10.2

Show dashboard preview sync as a labelled on/off switch with keyboard support and an explicit state indicator.

## 1.10.1

Replace the entire AutoPulse scene when a car theme is active. Add local dashboard thumbnails, refresh and confirmed deletion to the personal gallery.

## 1.10.0

Add a responsive car gallery with one-tap selection. Remove the theme mixer and preserve existing saved profiles. Move editor preview sync, calibration and saved measurements to the settings gear. Replace the twelve built-in presets and their artwork. Sort both pickers by name and retain stored preset references.

## 1.9.1

Discover the TrashPulse catalogue at runtime, keep a fallback and preserve selections during deferred loading.

## 1.9.0

Update TrashPulse designs and migrate retired collection presets without invalidating saved profiles.

## 1.8.0

Select ten new animated TrashPulse scenes in the mixer. Preserve local tile colour overrides.

## 1.7.0

Add TrashPulse to the profile mixer and frame clock. Existing profiles keep their original defaults.

## 1.6.5

- Offer 90 and 120 FPS for EcoPulse in the custom performance profile. Keep existing preferences and all other card limits unchanged.

## 1.6.4

- Mirror the live Original dashboard background, inherited theme variables and Masonry card width in the Home Assistant card editor preview, including stack cards. Toggle the browser-local preference in ThemePulse. No changes to the saved card or editor configuration.

## 1.6.3

- Wait for visibility before starting motion. Remove stale canvas subscriptions when a card is hidden, removed or changes rate. Skip FlapPulse internals during theme discovery.

## 1.6.2

- Avoid duplicate visibility and animation scans and redundant timer cancellations without changing frame deadlines.

## 1.6.1

- Group nearby animation deadlines without changing saved profiles or per-card rates.

## 1.6.0

- Choose local FPS limits per card type in Ydeevne → Brugerdefineret. Preserve the existing profile, switches and artwork.
- Schedule independent frame deadlines so the 30 FPS profile can display 25 FPS weather scenes without rounding down to 15.

## 1.5.0

- Add six local motion profiles, individual card switches, GIF freeze and a shared clock for visible dashboard animations. No changes to dashboard configuration or calibration.

## 1.4.1

- Check for private files and generated output in CI.

## 1.4.0

- Original now follows the current Home Assistant dashboard, including edits made after installing ThemePulse.
- Entering dashboard edit mode switches to Original and keeps it selected after Done and reload. Named themes remain available.
- Save the current supported appearance as a named theme with **Gem som nyt tema**. The manual refresh and overwrite controls have been removed.

## 1.3.1

- Apply the selected style to supported HomePulse controls even when they use configured images, animated icons or state-specific overrides. Original restores the configured artwork.
- Distinguish camera privacy, detection, printer and unavailable states. Improve contrast in forecasts and theme the vehicle scene, climate controls and energy display.
- Keep the existing dashboard configuration and native media controls. Reload the dashboard after updating ThemePulse. HomePulse 1.8.0 remains compatible.

## 1.3.0

- Choose from 12 bundled looks (61–69, 72, 75 and 76). Mix individual Pulse cards, HomePulse icons and clock, palette, background and opacity in **Bland temaer**.
- Save and edit named profiles per Home Assistant user and view. Choose **Original** to restore the saved appearance or **Opdatér Original** to replace it from the underlying dashboard.
- Update HomePulse to 1.8.0 for automatic restoration and button status. Reload both resources after installation. Profiles store supported visual settings only. Native media controls, entities, actions and calibration remain separate.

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

