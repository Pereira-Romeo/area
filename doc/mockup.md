# AREA - design of the client

Short record of the design thinking behind the web client and the Android app: what was drawn first in Figma, the choices made, and why. It is evidence for the decisions, not a style guide.

Figma file: [Mockup](https://www.figma.com/design/PdpIaghCdRfJQAUrbR8TzQ/Sans-titre?node-id=0-1&t=pSnZtQaiAyUlIKiN-1)

## 1. Starting point

- The same code serves the website and the Android app, so the screens were designed once and adapted to each platform instead of drawn twice.

## 2. Web client

![Web - menu](design/web-menu-mockup.png)

| Choice | Why |
|---|---|
| Navigation as tabs in the header | Few sections (menu, AREAs, new AREA, services, history): all of them stay visible, no hidden menu to open |
| One card per section on the menu | The user sees what each section does before opening it |
| Account as an icon at the right of the header | Secondary action, kept out of the main tabs |
| Language switch in the header, each name written in its own language | A user who does not read the current language can still find their own |
| AREA builder only on the web | The subject limits the builder to the web client, and a wide screen suits a form with several steps |

## 3. Android app

![Android - menu](design/android-menu-mockup.png)
![Android - menu](design/android-server-mockup.png)

| Choice | Why |
|---|---|
| Tabs fixed at the **bottom** of the screen | On a phone the thumb reaches the bottom more easily than the top |
| No AREA builder, no "new AREA" tab | Same subject rule as above; fewer tabs also leaves room for readable labels |
| A "Server" page where the user types the server address | The subject requires the mobile client to let the user configure the server address |
