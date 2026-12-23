---
description: "Nutin's first app tutorial."
ogImage: /assets/images/og-covers/og-cover-tutorial.jpg
---

# 1. Create your Nutin to-do application

We are going to build a basic CRUD application in the form of a to-do list.

*Estimated time:* 20-30 minutes.

- [See what you'll build](https://nutin-todo.nutin.dev)

- [Refer to the full app code if you ever get lost](https://github.com/LoisKOUNINEF/nutin/tree/main/apps/tutorial)

## Install the CLI

Nutin requires `Node.js` 24 or later. You can use `npm`, `pnpm`, `yarn` or `bun`.

```bash
<pm> install -g @nutin/cli
```

## Create the application

```bash
nutin-new nutin-todo
```

## Run the application

```bash
cd nutin-todo
<pm> run serve # http://localhost:9090. Pass --port to change it (npm: -- --port)
# <pm> run dev: watch mode
```

## Project structure

```text
src/
 |---- app/
        |---- components/
        |---- services/
        |---- views/
        |---- globals.d.ts
        |---- guards.ts
        |---- main.ts
        |---- routes.ts
 |---- core     // Nutin source code
 |---- styles
```

`components/`, `services/` and `views/` are Nutin's suggested layout: the generator creates each element at the path you give it under `src/app/`, so that you can structure your app however you want.

### How the pieces fit together

* Views **orchestrate application flow**
* Components **encapsulate UI behavior**
* Services **handle application concerns**
* Events **connect them**

**[Next step →](2_BUILD_THE_UI_FOR_A_TASK.md)**
