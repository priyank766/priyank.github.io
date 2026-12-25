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
  ],
});
