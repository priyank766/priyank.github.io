import { defineConfig } from 'vite';
import { colorCss, page } from './src/render';

export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  server: { port: 5202, strictPort: true },
  preview: { port: 5202, strictPort: true },
  plugins: [
    {
      name: 'static-page',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => html.replace('<!--colors-->', () => `<style>${colorCss()}</style>`).replace('<!--page-->', () => page()),
      },
    },
    {
      // The styles travel inside the page and the font starts early, so the first thing shown is the finished page.
      name: 'fast-first-screen',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler: (html, { bundle }) => {
          const files = Object.values(bundle ?? {});
          const fonts = files.filter((f) => /(bricolage-grotesque-latin-opsz|host-grotesk-latin-wght).*\.woff2$/.test(f.fileName));
          return html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (link, name: string) => {
            const css = files.find((f) => f.fileName === name);
            if (!css || css.type !== 'asset' || fonts.length !== 2) return link;
            const text = String(css.source).replace(/url\((['"]?)(?:\.\/)?(?=[\w-]+\.woff2)/g, 'url($1./assets/');
            const early = fonts.map((f) => `<link rel="preload" href="./${f.fileName}" as="font" type="font/woff2" crossorigin />\n    `).join('');
            return `${early}<style>${text}</style>`;
          });
        },
      },
    },
  ],
});
