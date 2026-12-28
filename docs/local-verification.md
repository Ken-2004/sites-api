# Local verification record

## December 28, 2026

Verified [revision 109cc77](https://github.com/Ken-2004/sites-api/commit/109cc77e43d3bce2e64d0e87078c12cd908225e6)
with Node.js **24.24.0** and npm **11.21.3**.
[GitHub Actions](https://github.com/Ken-2004/sites-api/actions/runs/52287221785)
also passed on Node.js 24.

| Local check | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed using the committed lockfile |
| `npm test` | 5 suites, 63 tests passed |
| `npm run test:coverage` | 5 suites, 63 tests passed |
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
and recovery. A local check with the real driver and an unavailable database
confirmed that two concurrent requests returned `503` with one generic log entry.

The root route checks process liveness. A successful response there does not
verify database access. During the deployment check, the root returned `200`,
invalid pagination returned `400`, and an unauthenticated request for favourites
returned `401`. Site list and detail requests returned `503`. Successful
database reads and authenticated writes were outside the verified results.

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
