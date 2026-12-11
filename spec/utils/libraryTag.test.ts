import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import type { ConstructorClientOptions } from '@constructor-io/constructorio-client-javascript/lib/types';
import { LIBRARY_TAG, withLibraryRequests, withLibraryTag } from '../../src/utils/libraryTag';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_ITEM_NAME } from '../../src/constants';

type QueueArgs = [url: string, method: string, body?: Record<string, unknown>];

describe('withLibraryTag', () => {
  const params = { itemId: DEMO_ITEM_ID, itemName: DEMO_ITEM_NAME };
  let client: InstanceType<typeof ConstructorIOClient>;
  let queue: jest.SpyInstance;

  // A host's own client, with its own tag and identity.
  beforeEach(() => {
    client = new ConstructorIOClient({
      apiKey: DEMO_API_KEY,
      version: 'ciojs-client-host',
      clientId: 'host-client-id',
      sessionId: 7,
      userId: 'host-user',
      segments: ['host-segment'],
      testCells: { pia: 'on' },
    });
    const { requests } = client.tracker as unknown as {
      requests: { queue: () => void; send: () => void };
    };
    queue = jest.spyOn(requests, 'queue').mockImplementation(() => {});
    jest.spyOn(requests, 'send').mockImplementation(() => {});
  });

  const lastEvent = () => {
    const [url, , body] = queue.mock.calls.at(-1) as QueueArgs;
    return { query: new URL(url).searchParams, body: body ?? {} };
  };

  it('sends events with the library tag in the URL and body', () => {
    withLibraryTag(client.tracker).trackProductInsightsAgentFocus(params);

    const { query, body } = lastEvent();
    expect(query.get('c')).toBe(LIBRARY_TAG);
    expect(body.c).toBe(LIBRARY_TAG);
  });

  it("keeps the rest of the host client's options", () => {
    withLibraryTag(client.tracker).trackProductInsightsAgentFocus(params);

    const { query, body } = lastEvent();
    expect(query.get('key')).toBe(DEMO_API_KEY);
    expect(query.get('i')).toBe('host-client-id');
    expect(query.get('s')).toBe('7');
    expect(query.get('ui')).toBe('host-user');
    expect(body).toMatchObject({ us: ['host-segment'], 'ef-pia': 'on', item_id: DEMO_ITEM_ID });
  });

  it('reads options when an event is sent, so later changes apply', () => {
    const tracker = withLibraryTag(client.tracker);
    client.setClientOptions({ userId: 'logged-in' } as ConstructorClientOptions);

    tracker.trackProductInsightsAgentFocus(params);

    expect(lastEvent().query.get('ui')).toBe('logged-in');
  });

  it('follows an options object the host replaces', () => {
    const tracker = withLibraryTag(client.tracker);
    const { tracker: host } = client as unknown as {
      tracker: { options: Record<string, unknown> };
    };
    host.options = { ...host.options, userId: 'replaced' };

    tracker.trackProductInsightsAgentFocus(params);

    const { query } = lastEvent();
    expect(query.get('ui')).toBe('replaced');
    expect(query.get('c')).toBe(LIBRARY_TAG);
  });

  it('sends with the host tag, without throwing, when the host freezes its options later', () => {
    const tracker = withLibraryTag(client.tracker);
    Object.freeze((client.tracker as unknown as { options: object }).options);

    expect(() => tracker.trackProductInsightsAgentFocus(params)).not.toThrow();
    expect(lastEvent().query.get('c')).toBe('ciojs-client-host');
  });

  it("retries on the host's tracker when a call fails on the tagged one", () => {
    const sent: unknown[] = [];
    const host = {
      options: { version: 'ciojs-client-host' },
      // Stands in for a client whose methods only work on the real instance, such as private fields.
      track(this: typeof host) {
        if (this !== host) throw new TypeError('Cannot read private member');
        sent.push(this.options.version);
      },
    };

    expect(() => withLibraryTag(host).track()).not.toThrow();
    expect(sent).toEqual(['ciojs-client-host']);
  });

  it("leaves the host's own events with the host's tag", () => {
    withLibraryTag(client.tracker);

    client.tracker.trackProductInsightsAgentFocus(params);

    expect(lastEvent().query.get('c')).toBe('ciojs-client-host');
  });

  it('returns a tracker without options unchanged', () => {
    const tracker = { trackProductInsightsAgentFocus: jest.fn() };

    expect(withLibraryTag(tracker)).toBe(tracker);
  });

  it('returns a tracker that already has the library tag unchanged', () => {
    const own = new ConstructorIOClient({ apiKey: DEMO_API_KEY, version: LIBRARY_TAG });

    expect(withLibraryTag(own.tracker)).toBe(own.tracker);
  });
});

describe('withLibraryRequests', () => {
  let client: InstanceType<typeof ConstructorIOClient>;
  let fetch: jest.Mock;

  // A host's own client, with its own tag and identity.
  beforeEach(() => {
    fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ result_id: 'result-id', status: 'complete' }),
    }));
    client = new ConstructorIOClient({
      apiKey: DEMO_API_KEY,
      version: 'ciojs-client-host',
      clientId: 'host-client-id',
      sessionId: 7,
      fetch,
    } as ConstructorClientOptions);
  });

  const lastQuery = () => new URL(fetch.mock.calls.at(-1)[0] as string).searchParams;

  const pageContext = { pageType: 'pdp' as const, itemId: DEMO_ITEM_ID };

  it('sends API requests with the library tag, keeping the host identity', async () => {
    await withLibraryRequests(client.agent).getQnaZeroStateInsights({ pageContext, stream: false });

    const query = lastQuery();
    expect(query.get('c')).toBe(LIBRARY_TAG);
    expect(query.get('key')).toBe(DEMO_API_KEY);
    expect(query.get('i')).toBe('host-client-id');
    expect(query.get('s')).toBe('7');
  });

  it("leaves the host's own requests with the host's tag", async () => {
    withLibraryRequests(client.agent);
    await client.agent.getQnaZeroStateInsights({ pageContext, stream: false });

    expect(lastQuery().get('c')).toBe('ciojs-client-host');
  });

  it('tags answer requests too', async () => {
    await withLibraryRequests(client.agent).getQnaInsights({
      shopperInput: 'Is it waterproof?',
      pageContext,
      stream: false,
    });

    expect(lastQuery().get('c')).toBe(LIBRARY_TAG);
  });

  it('returns one wrapper per module', () => {
    expect(withLibraryRequests(client.agent)).toBe(withLibraryRequests(client.agent));
  });
});
