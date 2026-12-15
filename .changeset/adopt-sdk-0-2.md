---
"plan-poker": minor
---

Run on abinest 0.2.0, and give every poker session its own link.

- The plugin now requires abinest 0.2.0 or later. A 0.1.0 host keeps the previous release.
- The plugins page shows the plugin with its name, description, category and icon. The screenshot is still a placeholder from the plugin template and must be replaced before the plugin is listed in the registry.
- A session opens at its own link, the room URL with `?session=<id>`. A reload keeps the open session, the browser's back and forward buttons move between the list and sessions, and a copied link opens the same session for any member who can see the room.
- A link to a session that does not exist in the room shows "Session not found" with a way back to the list, instead of a load failure with a retry.
