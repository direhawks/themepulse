# ThemePulse

- Work locally first. Show an interactive preview and a brief Danish summary, then wait for explicit GO before publishing or pushing unless the task already authorizes it.
- Keep the README short, in English. Use a current screenshot with fictional data and no personal identifiers for each released design.
- Share reusable code in src. Keep user configuration, sensor bindings and actions intact.
- Exercise all five cards, keyboard controls, motion preferences and narrow layouts. Keep required GitHub Actions checks visible in GitPulse. Respect the main branch ruleset and include the version in release PRs and merge titles.
- For a release, update the version, lockfile and changelog together where applicable. Verify the downloadable asset, report checks, cleanup and limitations in Danish, and keep credentials, real device IDs, personal images, dependencies and generated output out of source control.

## Future themes

- Start from the final dashboard configuration and its tablet calibration. Keep private YAML and measurements out of the repository. Preserve every controllable entity, all gestures, sliders, modes, confirmations and existing availability rules. Test the three-column layout against the calibrated height limit without clipping, hiding controls or adding scrolling.
- Keep each theme's assets under `themes/<id>/media/`, using `icons/`, `animations/`, `backgrounds/` and `fonts/` as needed. Reserve `themes/_shared/media/icons/` for reusable state icons. Exclude `_shared` from the theme list. Deliver required media with ThemePulse and verify the installed HACS package. Do not require manual file copies.
- Inventory all supported states for each control from its Pulse card, configuration and HA capabilities. Cover every state by default, including intermediate modes, faults and custom options. Use either a status label below the control or distinct icons per state. Provide an accessible name and state for text-free controls. Never rely on color alone.
- Give `unknown` and `unavailable` separate, recognizable icons that can be shared across themes. For a new, unrecognized state, show its actual label instead of treating it as off, unknown or unavailable. Preserve live values and units for continuous controls.
- Before releasing a theme, test every control and its state variants, transitions, unexpected states and missing media. Verify that every original action remains reachable and state changes do not increase the dashboard height beyond the calibration.
