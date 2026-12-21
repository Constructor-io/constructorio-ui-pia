import type { Meta, StoryObj } from '@storybook/react';
import CioPia from '../../components/CioPia/CioPia';
import { DEMO_ITEM_ID, DEMO_ITEM_NAME } from '../../constants';
import { functionArgTypes } from '../utils';

const meta = {
  title: 'Examples/Errors',
  component: CioPia,
  parameters: {
    a11y: { test: 'error' },
    layout: 'centered',
  },
  argTypes: functionArgTypes,
  tags: ['!dev'],
} satisfies Meta<typeof CioPia>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An unknown API key makes every request fail, so the error message shows. */
export const FailedRequest: Story = {
  args: {
    apiKey: 'key_unknown',
    itemId: DEMO_ITEM_ID,
    itemName: DEMO_ITEM_NAME,
  },
};
