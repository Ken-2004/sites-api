# Local verification record

## December 28, 2026

Verified [revision 9213aba](https://github.com/Ken-2004/sites-api/commit/9213aba3c01f95091bf83e7241f8e3a3697a25a2)
with Node.js **24.24.0** and npm **11.21.3**.
[GitHub Actions](https://github.com/Ken-2004/sites-api/actions/runs/52290395186)
also passed on Node.js 24.

| Local check | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed using the committed lockfile |
| `npm test` | 6 suites, 72 tests passed |
| `npm run test:coverage` | 6 suites, 72 tests passed |
| `npm run test:smoke` | 1 suite, 4 tests passed |
| `npm audit --omit=dev` | 0 reported vulnerabilities in production dependencies at the time of the run |
| JavaScript syntax checks and `git diff --cached --check` | Passed |

| Coverage metric | Result |
| --- | --- |
| Statements | 94.70% |
| Branches | 94.81% |
| Functions | 100% |
| Lines | 95.80% |

### What these checks establish

Coverage includes only `app.js`, `config.js`, and `middleware/**/*.js`.
The HTTP tests use mocked persistence. Separate tests use a mocked driver to
check shared initialization, model isolation, failure reporting, retry timing,
and recovery. The list tests exercise MongoDB aggregation with in-memory
fixtures. They cover duplicate records, distinct sites sharing a name,
numeric conversions, filtering, ordering, page boundaries and direct links.

A separate read-only MongoDB 7.0.24 check used `$documents` to run the same
aggregation against public records without inserting them. It reproduced
the expected 115 distinct results from 345 source records, including the same
representative IDs and numeric types.

### Live read checks

The deployed list returned 100 sites on the first page and 15 on the second
at a page size of 100. All 115 matched the public content and representative
IDs expected from the earlier results. The first two 10-record pages also
matched this order with no overlap. Name, year, location and combined filters
returned the expected records. All three original IDs for a sampled site still
returned its full public details, and the frontend About preview loaded.

The root returned `200` and only establishes process liveness. Invalid
pagination returned `400`. A request for favourites without credentials
returned `401`. The live check used read-only requests. Authenticated writes
were exercised only in tests with mocked persistence.

### Earlier check on December 28

[Revision 109cc77](https://github.com/Ken-2004/sites-api/actions/runs/52287221785)
passed 63 tests in five suites. During an earlier database outage the root
remained available while site list and detail requests returned `503`.
The successful read checks above followed service recovery and the pagination fix.

## September 7, 2026 (historical record)

Results recorded on September 7, 2026 using Node.js **24.20.0** and npm
**11.19.0**. CI uses Node.js 24. Audit and coverage results describe this
verification run and should be checked again when dependencies or code change.

### Results

| Check | Result |
| --- | --- |
| Dependency installation | Passed with the generated lockfile |
| `npm test` | 4 suites, 54 tests passed |
| `npm run test:coverage` | 4 suites, 54 tests passed |
| `npm run test:smoke` | 1 suite, 4 tests passed |
| `npm audit --omit=dev` | 0 vulnerabilities |
| JavaScript syntax checks | All 13 source and test files passed |
| Startup configuration checks | Missing required variables and invalid ports fail before listening |
| `git diff --check` | Passed |

| Coverage metric | Result |
| --- | --- |
| Statements | 94.65% |
| Branches | 93.98% |
| Functions | 100% |
| Lines | 95.78% |

### Scope and limitations

Coverage measures `app.js`, `config.js`, and `middleware/**/*.js`. Database
services, schemas, and runtime startup are outside the Jest coverage scope.
Startup configuration was checked separately for missing variables and an
invalid port, including confirmation that error output does not expose the
signing secret.

Supertest exercises HTTP routing with mocked persistence. The smoke suite covers
health, registration, login, site CRUD, favourites, duplicate registration, and
missing resources. Regression tests cover absent and array request bodies,
independent application authentication, expired or invalid tokens, CORS
preflight, nested payload validation, and safe error responses.

These checks do not establish live MongoDB or deployed Vercel behavior. A
deployment still needs integration checks against its intended database.

Repository review found no private credentials or machine-specific filesystem
paths in the files prepared for commit. Credential checks used patterns and
manual review; they are not proof that every possible secret format is absent.
Example configuration and test credentials are placeholders. Generated coverage,
local environment files, dependencies, and deployment state are ignored.

## Reproduce

From the repository root with Node.js 24 installed:

```sh
npm ci
npm test
npm run test:coverage
npm run test:smoke
npm audit --omit=dev
git diff --check
```

The generated HTML report is available at `coverage/lcov-report/index.html`
after running coverage. Keep that directory out of version control; this record
is maintained separately in `docs/`.
