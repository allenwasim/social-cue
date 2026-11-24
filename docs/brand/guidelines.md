# The Social Cue — Brand guidelines

How the brand looks, sounds and behaves, everywhere: the website, posters, Instagram posts, menus and signage. Everything here is drawn from the logo the venue already has (six postage stamps over a 3D striped wordmark). Nothing is invented on top of it.

The website (`/home`) is the reference build. When a rule here and the site disagree, fix whichever is wrong.

## 1. The brand in one breath

**The Social Cue is a recreational lounge near Calicut Beach: board games, pool, carrom and a private projector lounge. Good games. Great company.**

| We are                                       | We are not                          |
| -------------------------------------------- | ----------------------------------- |
| Warm, unhurried, a place for slow evenings   | A loud bar or a nightclub           |
| Playful and nostalgic: a '70s game room      | Neon "gamer" or esports styling     |
| Local and personal: staff who teach you      | Corporate, chain-like, salesy       |
| Honest and concrete: real tables, real hours | Hype ("ultimate destination", "#1") |

**The idea behind the look: postage from a good night out.** Every game is a stamp on a sheet. The lounge is the postmark. The '70s sunrise is the mood. These three images drive every visual decision below.

## 2. Logo

### Versions

| File (in `public/`)       | What it is                     | Use it for                                     |
| ------------------------- | ------------------------------ | ---------------------------------------------- |
| `logo-lockup-clear.png`   | Stamp grid beside the wordmark | Wide spaces on light backgrounds               |
| `logo-stacked-clear.png`  | Stamp row over the wordmark    | Square-ish spaces on light backgrounds         |
| `logo-wordmark-clear.png` | Wordmark only                  | When the stamps already appear nearby          |
| `logo-mark-clear.png`     | The six stamps only (2 × 3)    | App icons, stickers, very small sizes          |
| `logo-*-dark.png`         | Maroon recoloured to cream     | Maroon, teal, crimson and charcoal backgrounds |

- **Clear space:** keep at least the height of one stamp empty on every side.
- **Minimum size:** 120 px wide on screen (stacked: 44 px tall), 30 mm wide in print. Below that, use the six-stamp mark.
- **On photos:** never place the logo directly on a busy photo. Put it on a paper or teal plate. The website's teal **logo tab** (top-left corner, rounded bottom-right) is the standard plate, matching the teal footer.
- **Plates:** teal or paper, not maroon. On maroon, the crimson and rust stamps sink into the background.

**Don't:** recolour or reorder the stamps · rotate or tilt the logo (tilting is for photos and cards, not the logo) · stretch it · add glows, gradients or outlines · put the clear (maroon) logo on a dark background · rebuild the wordmark in a font.

## 3. Colour

Every colour comes from the logo. The hex values below were sampled from the artwork and live as tokens in `src/styles/tokens.css`.

### Core

| Name        | Hex       | Token                       | Role                                                                  |
| ----------- | --------- | --------------------------- | --------------------------------------------------------------------- |
| Paper       | `#FAF6EE` | `--color-paper`             | The page. Most surfaces are paper.                                    |
| Cream       | `#F1E6CB` | `--color-brand-cream`       | The stamps' inline stripe; text on teal; secondary surfaces           |
| Maroon      | `#7D2A27` | `--color-brand-maroon`      | Brand ink: headlines, primary dark buttons                            |
| Maroon deep | `#5A1816` | `--color-brand-maroon-deep` | The wordmark's own shade: outlines, printed shadows, text on marigold |
| Ink         | `#1E2A38` | `--color-ink`               | Body text (use `--color-ink-soft` `#4A5667` for long copy)            |

### The six stamps

Each stamp in the logo owns a colour and a game. Use them as fills, bands and accents, never all at once in one small space.

| Stamp      | Colour   | Hex       | Token                    |
| ---------- | -------- | --------- | ------------------------ |
| Dice       | Teal     | `#0B6072` | `--color-brand-teal`     |
| Cards      | Marigold | `#EE9800` | `--color-brand-marigold` |
| 8-ball     | Olive    | `#5E6D33` | `--color-brand-olive`    |
| Carrom     | Rust     | `#BC3E03` | `--color-brand-rust`     |
| Controller | Crimson  | `#9C2327` | `--color-brand-crimson`  |
| Projector  | Charcoal | `#302E2F` | `--color-brand-charcoal` |

**Proportions:** roughly 60% paper and cream, 20% maroon and ink, 20% stamp colours. On the website each section owns one stamp colour (its headline highlight and accents). Teal and crimson are the two colours strong enough to carry a full-width band.

### Contrast rules (WCAG AA)

Measured ratios. Normal text needs 4.5:1; large display text (24 px+, or 19 px+ bold) needs 3:1.

| Text on background              | Ratio           | Verdict                                 |
| ------------------------------- | --------------- | --------------------------------------- |
| Maroon on paper                 | 8.7             | Any size                                |
| Rust / olive on paper           | 5.1 / 5.3       | Any size                                |
| Teal / crimson on paper         | 6.7 / 7.3       | Any size                                |
| Paper on teal                   | 6.7             | Any size                                |
| Cream on teal                   | 5.8             | Any size                                |
| Paper on crimson / rust / olive | 7.3 / 5.1 / 5.3 | Any size                                |
| Cream on rust                   | 4.4             | **Large only** (use paper for body)     |
| Marigold on teal                | 3.1             | **Large display only** (headlines)      |
| Marigold on crimson             | 3.4             | **Large display only**                  |
| Maroon on marigold              | 4.1             | **Large only** (use maroon deep)        |
| Maroon deep on marigold         | 5.8             | Any size: the rule for marigold buttons |
| Marigold on paper               | 2.1             | **Never as text.** Fills only.          |
| Ink on stamp yellow             | 8.7             | Any size: text selection, the band line |

**Status colours** are functional. Green `#2E7D5B` means free and red `#C73E3A` means in use, the same as in the staff app. On the website, a bill being settled is yellow `#E8C547` (the staff app uses orange). Use them only where they mean status (on the website, the live floor), never as decoration, and always with the word (Available, Occupied, Billing), so the floor still reads for visitors who can't tell red from green. Tags set the word in bold on a light tint of its colour, in a deeper shade of the same colour (at least 4.5:1).

## 4. Typography

Three typefaces, each with a job.

| Face              | Job                                              | Weights / styles            |
| ----------------- | ------------------------------------------------ | --------------------------- |
| **Mexcellent 3D** | The marquee: headlines and big numbers           | One style (caps, 3D inline) |
| **Fraunces**      | The voice: kickers, buttons, sub-heads, taglines | Roman 700/800, italic 800   |
| **Inter**         | Reading: body copy, navigation, UI               | 400 / 500 / 600 / 700       |

**Mexcellent 3D** (`public/fonts/mexcellent-3d.woff`) is the logo's lettering, so it is the brand's loudest voice. Rules:

- Capitals only (the font has no lowercase).
- 24 px / 24 pt minimum. Below that the stripes clog. It is never used for body copy, buttons, form fields or anything over two lines in a row.
- **Two-tone headlines** are the signature: the lead words in maroon (or paper on a band), the key phrase in the section's stamp colour. "PICK YOUR **GAME!**", "WHAT IS **THE SOCIAL CUE?**". One highlight per headline.
- **The highlighter** belongs to the closing band alone: its giant "SIX WAYS TO PLAY" is printed in the site's text-selection colours, ink letters on a stamp-yellow block, as if someone had just dragged across it. The block is as tall as the type, with a thin crimson rim above and below, and runs unbroken from copy to copy; each star is selected with the words, in their ink.
- Never fake bold or italic, add outlines or shadows, or change letter spacing. The 3D effect is built in.

**Fraunces italic 800** is the friendly '70s italic for kickers ("Board games, pool & a private lounge in Calicut"), button labels and taglines. **Fraunces roman 800** handles addresses and card names.

**Inter** handles everything people read at length: 17–19 px on the web, line height 1.55–1.6, measure under 60 characters.

Web sizes (fluid between a 360 px phone and a 1440 px desktop): hero 46–116 px, section headline 37–74 px, card title 25–32 px, body 16.5–19 px.

## 5. Graphic devices

These devices, used with restraint, are what make a page feel like The Social Cue. They are built as reusable code in `src/components/brand/` and `src/styles/stampEdge.module.css`.

1. **The stamp.** Photos and cards are printed as stamps: a paper margin with a perforated edge cut as real holes (the background shows through). Tilt stamps by 1–2°, alternating direction, with a soft shadow that follows the perforation. Keep faces and text away from the edge.
2. **The postmark.** A round photo ringed with set text, like a cancellation mark: "THE SOCIAL CUE • KUTTICHIRA • CALICUT • GOOD GAMES • GREAT COMPANY •". Use it for one featured photo or carousel per piece.
3. **The sunrise.** Concentric arcs of marigold → rust → crimson → maroon, opening into teal (at the start of a piece) or paper (at the end). It frames a beginning and an ending, so use it at most twice per piece and never as wallpaper.
4. **The sticker.** A marigold 18-point starburst carrying one short fact in maroon-deep Mexcellent ("OPEN DAILY TILL 1 AM", a date, a price). One per view, rotated about 8°, slapped on a corner.
5. **Sticker buttons and cards.** Pills and cards with a 2 px maroon-deep outline and a solid offset shadow with no blur, like a printed sticker. Labels on stamp-colour bars (Mexcellent on a solid bar) work the same way in footers and on posters.

6. **The symbol print.** A faint wallpaper of the six stamp icons that makes a surface read as printed stock (`SymbolPrint`, or `print` on a website section): paper ink at 11% on the teal bands, maroon ink at 10% on the white sections (the hero, "Pick your game!", the private lounge, "Find us"). Keep it off the live floor and the reviews, so status and quotes stay clean, and never put it behind long text. Fade it in where it meets a section without it. Phones draw it at 70% size with a little more ink, so a narrow screen shows as dense a print as a wide one.

7. **The ticket.** Events only, so they never read as one more set of game stamps. A paper admit-one ticket: a stamp-colour stub (teal, rust, olive and crimson in turn) with the weekday, the day and month in Mexcellent and "ADMIT ONE" running up its foot; a dashed tear line with a half-moon notch cut from each edge; and the paper side with the date and time in the stub's colour (Fraunces italic), the title in maroon Mexcellent, the entry fee, a few lines of copy, a poster or photo if there is one, and a marigold sticker button (the event's link, or the lounge's phone number). The outline and printed shadow follow the notches. A past event is a used ticket: charcoal stub with the year in place of "ADMIT ONE", a softer outline, and "See more" only when it has a link.

**The six stamp icons** (dice, cards, 8-ball, carrom board, controller symbols, projector) are line drawings in paper on their stamp's colour (`StampIcon`). Use them to label the six ways to play, never as generic decoration (the symbol print is the one exception).

**The live floor** draws each table from above in brand colours, framed as a stamp with its name underneath: board-game tables as golden wood with a teal game board and the logo's dice (never a carrom board — the lounge leads with board games), pool tables with olive cloth and dark wood rails, the private room with its screen and console. A free table stays plain paper; a table in use is tinted red and one being billed yellow, so the floor reads at a glance. A bold tag above each drawing says it in words (Available, Occupied with the time played, or Billing), and the table's name sits underneath. No icons and no solid colour blocks: the tint and the word are enough. Keep reds out of the drawings themselves, so red only ever means "in use".

## 6. Photography and video

- **Real nights at the lounge.** People mid-game, warm pendant light, wood tables and cane chairs. The best shots show a second activity behind the first (cards in front, pool behind).
- **Avoid:** empty rooms (they read as property listings), stock photos, cold or blue grading, heavy filters, and screens without people.
- **Crops:** 16:9 for the hero, 4:3 for cards, circles for the postmark. Crop each photo for its slot rather than centre-cropping.
- **Video** is ambience, not content: 5–8 second silent loops with no text overlays, cropped to the frame they play in.
- **Files:** WebP with a JPEG fallback, plus an 800 px variant for small screens (see `src/assets/photos/`).

## 7. Voice and tone

Write the way the staff talk: short, warm, concrete.

| Do                                                      | Don't                                                          |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| "Doors open today at 5:00 pm — see you tonight."        | "We are currently closed. Please visit during business hours." |
| "Staff will happily teach you the rules."               | "Expert game masters on hand for an elevated experience."      |
| "Rack up for a quick frame or settle in for the night." | "Unleash your inner champion!"                                 |
| "4 board game tables · 3 premium pool tables"           | "100+ games!" (unless someone has counted them)                |

- **Words we use:** lounge, frame, the shelf, rack up, game night, slow evenings, pull up a chair.
- **Words we avoid:** gaming hub, ultimate, destination, unleash, epic, vibe check. No emoji in headlines.
- **Numbers only when true.** Count the tables. Quote the hours from `src/lib/venue.ts`.
- **Names:** "The Social Cue" in full on first mention. Say "Calicut" in conversation and "Kozhikode" in addresses; use both somewhere on every page, because people search with both.
- **Every state gets a sentence.** Closed, loading, offline and "no results" each get a line in this voice, never a blank.
- **Say less.** One sentence under a headline, one line on a card. If a paragraph is needed, the page is explaining too much; let the photos and buttons do it.
- **Guest reviews are quoted, never written.** Copy them word for word from Google, keep the guest's spelling ("Unmatched Vibeesssss"), mark any cut with "…", and show first name plus surname initial. Only real reviews, only with their real rating.

## 8. Motion (web)

- No stock reveals. Headings, lines, buttons and whole sections are simply there; a fade-and-lift on every block reads as a template.
- Two entrances, each owned by one section and acting out what it shows, each played once the first time it scrolls into view. The game stamps are pressed onto the page one after another: each comes down from just above the paper, lands with a slight squash and settles at its tilt. The lounge porthole opens like a projector lens, picture first, then its rings. A third section does not borrow either of them, and the hero never waits for anything.
- Stickers lift 2 px on hover and press flat on click.
- One living pixel: the pulsing dot on the "Live tables" button. No second one.
- The closing band is always moving: its giant headline drifts sideways and the 8-ball rolls on their own, both pick up speed as the band scrolls past, and the ticker runs underneath. Nothing else on the page moves on its own except the photo carousel, whose postmark ring turns once a minute and holds still while someone is looking at the photos.
- Visitors who ask for reduced motion get none of it: no reveals, no sliding or spinning, no ticker, no autoplaying carousel or clips.

## 9. Applying the brand

**Instagram post (4:5).** Paper background. One stamp-framed photo, tilted. A two-tone Mexcellent headline (two lines at most). One starburst for the key fact (date, time or price). The stacked logo at the foot on a paper plate. No more than two stamp colours plus maroon.

**Event poster.** Same recipe, plus the sunrise across the bottom third with the details on the paper dome. Write the hours and the address in full: Bavootty Haji Rd, Kuttichira, Kozhikode.

**Link preview (1200 × 630).** What a shared link shows, so it must read at chat size, about 400 px wide. The website card is the hero in miniature: the teal logo tab in the top-left corner, the kicker and the two-tone headline on the left, the game-night photo as a tilted stamp rising out of the sunrise with the "Open daily till 1 am" starburst, and `socialcue.in` underneath. The staff card is deliberately different, so it is never mistaken for the public one: charcoal with the paper symbol print, the cream logo, "STAFF PANEL" in paper and marigold, and the drawn floor as a paper stamp. Both are made in `src/share-cards/`; see the runbook.

**Events on the website.** "What's on" sits between the teal "What is The Social Cue?" band and "Pick your game!", on the cream tint, whenever there are events to show, with no line of copy under the headline. Games are stamps; events are tickets (see the ticket device above), in a carousel that swipes sideways on phones. Write titles the way the staff talk ("Catan night", not "Ultimate Catan Showdown").

**Staff panel, dark theme.** The same palette as the staff link preview: charcoal surfaces (the projector stamp, `#302E2F`, over a deeper `#1F1D1E` page), cream text (the colour the wordmark turns on dark plates), and the cream logo. What is selected (the current page, the active filter, the headline stat) sits on the teal plate in cream; the primary button is a marigold sticker with maroon-deep lettering, as on the website; focus rings and links are marigold. Status colours are lifted so their tags still pass 4.5:1. Components paint with role tokens (`--color-strong`, `--color-action`, `--color-accent`, `--color-info`, `--color-ink-rgb` for hairlines), never raw hex, so the light theme is unaffected. The website stays light.

**Menu and signage.** Paper or cream stock, maroon Fraunces for item names, Inter for descriptions, stamp-colour label bars for categories.

## 10. Where things live

| Asset                                              | Location                                     |
| -------------------------------------------------- | -------------------------------------------- |
| Logo files                                         | `public/logo-*.png`                          |
| Marquee font                                       | `public/fonts/mexcellent-3d.woff`            |
| Colour, type and shadow tokens                     | `src/styles/tokens.css`                      |
| Stamp icons, starburst, sunrise arcs, symbol print | `src/components/brand/`                      |
| Stamp perforation                                  | `src/styles/stampEdge.module.css` (`.stamp`) |
| Venue facts (hours, phone, address)                | `src/lib/venue.ts`                           |
| Source artwork                                     | `docs/brand/social-cue-logo.png`             |

Keep the font licence for Mexcellent 3D with these files, and check it covers any new use (print runs, merchandise) before going ahead.
