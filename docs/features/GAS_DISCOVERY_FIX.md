# Gas discovery: available records incorrectly hidden

## Verified cause

On 2026-11-29, the public `/api/v1/stocks?in_stock=true&page=1&page_size=100` response from `mawarid-v1.vercel.app` contained three available records. Their `type.slug` was `refill` and `type.provider_type_id` was `1`; `/api/v1/provider-types` identified that provider category as `gaz`. `stock_details` was null.

The Gas page filtered these records through `getResourceTheme`, which recognized `gaz` and `gas` but not `refill`. The browser therefore displayed zero results despite receiving three records successfully. A successful HTTP response alone did not verify the user-visible journey.

## Change

Recognize the existing Gas subtypes `refill` and `exchange` in the shared resource classifier. Discovery, card icons, detail views and order styling now use the same mapping. Water, fuel and unknown types retain their existing classification. No API, authentication, dependency or deployment configuration changes are included in this fix.

## Verification

| Check | Result |
| --- | --- |
| Browser before the fix | Three real API records, zero rendered cards |
| Browser after the fix, 390 px and 1280 px | Three real API records, three rendered Gas cards with prices and quantities |
| Browser errors / horizontal overflow | None in the checked pages |
| Protected detail response | Actual HTTP 401; the sign-in action opens the login form |
| Regression journeys | `refill` and `exchange`, null stock details, non-Gas exclusions, protected details and login continuation |
| Complete test suite | 213 tests passed across 24 files |
| Production build | Passed; existing bundle-size warning remains |

Browser checks used the local frontend and current responses from the public Vercel API through a temporary local HTTP bridge because the executor's Node DNS could not reach Cloud Run directly. The bridge relayed real GET responses without replacing them with fixtures. No live registrations, logins or orders were submitted. Successful sign-in and subsequent detail/order continuation were covered with synthetic responses in regression tests.

The backend currently exposes the stock list publicly and requires authentication for individual stock details. This fix preserves that boundary. It does not claim unauthenticated detail access or successful production publication.

## Browser evidence

![Three Gas listings rendered after the classifier fix](../gas-qa/stock-discovery-desktop.png)
