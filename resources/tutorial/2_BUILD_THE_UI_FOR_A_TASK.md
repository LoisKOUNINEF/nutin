---
description: "Nutin's first app tutorial."
ogImage: /assets/images/og-covers/og-cover-tutorial.jpg
---

# 2. Build the UI for a task

## Give your tasks a shape

```ts
// src/app/globals.d.ts
declare interface ITask {
    id: number;
    name: string;
    content?: string;
}
```

## Generate the component

```bash
<pm> run generate component components/task-card
# Creates src/app/components/task-card/task-card.component.ts|html|scss
```

## Give the component a task to render

```ts
import { Component, html } from '../../../core/index.js';

// The component's .html template is injected here.
const templateFn = (_task: ITask) => html`__TEMPLATE_PLACEHOLDER__`;

export class TaskCardComponent extends Component {
  constructor(mountTarget: HTMLElement, config: ITask) {
    super({ templateFn, config, mountTarget });
  }
}
```

## Render the task in its template

```html
<div class="task-card">
    <h2>${_task.name}</h2>
    <!-- data-optional is removed if empty -->
    <p data-optional>${_task.content}</p>
</div>
```

`html` escapes every `${}` value: a task named `<b>milk</b>` is shown as text, not as bold markup.

## Give it some style

```css
.task-card {
    padding: 1.5rem;
    padding-bottom: .5rem;
    line-height: 2;
    overflow: hidden;
    background: #F1F1EF;
    border: 1px solid #D6D6D2;
    border-radius: 8px;
    h2 {
        font-size: 1.5rem;
        font-weight: bold;
        text-wrap: nowrap;
    }
    p {
        font-size: 1.1rem;
        overflow: hidden;
        max-height: 4rem;
        padding-bottom: 1rem;
    }
}
```

```scss
/* src/styles/_styles.scss */
/* Global styles */
:root {
    font-size: clamp(16px, 0.909rem + 0.455vw, 19px);
    scrollbar-gutter: stable;
    body {
        background-color: #FAFAF9;
        color: #121212;
        min-height: 100vh;
        width: 100%;
        line-height: 1.8;
        padding: 1rem;
    }
}
```

**[Next step →](3_SEE_YOUR_TASKS.md)**
