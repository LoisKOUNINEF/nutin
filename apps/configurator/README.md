# nutin-configurator - Built with [Nutin](https://nutin.dev)

## Development

Requires Node.js 24 or later.

- `npm run serve`: build and serve the demo host page (`src/index.html`)
- `npm run dev`: the same, with live reload
- Both serve on port 9090 by default. Pass `-- --port 3000` (or set `PORT=3000`) to change it

## Build

- `npm run build`: build the application
- `npm run build:prod`: build the application for production
- `npm run typecheck`: type-check the application without building it
- `npm run validate:widget`: check the production build, and print `widget.js`'s size and the `<script>` snippet for a host page
