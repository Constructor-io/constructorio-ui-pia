import React, { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import CioPia from '../../components/CioPia/CioPia';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_ITEM_NAME } from '../../constants';
import { clearPersistedConversations } from '../../utils/conversationStorage';
import { functionArgTypes } from '../utils';

type StorageName = 'localStorage' | 'sessionStorage';

interface StoredKey {
  area: StorageName;
  key: string;
  raw: string;
}

// Kept in localStorage so the picked identity survives a reload, like a real login would.
const USER_KEY = 'cio-pia-playground:user';
const CHAT_PREFIX = 'cio-pia:chat:v1:';
const USERS = ['shopper-1', 'shopper-2'];

const MUTED = '#4b5563';
const BORDER = '#e5e7eb';
const panelStyle: React.CSSProperties = {
  display: 'grid',
  gap: 8,
  padding: 12,
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  alignContent: 'start',
};
const rowStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};
const buttonStyle: React.CSSProperties = {
  padding: '6px 12px',
  border: `1px solid ${BORDER}`,
  borderRadius: 6,
  background: '#fff',
  cursor: 'pointer',
  font: 'inherit',
};

function readUser(): string | null {
  try {
    return window.localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

function writeUser(userId: string | null) {
  try {
    if (userId) window.localStorage.setItem(USER_KEY, userId);
    else window.localStorage.removeItem(USER_KEY);
  } catch {
    /* storage blocked */
  }
}

function readStoredKeys(): StoredKey[] {
  const found: StoredKey[] = [];
  (['sessionStorage', 'localStorage'] as StorageName[]).forEach((area) => {
    try {
      const storage = window[area];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key?.startsWith(CHAT_PREFIX))
          found.push({ area, key, raw: storage.getItem(key) ?? '' });
      }
    } catch {
      /* storage blocked */
    }
  });
  return found.sort((a, b) => a.key.localeCompare(b.key));
}

// Answers are stored as they land, so poll rather than wire into the widget.
function useStoredKeys(): StoredKey[] {
  const [keys, setKeys] = useState(readStoredKeys);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = readStoredKeys();
      setKeys((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    }, 700);
    return () => window.clearInterval(timer);
  }, []);
  return keys;
}

function pretty(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function StorageView({ keys, currentKey }: { keys: StoredKey[]; currentKey: string }) {
  if (keys.length === 0) return <p style={{ margin: 0, color: MUTED }}>Nothing stored yet.</p>;
  return (
    <ul style={{ display: 'grid', gap: 8, margin: 0, padding: 0, listStyle: 'none' }}>
      {keys.map(({ area, key, raw }) => (
        <li key={`${area}:${key}`}>
          <strong>{area}</strong>
          {key === currentKey && ' (current)'}
          <br />
          <code style={{ fontSize: 12, wordBreak: 'break-all' }}>{key}</code>
          <details>
            <summary style={{ cursor: 'pointer', color: MUTED }}>Stored JSON</summary>
            <pre style={{ maxHeight: 240, overflow: 'auto', fontSize: 11, margin: '6px 0 0' }}>
              {pretty(raw)}
            </pre>
          </details>
        </li>
      ))}
    </ul>
  );
}

function PersistencePlayground() {
  const [userId, setUserId] = useState<string | null>(readUser);
  // A widget keeps a conversation it is already showing after a clear, so remount it.
  const [mountKey, setMountKey] = useState(0);
  const keys = useStoredKeys();

  const currentKey = `${CHAT_PREFIX}${DEMO_API_KEY}${userId ? `:${userId}` : ''}`;
  const who = userId ?? 'the guest';

  const pickUser = (next: string | null) => {
    writeUser(next);
    setUserId(next);
  };

  return (
    <div style={{ display: 'grid', gap: 16, fontFamily: 'system-ui, sans-serif', fontSize: 14 }}>
      <div role='group' aria-label='Signed in as' style={rowStyle}>
        <span style={{ color: MUTED }}>Signed in as</span>
        {[null, ...USERS].map((id) => (
          <button
            key={id ?? 'guest'}
            type='button'
            aria-pressed={userId === id}
            style={{ ...buttonStyle, fontWeight: userId === id ? 600 : 400 }}
            onClick={() => pickUser(id)}>
            {id ?? 'Guest'}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 360px', minWidth: 320 }}>
          <CioPia
            key={mountKey}
            apiKey={DEMO_API_KEY}
            itemId={DEMO_ITEM_ID}
            itemName={DEMO_ITEM_NAME}
            displayConfigs={{ mode: 'conversation' }}
            persistConversation={{ enabled: true }}
            userId={userId}
          />
        </div>

        <section aria-label='Storage' style={{ ...panelStyle, flex: '1 1 280px' }}>
          <p style={{ margin: 0, color: MUTED }}>
            Stored in {userId ? 'localStorage' : 'sessionStorage'} for {who}.
          </p>
          <StorageView keys={keys} currentKey={currentKey} />
          <div style={rowStyle}>
            <button type='button' style={buttonStyle} onClick={() => window.location.reload()}>
              Reload page
            </button>
            <button
              type='button'
              style={buttonStyle}
              onClick={() => {
                clearPersistedConversations({ apiKey: DEMO_API_KEY, userId });
                setMountKey((key) => key + 1);
              }}>
              Clear history of {who}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

const meta = {
  title: 'Examples/Persistence',
  component: CioPia,
  parameters: {
    a11y: { test: 'error' },
    layout: 'padded',
  },
  argTypes: functionArgTypes,
  tags: ['!dev'],
} satisfies Meta<typeof CioPia>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Persistence against the live API. The props are set in code, so a reload keeps them: pick a
 * guest or a shopper, ask, reload, and watch what is stored.
 */
export const Playground: Story = {
  args: { apiKey: DEMO_API_KEY, itemId: DEMO_ITEM_ID, itemName: DEMO_ITEM_NAME },
  render: () => <PersistencePlayground />,
};
