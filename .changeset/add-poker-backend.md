---
"plan-poker": minor
---

Store Planning poker sessions on the server and share them live. Everyone who can see a poker room sees the same sessions, and joins, items, votes and reveals appear without a reload. Members are shown with their name and profile photo, and nobody receives another member's card before reveal. The demo data and the "Add demo sessions" action are removed.

This release adds a database migration for sessions, participants, items and votes; the plugin applies it when it starts.

Changed behavior: leaving a session, or becoming an observer, now removes a member's vote only while the item is being voted. After reveal the vote stays in the result.
