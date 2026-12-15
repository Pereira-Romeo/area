# AREA - client

Front documentation: what it is for, what a user can do, how it is built and how it connects to the server.

## 1. Purpose

This client is the platform's interface. It displays what the server returns and sends what the user types.

**One codebase, two clients.** The same build is the website and the Android app (packaged with Capacitor). See section 4.

## 2. What a user can do

- Create an account (name, email, password), log in with the email, log out.
- Connect accounts on third-party services and choose which of their services are active.
- See the **services** offered by the server and which ones are active.
- List AREAs, enable them, disable them, run them by hand, delete them.
- Build an **AREA** (web only): an Action followed by one or more REActions, with an optional condition that splits the flow into a "then" branch and an "else" branch.
- Read the run **history** of each AREA, with its status, date and error.
- Use the interface in **French or English**.

## 3. Pages

| Route | Access | Web | Android | Content |
|---|---|---|---|---|
| `/` | public | yes | yes | Home page |
| `/signup` | public | yes | yes | Sign-up form |
| `/login` | public | yes | yes | Login |
| `/server` | public | no | yes | Enter the application server address |
| `/app` | logged in | yes | yes | Menu with a greeting and shortcuts |
| `/app/areas` | logged in | yes | yes | List of AREAs, enable / disable / run / delete |
| `/app/areas/new` | logged in | yes | **no** | AREA builder |
| `/app/services` | logged in | yes | yes | Catalog of services and whether each one is active |
| `/app/history` | logged in | yes | yes | Runs of each AREA with status and error |
| `/app/account` | logged in | yes | yes | Account email, log out |
| `/connections` | logged in | yes | yes | Connect or disconnect third-party accounts, choose active services |
| `*` | public | yes | yes | Page not found |

Pages under `/app` and `/connections` are protected: without a logged-in user, `RequireAuth` redirects to `/login`.

## 4. One front for the web and the Android app

There is a single build. The platform is detected at runtime in `src/platform.ts`:

```ts
isNative = window.Capacitor !== undefined && window.Capacitor.isNativePlatform()
```

`main.tsx` writes the result on the page (`<html data-platform="web|native">`) so that the CSS can adapt too.

| | Web | Android app |
|---|---|---|
| Router | `BrowserRouter` | `HashRouter` (the app is served from local files) |
| Server address | `/api`, redirected by the dev proxy or by nginx | entered by the user on the `/server` page, kept in `localStorage` (`server`) |
| Navigation | tabs in the header | tabs fixed at the bottom of the screen |
| AREA builder | available | hidden (route and link removed) |
| HTTP calls | browser `fetch` | Capacitor native HTTP (`CapacitorHttp`), so no CORS or mixed-content problems with a plain HTTP server |

## 5. Architecture

```
src/
  main.tsx          entry point: router, auth provider, i18n, styles
  App.tsx           the routes (some depend on isNative)
  platform.ts       web or Android, server address
  auth.tsx          AuthProvider and useAuth(): the logged-in user
  types.ts          shape of the data exchanged with the server
  api/index.ts      all server calls: account, third-party connections, catalogue, workflows, runs
  pages/            one file per page
  layouts/          AppLayout: header, navigation, <main> of logged-in pages
  components/       ConfirmDialog, RequireAuth, ReactionList, PublicHeader, LanguageSwitch
  i18n/             configuration, French and English texts, error messages, page-title hook
  styles/           tokens (colors, spacing), base, layout, components
public/assets/      images served as-is
```
