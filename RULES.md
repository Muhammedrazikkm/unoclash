# UNO Clash — Rules & Digital Conventions

## Classic 108-Card Deck

- **76 Number Cards**: Four colors (Red, Blue, Green, Yellow) — one `0` and two each of `1–9` per color.
- **24 Colored Action Cards**: Two each of `Skip`, `Reverse`, and `Draw Two` per color.
- **8 Wild Cards**: Four `Wild` and four `Wild Draw Four`.

## Classic Gameplay Rules

1. **Dealer Selection**: Round 1 draws one card per player; highest number deals (actions/wilds = 0; ties redraw). Dealer rotates clockwise on subsequent rounds.
2. **Opening Discard Effects**:
   - Number: Left of dealer plays first.
   - Skip: Left of dealer is skipped.
   - Reverse: Direction switches to counterclockwise and the dealer starts.
   - Draw Two: Left of dealer draws 2 cards and loses their turn.
   - Wild: Left of dealer chooses the starting color and takes the first turn.
   - Wild Draw Four: Returned to the draw pile, reshuffled, and replaced.
3. **2-Player Special Rules**: Playing `Reverse` acts identically to `Skip` (the acting player goes again if the round continues).
4. **Drawing & Passing**: When drawing, if the newly drawn card is playable, you may play **only that card** or keep it and Pass. Unplayable drawn cards end your turn automatically.
5. **Wild Draw Four Legality & Challenge**: Legal only when holding zero cards matching the active color. Bluffing is allowed in Classic mode; the victim may Accept (+4) or Challenge (if bluffing, offender draws 4 and victim plays; if legal, challenger draws 6 and loses turn).
6. **Final Card Penalties**: If the winning card is `Draw Two` or `Wild Draw Four`, the penalty (and optional challenge) resolves before points are summed. If a final `Wild Draw Four` is successfully challenged, the offender draws 4 and gameplay continues.

## Documented Digital Conventions

1. **Pass-and-Play Privacy Handover**: Between human turns in multi-human matches, a full-screen handover shields all hands until the next player clicks **I'm Ready**.
2. **UNO Reaction Window & Catch Boundary**: Dropping to 1 card without pre-declaring UNO opens a neutral `UNO_REACTION_WINDOW` (in pass-and-play or when reaction window > 0) and leaves `unoVulnerable = true` until the next player commits their first gameplay action.
3. **Turn Timers**: When enabled, expiration triggers a legal default action (draw, pass, select color, accept penalty, or lowest-card swap target). Timers pause during handover, pause screens, and tab backgrounding.
4. **Draw Pile Exhaustion & Stalemate**: Top discard stays; remaining discards reshuffle into a new draw pile. If zero cards remain to draw and all players pass consecutively without progress, the round ends as a zero-point stalemate.
5. **Custom House Rules**: Strictly disabled in Classic mode. In Custom Rules mode:
   - `Wild Draw Four stacking` requires `No Bluffing` enabled (conflicts are shown explicitly without silent mutation).
   - `Seven–Zero` resolves hand swaps/rotations before evaluating round completion.
   - `Multiple Identical Cards` supports matching colored number cards played together.
