# AREA mobile client: technical choices

## Need

The mobile client consumes and monitors workflows: it lists them, enables or disables them and shows what they did. Users can configure the server address. It targets Android. Building workflows is web only.

## Comparison

Scores from 1 to 5: the team's own assessment, not measurements. Only React + Capacitor has been tested with a POC.

| Criterion | React + Capacitor | React Native | Flutter |
|---|:---:|:---:|:---:|
| Reuse with the web client | 5 | 3 | 1 |
| Ease of development | 5 | 3 | 2 |
| Accessibility (WCAG AA) | 4 | 5 | 4 |
| Security | 3 | 4 | 4 |
| OpenAPI client | 5 | 5 | 4 |
| Subject requirements | 5 | 5 | 5 |
| Smoothness and native rendering | 3 | 4 | 5 |
| APK build | 4 | 3 | 3 |
| Community and documentation | 4 | 5 | 4 |
| **Total /45** | **38** | **37** | **32** |

## Decision: React + Vite + Capacitor

- The team knows React well.
- The mobile client shares React, Vite, React Router and Radix UI with the web client.
- The required screens are simple, so running inside a WebView has little impact.

The gap with React Native is only one point: if native rendering became a priority, React Native would come first.

The web client is written in TypeScript, this POC in JavaScript.

## Libraries

| Library | Role | Why |
|---|---|---|
| React | User interface | Known by the team, same as the web client |
| Vite | Web build | Same as the web client |
| Capacitor | Android packaging | Turns the Vite build into an Android application |
| React Router | Navigation | Same as the web client |
| Radix UI | Dialog | Accessible behaviour, same as the web client |
| `@capacitor/preferences` | Stores the server address | Official plugin, enough for non-sensitive data (it does not encrypt) |
| `@capacitor/app` | Android back button | Official plugin |

## How it works

The application is not translated into native Android code: it runs inside a WebView. Vite builds `dist/`, Capacitor copies it into `android/`, then Gradle produces the APK.

## Evidence

The POC builds an APK from the command line, and that APK was installed and runs on an Android phone. It uses hard-coded data and does not call a server yet.
