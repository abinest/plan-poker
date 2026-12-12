# Spec Delta

## REMOVED Requirements

### Requirement: The plugin schema declares no models
**Reason**: Sessions, participants, items and votes are now stored on the server, so the Prisma schema declares models, enums and relations and a migration is added.
**Migration**: The schema, the migration, `storage: true` and the migration run at start are defined by the `poker-storage` capability.
