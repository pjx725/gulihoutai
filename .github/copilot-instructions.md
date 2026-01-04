<!-- Copilot instructions for the react-admin_client project -->
# Copilot: Project-specific guidance

Purpose: Help AI coding agents be productive quickly in this Create React App-based admin frontend.

- **Big picture**: This is a CRA React single-page app using React Router + Ant Design. Routing is defined in [src/App.jsx](src/App.jsx). The app relies on a small API shim under [src/api](src/api) and keeps the authenticated user in memory + local store during runtime.

- **Auth flow**: `src/index.js` loads user from local storage into `memoryUtils.user`. Login at [src/pages/login/login.jsx](src/pages/login/login.jsx) calls `reqLogin` (from [src/api/index.js](src/api/index.js)); on success it sets `memoryUtils.user` and `storageUtils.saveUser(user)` then navigates to `/`. Protected UI checks `memoryUtils.user` (see [src/pages/admin/admin.jsx](src/pages/admin/admin.jsx)).

- **API conventions**:
  - Use the wrapper [src/api/ajax.js](src/api/ajax.js). It returns `response.data` and shows antd `message.error()` on network errors instead of rejecting the promise. Call sites expect an object like `{ status: 0, data: {...} }` for success (see login).
  - API functions are declared in [src/api/index.js](src/api/index.js). Use relative paths (e.g. `/login`) — development proxy is configured in `package.json` (`proxy`: `http://localhost:5000`).

- **State/storage conventions**:
  - Persistent user is stored with `store` via [src/utils/storageUtils.js](src/utils/storageUtils.js). Runtime user is `memoryUtils.user` in [src/utils/memoryUtils.js](src/utils/memoryUtils.js).

- **UI & layout**:
  - Ant Design v6 is used (see `package.json`). The main layout is in [src/pages/admin/admin.jsx](src/pages/admin/admin.jsx). Common components live under `src/components/` (e.g. left nav: [src/components/left-nav](src/components/left-nav)). Styles use `.css` and `.less` files colocated with components.

- **Routing**: Router uses React Router v6 (see [src/App.jsx](src/App.jsx)). Use `<Routes>` / `<Route path=... element=...>` patterns.

- **Error & UX expectations**:
  - Network errors produce UI `message.error` alerts from the `ajax` wrapper. Avoid double-reporting errors at call sites; rely on `ajax` for basic network error UI.

- **Build / Dev / Tests**:
  - Standard CRA scripts in `package.json`: `npm start`, `npm run build`, `npm test`.
  - Dev server proxies API requests to `http://localhost:5000` (see `package.json`). Ensure backend runs there during local dev or change proxy accordingly.

- **Developer patterns to follow**:
  - Add API helpers to `src/api/index.js` (keep them thin; they should return the `ajax()` promise).
  - Use `memoryUtils` + `storageUtils` pattern for auth-sensitive changes: update both memory and storage on login/logout.
  - Keep presentation components stateless when possible; container pages (in `src/pages`) handle navigation and logic.

- **Files to inspect when working on a feature**:
  - App entry / routing: [src/App.jsx](src/App.jsx), [src/index.js](src/index.js)
  - API layer: [src/api/ajax.js](src/api/ajax.js), [src/api/index.js](src/api/index.js)
  - Auth UI: [src/pages/login/login.jsx](src/pages/login/login.jsx)
  - Protected layout: [src/pages/admin/admin.jsx](src/pages/admin/admin.jsx)
  - Utilities: [src/utils/storageUtils.js](src/utils/storageUtils.js), [src/utils/memoryUtils.js](src/utils/memoryUtils.js)

If any section is unclear or you want deeper examples (component props, API response shapes, or test guidance), tell me which area to expand. 
