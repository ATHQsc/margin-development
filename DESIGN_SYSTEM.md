# Appearance and motion

Margin uses Segoe UI, its existing six project tabs and a matte-black default. All nine themes share the same dimensions, navigation and keyboard behavior. Settings → Appearance previews each theme using its actual canvas, sidebar, surface, border and text tokens.

## Themes

| Theme | Canvas | Scheme |
| --- | --- | --- |
| Matte Black | `#0c0c0c` | dark |
| Midnight | `#0b1018` | dark |
| Graphite | `#202124` | dark |
| OLED | `#000000` | dark |
| Paper | `#f5f3ee` | light |
| Snow | `#ffffff` | light |
| Forest | `#101713` | dark |
| Vice City | `#191322` | dark |
| Nord | `#2e3440` | dark |

The registry in `src/appearance-registry.json` supplies the palettes, accent presets and defaults. `src/theme.css` derives tokens for inputs, dialogs, previews, selection, focus, scrollbars, disabled controls and semantic messages. Place colors in these two files. Theme previews use the registry, including while another theme is active. Preserve the pixels in document images and rendered PDF pages.

Theme default, Neutral, Blue, Green, Purple, Amber and Red are supported accents. Each preset has light and dark values. Accents identify focus, selection and primary actions. Processing states also have text labels. Maintain 4.5:1 contrast for normal text and 3:1 for focus indicators. Use native radios for the theme grid and a checkmark for the selected theme.

## Motion

`src/motion.css` defines feedback, menu, dialog, theme, sidebar and navigation tokens. Refined uses 80 ms presses, 110 ms hover feedback, 135 ms tooltips, 160 ms menus, 125 ms content entrances, 175 ms theme changes, a 155 ms dialog entrance and a 165 ms sidebar transition. Subtle shortens transitions and removes spatial travel. Off, the app's Reduce motion option and the operating system's reduced-motion preference remove nonessential animations.

Bind navigation motion to explicit changes in view, project or editor. Polling, saving preferences and document indexing must preserve focus and avoid replaying the entrance. Escape closes dialogs immediately and restores focus. Opposite light/dark palettes switch immediately to preserve legibility. The native Windows folder picker and select popups use system interaction behavior.

In Refined, the selected tab underline moves to its new target over 160 ms. Subtle and Off place it immediately. Only the content beneath the tabs enters on navigation. The command field takes focus when its native modal opens. Its results share the dialog entrance.

Anchor the command palette near the top of the window. Keep the field stationary while the list changes height and return focus to the invoking control on Escape.
