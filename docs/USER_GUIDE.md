# UNO Clash — User Guide

## Getting Started

- **Quick Play**: Starts a 4-player Classic match against Medium AI in one click.
- **Single Player**: Play against 1–7 AI opponents with selectable difficulties (`Easy`, `Medium`, `Hard`) and personalities (`Balanced`, `Aggressive`, `Defensive`, `Strategic`, `Unpredictable`).
- **Local Pass & Play**: Play with 2–8 friends on one device. Between turns, a privacy handover screen hides all cards until the next player clicks **I'm Ready**.
- **Mixed Game**: Combine humans and AI bots across 2–8 seats.
- **Online P2P Room (`/online`)**: Create a room and share a 6-character code (or invite link) to play live over WebRTC via PeerJS signaling + STUN/TURN, with configurable Match Time Limits (5, 10, 15, 30 min, or No Limit) and optional AI backfill.
- **Practice Mode**: Noncompetitive play with live move hints and explanations for unplayable cards.
- **Interactive Tutorial**: 20 guided stages covering matching, action cards, Wild Draw Four challenges, UNO calls, and scoring.

## Controls & Keyboard Shortcuts

- **Left / Right Arrows**: Navigate cards in your hand.
- **Enter**: Play the currently focused card.
- **D**: Draw a card (when it is your turn).
- **P**: Keep drawn card and Pass (when allowed).
- **U**: Declare UNO!
- **Escape**: Pause or resume the match.
- **1–4**: Choose Red, Blue, Green, or Yellow during Wild color selection.

## Known Limitations

- Online P2P mode uses serverless host-relayed WebRTC (PeerJS signaling + STUN/TURN); it requires internet connectivity during play, has no persistent game database, and exposes full match state to the host's browser.
- Local profiles, leaderboards, and daily challenges are stored in browser IndexedDB/LocalStorage and are not tamper-proof or cloud-synced.
- Local pass-and-play privacy protects against shoulder-surfing on screen, not against inspecting browser developer tools.
