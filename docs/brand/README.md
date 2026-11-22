# Brand reference

**[Brand guidelines](guidelines.md)**: logo use, colour, type, graphic devices, photography, voice, and how to apply them to the website, posters and social posts.

Source-of-truth images that drive the visual language of the app:

| File                   | What it is                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `social-cue-logo.png`  | The "THE SOCIAL CUE." stamp-card logo. Six stamps over a chunky condensed wordmark. Defines the palette and the perforated-card aesthetic.                          |
| `floor-reference.jpeg` | Photo-real top-down floor plan provided by the owner. Used to inform desk-top layout: board strip on top, pool tables in the middle, PS4 private room on the right. |

The runtime logo files are transparent PNG cuts of that artwork in `public/` (`logo-lockup`, `logo-stacked`, `logo-wordmark`, `logo-mark`; `-clear` for light surfaces, `-dark` for dark ones), rendered by `src/components/brand/Logo.tsx`.
