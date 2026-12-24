# tools

Checks that run without MongoDB, Cloudinary, or a phone. They catch typos, broken imports, missing
exports, wrong route paths and type errors in this project's own code.

    node tools/run-all.js

| File | What it checks |
| --- | --- |
| `check-backend.js` | syntax of every backend file; every module loads; no route gets an undefined handler; local imports exist |
| `check-mobile.js` | TypeScript syntax; relative imports and exports; default export on every screen; every route path maps to a screen |
| `typecheck-stubs/` | strict `tsc` on the mobile code with React Native / Expo types replaced by simple stand-ins |

These do **not** replace `cd mobile && npm run typecheck` (real library types) or the integration tests
in `backend/tests/` (real database).
