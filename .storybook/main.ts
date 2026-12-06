import { defineMain } from '@storybook/nextjs-vite/node';

export default defineMain({
  stories: ['../components/**/*.stories.@(ts|tsx)'],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    '@storybook/addon-vitest',
    '@storybook/addon-mcp',
  ],
  framework: '@storybook/nextjs-vite',
  // next/image loads the site images from public/.
  staticDirs: ['../public'],
  features: {
    // Feeds component docs and props to the MCP docs tools.
    componentsManifest: true,
  },
});
