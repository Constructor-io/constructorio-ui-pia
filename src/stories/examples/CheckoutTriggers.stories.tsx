import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { action } from '@storybook/addon-actions';
import CioPia from '../../components/CioPia/CioPia';
import type { CheckoutTrigger, CioPiaProps } from '../../components/CioPia/types';
import type { CioPiaRenderProps, Item } from '../../types';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_ITEM_NAME } from '../../constants';
import { functionArgTypes } from '../utils';

/**
 * A trigger as these stories use it: `pick` is the host's choice of what goes in the cart.
 * `onTrigger` receives the whole render state; by default these stories put the answer's
 * products in the cart, or the page's own product when the answer has none.
 */
type StoryTrigger = CheckoutTrigger & { pick?: (items: Item[]) => Item[] };

const pageProduct: Item = { id: DEMO_ITEM_ID, name: DEMO_ITEM_NAME, price: 12.49 };
const answerOrPageProduct = (items: Item[]) => (items.length > 0 ? items : [pageProduct]);
const hasProducts = (state: CioPiaRenderProps) => (state.items?.length ?? 0) > 0;

const money = (value: Item['price']) => `$${Number(value ?? 0).toFixed(2)}`;

/** Stands in for the host's checkout: lists what the clicked trigger put in the cart. */
function FakeCart({ triggerId, items }: { triggerId: string | null; items: Item[] }) {
  const total = items.reduce((sum, item) => sum + Number(item.salePrice ?? item.price ?? 0), 0);
  return (
    <aside
      aria-label='Your cart'
      style={{
        width: '280px',
        flex: 'none',
        padding: '20px',
        borderRadius: '12px',
        background: '#ffffff',
        border: '1px solid #e9eaec',
        boxShadow: '0 1px 2px rgba(18, 18, 105, 0.055), 0 2px 4px rgba(18, 18, 105, 0.07)',
        fontFamily: "'Inter', sans-serif",
        fontSize: '13px',
        lineHeight: '20px',
        color: '#0f1324',
        boxSizing: 'border-box',
      }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: '15px', fontWeight: 600 }}>Your cart</span>
        {triggerId && (
          <span style={{ fontSize: '12px', color: '#6b7080' }}>
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </span>
        )}
      </div>
      {triggerId === null ? (
        <p style={{ margin: '12px 0 0', color: '#6b7080' }}>
          Ask a question, then click a checkout button under the answer.
        </p>
      ) : (
        <>
          <p style={{ margin: '4px 0 16px', fontSize: '12px', color: '#6b7080' }}>
            from <code style={{ fontSize: '12px' }}>onTrigger</code> of{' '}
            <code style={{ fontSize: '12px' }}>{triggerId}</code>
          </p>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: '12px' }}>
            {items.map((item, index) => (
              <li
                key={`${item.id}-${index}`}
                style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt=''
                    style={{
                      width: '44px',
                      height: '44px',
                      objectFit: 'contain',
                      borderRadius: '8px',
                      background: '#f4f5f7',
                      flex: 'none',
                    }}
                  />
                )}
                <span style={{ flex: 1, minWidth: 0 }}>{item.name}</span>
                <span style={{ fontWeight: 500 }}>{money(item.salePrice ?? item.price)}</span>
              </li>
            ))}
          </ul>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: '16px',
              paddingTop: '12px',
              borderTop: '1px solid #e9eaec',
              fontWeight: 600,
            }}>
            <span>Total</span>
            <span>{money(total)}</span>
          </div>
        </>
      )}
    </aside>
  );
}

/**
 * Renders the widget next to a fake cart, so a click shows what the host put in it. Each
 * trigger's `onTrigger` is wrapped to fill the cart with its `pick`. The Actions tab still
 * logs the real call.
 */
function PiaWithCart({ checkoutTriggers = [], ...props }: CioPiaProps) {
  const [cart, setCart] = useState<{ id: string; items: Item[] } | null>(null);
  const triggers = (checkoutTriggers as StoryTrigger[]).map(
    ({ pick = answerOrPageProduct, ...trigger }) => ({
      ...trigger,
      onTrigger: (state: CioPiaRenderProps) => {
        setCart({ id: trigger.id, items: pick(state.items ?? []) });
        trigger.onTrigger(state);
      },
    }),
  );
  return (
    <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <CioPia {...props} checkoutTriggers={triggers} />
      </div>
      <FakeCart triggerId={cart?.id ?? null} items={cart?.items ?? []} />
    </div>
  );
}

const meta = {
  title: 'Examples/Checkout Triggers',
  component: CioPia,
  parameters: {
    a11y: { test: 'error' },
  },
  argTypes: functionArgTypes,
  tags: ['!dev'],
  render: (args) => <PiaWithCart {...args} />,
} satisfies Meta<typeof CioPia>;

export default meta;
type Story = StoryObj<typeof meta>;

const baseArgs = {
  apiKey: DEMO_API_KEY,
  itemId: DEMO_ITEM_ID,
  itemName: DEMO_ITEM_NAME,
};

/** One always-visible trigger, using the translated default label. */
export const Default: Story = {
  args: {
    ...baseArgs,
    checkoutTriggers: [{ id: 'checkout', onTrigger: action('onTrigger: checkout') }],
  },
};

/** Ask a question, or click a suggested one, to bring the button in. */
export const GatedOnAnswer: Story = {
  args: {
    ...baseArgs,
    checkoutTriggers: [
      {
        id: 'checkout',
        label: 'Buy Now — $12.49',
        triggerWhen: (state) => !!state.currentAnswer,
        onTrigger: action('onTrigger: checkout'),
      },
    ],
  },
};

/**
 * Parallel paths from one answer. "Buy this shake" buys the page's product. The other two
 * show once the answer has products: ask about alternatives to get some.
 */
export const MultipleTriggers: Story = {
  args: {
    ...baseArgs,
    checkoutTriggers: [
      {
        id: 'buy-this',
        label: 'Buy this shake',
        triggerWhen: (state) => !!state.currentAnswer,
        pick: () => [pageProduct],
        onTrigger: action('onTrigger: buy-this'),
      },
      {
        id: 'buy-first',
        label: 'Buy the first pick',
        triggerWhen: hasProducts,
        pick: (items) => items.slice(0, 1),
        onTrigger: action('onTrigger: buy-first'),
      },
      {
        id: 'buy-all',
        label: 'Buy all picks',
        triggerWhen: hasProducts,
        onTrigger: action('onTrigger: buy-all'),
      },
    ] as StoryTrigger[],
  },
};

/** `renderButton` replaces the default button; styling becomes the consumer's. */
export const CustomButton: Story = {
  args: {
    ...baseArgs,
    checkoutTriggers: [
      {
        id: 'checkout',
        label: 'Add to bag & checkout',
        renderButton: ({ onClick, label, disabled }) => (
          <button
            type='button'
            onClick={onClick}
            disabled={disabled}
            style={{
              background: 'linear-gradient(90deg, #6c3df4, #b03df4)',
              color: '#fff',
              border: 'none',
              borderRadius: 999,
              padding: '12px 24px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}>
            {label}
          </button>
        ),
        onTrigger: action('onTrigger: checkout'),
      },
    ],
  },
};

/** A disabled trigger stays in the tab order and announces its state natively. */
export const Disabled: Story = {
  args: {
    ...baseArgs,
    checkoutTriggers: [
      {
        id: 'checkout',
        label: 'Out of stock',
        disabled: true,
        onTrigger: action('onTrigger: checkout'),
      },
    ],
  },
};

/** Conversation mode renders the bar between the thread and the footer. */
export const ConversationMode: Story = {
  args: {
    ...baseArgs,
    displayConfigs: { mode: 'conversation' },
    checkoutTriggers: [
      {
        id: 'checkout',
        label: 'Buy Now — $12.49',
        onTrigger: action('onTrigger: checkout'),
      },
    ],
  },
};

/** Six triggers, to check how the row wraps. */
export const ManyTriggers: Story = {
  args: {
    ...baseArgs,
    checkoutTriggers: Array.from({ length: 6 }, (_, index): CheckoutTrigger => {
      const id = `trigger-${index + 1}`;
      return { id, label: `Checkout option ${index + 1}`, onTrigger: action(`onTrigger: ${id}`) };
    }),
  },
};
