# Naming conventions

| Where                                                    | Form                | Example                                                               |
| -------------------------------------------------------- | ------------------- | --------------------------------------------------------------------- |
| Anything a visitor reads, in Arabic                      | كنوز المحراب        | page titles, header, manifest                                         |
| Anything a visitor reads, in English                     | Kunuz Al Mihrab     | page titles, OpenAPI title                                            |
| New technical names (Workers, databases, prefixes, URNs) | `kunuz-al-mihrab`   | `kunuz-al-mihrab-website-production`, `urn:kunuz-al-mihrab:problem:…` |
| Short prefixes in the browser (storage keys, events)     | `kunuz`             | `kunuz:v1:theme`, `kunuz:storage`                                     |
| Domain and hostnames                                     | `kunuzalmihrab.com` | `staging.kunuzalmihrab.com`                                           |

## Names kept on purpose

| Name                                                                                  | Why it stays                                                                                                   |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Package scope `@mihrab/*`                                                             | Internal only, never shown to visitors. Renaming touches every import in the monorepo for no user-facing gain. |
| Environment variables `MIHRAB_ENV`, `MIHRAB_ALLOW_UNVERIFIED`, `MIHRAB_DATA_DIR`      | Internal build switches used by CI and scripts.                                                                |
| "MIHRAB" in the Master prompt, Addendum V2 and the review documents in `docs/review/` | Historical records; they describe the project as it was named then.                                            |
| `"mihrab"` inside `data/licence-register.json`                                        | Data file; data files are not changed as part of a rebrand.                                                    |
