# Technology choices

These are only the final choices made with a short resume of the conclusion

# Frontend

### Language

**NestJS**: fits the TypeScript / ESM stack, keeps the API, engine and hooks in one language.

### Framework

**React + Vite**: the team already knows the technology, it has better tools for the builder and accessibility

For more information, see: **[web client choices (framework)](./client_web_choices.md#framework)**

### UI + Accessibility

**Radix UI**: best compromiste between guaranteed accessibility and ease of use.

For more information, see: **[web client choices (accessibility)](./client_web_choices.md#accessible-components)**

### Page navigation

**React Router**: most documented

For more information, see: **[web client choices (Router)](./client_web_choices.md#page-navigation)**

### Mobile build

**Capacitor**: fits very well with the stack. reduces the amount of code that needs changing between web client and apk.

For more information, see: **[mobile client choices](./mobile_client_choices.md)**

# Backend

### Language

**TypeScript**: the team is very familiar with it.

### Framework

**NestJS**: fits the TypeScript / ESM stack, keeps the API, engine and hooks in one language.

For more information, see: **[backend framework choices](./backend_framework_choices.md)**


### Database & ORM

**DB: PostgreSQL**: handles relational account data and JSON well, has a lot of additional packages that fit the project's needs.

**ORM: DrizzleORM**: native ESMn type-safe at compile type, has veryr useful packages to help development and testing.

For more information, see: **[Database & ORM choices](./db_and_orm_choices.md)**

