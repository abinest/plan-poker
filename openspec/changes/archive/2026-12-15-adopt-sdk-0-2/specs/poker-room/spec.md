# Spec Delta

## ADDED Requirements

### Requirement: The plugin describes itself on the plugins page
The plugin manifest MUST give the plugin a name, a one-sentence description of at most 200 characters and the category `project-management`, and MUST require a host and SDK of 0.2.0 or later. The repository MUST hold a PNG icon and 1 to 8 screenshots that pass the packing check, so the registry can show them on the host's plugins page.

#### Scenario: Plugins page
- **WHEN** an admin opens the plugins page of a host where plan-poker is installed
- **THEN** plan-poker is shown with its name and description, under the Project management category

#### Scenario: Older host
- **WHEN** a host older than 0.2.0 checks a plan-poker release with these fields
- **THEN** it treats the release as incompatible and does not install it

#### Scenario: Packing
- **WHEN** the plugin is packed for release
- **THEN** packing succeeds, and it fails when the icon or the screenshots are missing or invalid
