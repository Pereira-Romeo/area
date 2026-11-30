# Technical Choices: Web Client
 
Table of contents:
1. **[Framework](#framework)**
2. **[Accessible components](#accessible-components)**
3. **[Page navigation](#page-navigation)**

Scores range from **1** (bad) to **5** (very good), judged against the AREA's needs: \
account creation, confirmation and login, subscribing to third-party services, workflow builder, data mapping between nodes, AREA list and execution history.
 
## Framework
 
**Choice: React + Vite + TypeScript.** The team already masters it, and it has the best tooling for the builder and for accessibility.
 
| Technology                  | Accessibility (WCAG AA) | Security | OpenAPI client | Workflow builder | Community & documentation | Additional features |
|-----------------------------|:-----------------------:|:--------:|:--------------:|:----------------:|:----------------------:|:--------------------------:|
| **React + Vite**            | 5 | 4 | 5 | 4 | 5 | 5 |
| **Vue 3 + Vite**            | 4 | 4 | 5 | 4 | 4 | 4 |
| **Native JavaScript + Vite** | 3 | 3 | 4 | 2  | 4 | 2 |
 
- **Accessibility**: React has the most complete accessible component libraries (Radix UI,
  React Aria). Vue has fewer, and less proven ones. With native JavaScript, menus, dialogs and focus management have to be
  hand-coded.
- **Security**: React and Vue escape content injected into the DOM by default, which limits XSS risks.
- **OpenAPI client**: React and Vue work well with a client generated from the OpenAPI schema, which lets the front end and
  the back end move forward in parallel. Native JavaScript can use the same generator, but without the integration with hooks.
- **Workflow builder**: React Flow (React) and Vue Flow (Vue) provide a ready-to-use canvas of nodes and links.
  In native JavaScript, everything would have to be written: node placement, links, zoom, selection.
- **Community & documentation**: React has the largest ecosystem and the most resources. Vue is well documented but
  smaller. Native JavaScript is very well documented.
- **Additional features**: React relies on the richest ecosystem (React Flow, request cache management,
  form validation). Vite brings hot reloading and a fast build to React and Vue alike. Native JavaScript
  brings nothing more
## Accessible components
 
**Choice: Radix UI.** It is the best compromise between guaranteed accessibility and ease of use.
 
| Technology        | Accessibility | Styling freedom | Ease of adoption | Weight / dependencies | Documentation & community |
|-------------------|:------------------------------------:|:----------------:|:-------------:|:-------------------:|:--------------------------:|
| **Radix UI**      | 5 | 5 | 5 | 4 | 5 | 4 |
| **React Aria**    | 5 | 5 | 3 | 4 | 5 | 4 |
| **Plain native HTML** | 3 | 5 | 2 | 5 | 5 | 1 |
 
- **Accessibility**: Radix and React Aria handle keyboard, ARIA and focus out of the box, React Aria being the most
  complete. Native HTML is good for simple elements (buttons, fields) but menus, dialogs and dropdown lists
  have to be hand-coded.
- **Styling freedom**: all three give full control.
- **Ease of adoption**: Radix offers ready-to-assemble components. React Aria has a lower-level API and requires more
  effort. Native HTML requires a lot of code.
- **Weight / dependencies**: Radix provides one small package per component and React Aria is modular, so only what is used
  gets shipped. Native HTML adds no dependency.
- **Documentation & community**: all three are very well documented. Radix and React Aria each have a large
  community.
## Page navigation
 
**Choice: React Router.** It is the most widespread router with React, and therefore the best documented.
 
| Technology                     | Ease of adoption | TypeScript typing | Features | Weight / dependencies | Documentation & community | Additional features |
|--------------------------------|:-------------:|:-----------------:|:-------------------------------------------------------------:|:-------------------:|:--------------------------:|:-----------------------:|
| **React Router**               | 4 | 4 | 5 | 3 | 5 | 4 |
| **wouter**                     | 5 | 4 | 3 | 5 | 3 | 2 |
 
- **Ease of adoption**: React Router's API is simple (`Routes`, `Route`, `useNavigate`). wouter is even simpler.
- **TypeScript typing**: React Router and wouter are both properly typed.
- **Features**: React Router handles parameters, redirects and nested routes. wouter only covers the essentials.
- **Weight / dependencies**: wouter is very light. React Router is a larger package, but only one.
- **Documentation & community**: React Router is the most widespread with React, and therefore the best documented. wouter has
  decent but smaller documentation.
- **Additional features**: React Router can protect routes with redirects (pages reserved for logged-in
  users) and nest layouts. wouter does less of this.
