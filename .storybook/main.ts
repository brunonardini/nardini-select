import { defineMain } from '@storybook/nextjs-vite/node';

export default defineMain({
  stories: ['./home.mdx', '../components/**/*.stories.@(ts|tsx)'],
  // Sidebar groups, described in home.mdx and AGENTS.md.
  storySorts: [
    {
      order: [
        'Home',
        'Foundations',
        'Actions',
        'Forms',
        'Data Display',
        'Feedback',
        'Overlays',
        'Navigation',
        'Backoffice',
        'Storefront',
      ],
    },
  ],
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
