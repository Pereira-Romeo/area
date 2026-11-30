# POC builder (React + Vite + TypeScript)
This proof of concept is used to test our technical choices for the web client and to back them up with concrete code.
## Structure

```
src/
  main.tsx                      starts React with the router
  App.tsx                       the routes: / (Home) and /app (Builder)
  pages/Home.tsx                home page with a Login button that redirects to /app
  pages/Builder.tsx             the builder: one Action and reactions to pick from lists
  components/ResultDialog.tsx   Radix UI dialog that displays the saved workflow
```

## What the POC demonstrates

- The step-list builder fits in one small file.
- Each reaction picks its data from a list that only offers the data declared by the Action: invalid data cannot be entered, there is no free-text field.
- Radix UI provides an accessible dialog without any hand-written accessibility code.
- React Router separates the home page from the application.

## Accessibility

The whole POC can be navigated with the keyboard:

- `Tab` to move from one element to the next;
- `Enter` to activate the buttons (Login, Add a reaction, Remove the last one, Save, Close);
- the arrow keys to change the choice in a drop-down list;
- `Esc` to close the dialog, in which the focus stays trapped while it is open.

This behavior comes from two choices: native HTML elements (`button`, `select`, `label`), which are accessible by default, and Radix UI for the dialog.


## Libraries used

| Library | Role in the POC |
|---|---|
| React | builds the interface (components and state) |
| Vite | development server and build |
| TypeScript | type checking |
| React Router (`react-router-dom`) | navigation between the Home page (`/`) and the builder (`/app`) |
| Radix UI (`@radix-ui/react-dialog`) | accessible dialog that displays the saved workflow |

## Run

```bash
npm install      # once, to download the dependencies
npm run dev      # starts the POC at http://localhost:5173
npm run build    # optional: checks the types and builds dist/
```
