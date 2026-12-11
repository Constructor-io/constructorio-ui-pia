import type { Preview } from '@storybook/react'
import './storybook-styles.css';

const preview: Preview = {
  parameters: {
    a11y: {
      // Report-only by default; stories opt into blocking with `test: 'error'`.
      test: 'todo',
      options: {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        rules: {
          // Colors are the consumer's to restyle.
          'color-contrast': { enabled: false },
          'target-size': { enabled: true },
          'aria-dialog-name': { enabled: true },
          'aria-allowed-role': { enabled: true },
          'presentation-role-conflict': { enabled: true },
          'focus-order-semantics': { enabled: true },
          tabindex: { enabled: true },
        },
      },
    },
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
    options: {
      storySort: {
        order: [
          'Introduction',
          'Guides',
          [
            'Integration Guide',
            'Display Modes',
            'Callbacks & Tracking',
            'Product Results',
            'Customization',
            'Conversations',
            'AB Testing',
            'Checkout',
            'FAQ',
            'Migrating from 2.x to 3.x',
          ],
          'Components & Utilities',
          ['CioPia', 'Utilities'],
        ],
      }
    },
  },
};

export default preview;
