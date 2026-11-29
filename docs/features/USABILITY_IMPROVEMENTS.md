# Registration usability improvements

## Why this change

Two participants described registration as unclear and the interface as crowded. The existing form presented account, identity and beneficiary details together. Local validation messages were also being replaced by the generic API error for code 2000, while unrelated errors marked the phone field invalid.

This change builds on `aboooo69d/MawraidUI` main at `8577b871a219feb648ab6cf8cc0a152852d14283`. It keeps the established branding, Tajawal, RTL, theme controls and authentication contracts.

## Resulting behavior

- Consumer registration has three short steps: account, identity, and beneficiary details. Previous/next navigation retains entered values and the accepted identity image.
- Provider registration has two steps: account and business details. Provider-type loading, retry and unavailable-type recovery remain supported.
- Field-specific Arabic validation focuses the first invalid input. API failures still use the existing API error dictionary.
- Password visibility, autocomplete, explicit image requirements and clear account-type choices make the next action easier to identify.
- Verification status explains the disabled submit button. Expiry and failed requests require fresh verification. Compact Turnstile sizing fits narrow forms.
- Login preserves the existing guest-stock and order-continuation flow.

## Verification

| Check | Result |
| --- | --- |
| Baseline suite | 193 tests passed |
| Final suite | 211 tests passed across 24 files |
| New consumer / provider / login tests | 8 / 4 / 6 passed |
| Production build | Passed |
| Local Chromium UI checks | 42 passed: seven states at widths 320, 390 and 1280, in light and dark themes |
| Horizontal overflow, missing description targets, small primary form buttons | None in the checked states |
| Existing API modules / App routing / package dependencies | Unchanged |

Browser registration submissions and Turnstile were mocked locally. The checks verify UI behavior and payload preservation; they do not verify real registration, SMS delivery or account approval. No participant completion-time improvement has been measured yet.

## Review images

- [Mobile, light](../usability-qa/registration-mobile-light.png)
- [Mobile, dark](../usability-qa/registration-mobile-dark.png)
- [Identity step](../usability-qa/registration-identity.png)
- [Desktop](../usability-qa/registration-desktop.png)

## Review branch

`feature/usability-improvements` is a review branch. Its exact name is disabled under `git.deploymentEnabled` in `vercel.json`, following [Vercel's Git configuration](https://vercel.com/docs/project-configuration/git-configuration#gitdeploymentenabled). Other branches retain the default deployment behavior. The existing API rewrite is unchanged. Merge and production release are separate decisions.
