/**
 * Offline contract harness shared by every E2E spec: a synthetic IAM session and
 * page routes answering /v1/* and the transactor socket in the backend's real shapes.
 */
import type { Page } from '@playwright/test'
import { brand } from '../src/data/brand.ts'
import { body as zapBody, decode as zapDecode, encode as zapEncode, frame as zapFrame, Kind as ZapKind } from '../src/data/zap.ts'

export const SPACE_UUID = '1b4e2a27-e93f-4e94-a162-4a879b7d7940'
export const HUMAN_UUID = '2d4d67ab-30f1-474e-b81f-f60461852259'
export const DEV_UUID = '1ec93266-92cd-529b-b1ea-393ea25cb45f'
export const GENERAL_CH_ID = 'ch-general-1001'
export const THREAD_PARENT_ID = 'msg-parent-1001'

export function makeSyntheticJwt(claims: Record<string, unknown>): string {
  const b64url = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  return `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url(claims)}.sig`
}

export interface ContractHarness {
  requests: Array<{ method: string; path: string; body: unknown }>
  livekitWsUrls: string[]
  pageErrors: string[]
  consoleErrors: string[]
  /** The transactor plane's documents, mutated by every `tx` the app writes. */
  docs: PlaneDoc[]
  /** Every write (`tx`) the transactor was sent, in order. */
  txs: Array<Record<string, unknown>>
  /** The class of every `findAll` the transactor was asked, in order. */
  findAlls: string[]
}

/** Ways the mocked backend can misbehave, for the honest-state tests. */
export interface HarnessFaults {
  /** The issue read: held until this settles, then refused with `error` if given. */
  issues?: { hold?: Promise<void>; error?: unknown }
  /** `/v1/team/inbox` answers 502. */
  inboxFails?: boolean
  /** The account `selectWorkspace` names, when it should differ from the IAM subject. */
  planeAccount?: string
  /** `getUserWorkspaces` answers no spaces at all. */
  noSpaces?: boolean
}

export type PlaneDoc = Record<string, unknown> & { _id: string; _class: string }

export interface HarnessOptions {
  /** Seed documents on the transactor plane (projects, statuses, people, issues). */
  docs?: PlaneDoc[]
  /** Extra channel messages, answered by GET /v1/team/channels/:id/messages for their `channel`. */
  messages?: Array<Record<string, unknown>>
  /**
   * The whole chat fixture in place of the default (#general, one message with
   * one reply): its channels, their top-level messages, and thread replies.
   */
  chat?: {
    channels: Array<Record<string, unknown>>
    messages: Array<Record<string, unknown>>
    replies: Array<Record<string, unknown>>
  }
  /** Ways the backend misbehaves (see `HarnessFaults`). */
  faults?: HarnessFaults
  /** Inbox items in the backend's `teamInboxItem` shape; defaults to one mention. */
  inbox?: Array<Record<string, unknown>>
  /**
   * HIP-1452 approvals answered by GET /v1/inbox/approvals; a decide sets the
   * row's status, and a decide whose `params_digest` differs answers 409.
   */
  approvals?: Array<Record<string, unknown>>
}

const TX_CREATE = 'core:class:TxCreateDoc'
const TX_UPDATE = 'core:class:TxUpdateDoc'
const TX_REMOVE = 'core:class:TxRemoveDoc'
const TX_APPLY_IF = 'core:class:TxApplyIf'

/** `findAll`'s query, as far as this client asks it: equality and `$in`. */
const matches = (doc: PlaneDoc, query: Record<string, unknown>): boolean =>
  Object.entries(query).every(([k, want]) => {
    const have = doc[k]
    if (want && typeof want === 'object' && Array.isArray((want as { $in?: unknown[] }).$in)) {
      return (want as { $in: unknown[] }).$in.includes(have)
    }
    return have === want
  })

/** Apply one transaction to the plane the way the server's txapply does. */
const applyTx = (docs: PlaneDoc[], tx: Record<string, unknown>): void => {
  const cls = tx._class
  if (cls === TX_APPLY_IF) {
    for (const inner of (tx.txes as Array<Record<string, unknown>>) ?? []) applyTx(docs, inner)
    return
  }
  const id = String(tx.objectId ?? '')
  const at = docs.findIndex((d) => d._id === id)
  if (cls === TX_CREATE) {
    docs.push({
      ...(tx.attributes as Record<string, unknown>),
      _id: id,
      _class: String(tx.objectClass),
      space: tx.objectSpace,
      modifiedOn: tx.modifiedOn,
      modifiedBy: tx.modifiedBy,
      createdOn: tx.modifiedOn,
      ...(tx.attachedTo ? { attachedTo: tx.attachedTo, attachedToClass: tx.attachedToClass, collection: tx.collection } : {}),
    })
  } else if (cls === TX_UPDATE && at >= 0) {
    docs[at] = { ...docs[at]!, ...(tx.operations as Record<string, unknown>), modifiedOn: tx.modifiedOn }
  } else if (cls === TX_REMOVE && at >= 0) {
    docs.splice(at, 1)
  }
}

export async function setupContractHarness(page: Page, options: HarnessOptions = {}): Promise<ContractHarness> {
  const faults = options.faults ?? {}
  const harness: ContractHarness = {
    docs: [...(options.docs ?? [])],
    txs: [],
    findAlls: [],
    requests: [],
    livekitWsUrls: [],
    pageErrors: [],
    consoleErrors: [],
  }

  const nowSec = Math.floor(Date.now() / 1000)
  const accessToken = makeSyntheticJwt({
    iss: brand.issuer,
    aud: ['hanzo-app'],
    sub: HUMAN_UUID,
    name: 'Alice Engineer',
    preferred_username: 'alice',
    email: 'alice@hanzo.ai',
    owner: 'hanzo',
    iat: nowSec,
    exp: nowSec + 3600,
  })
  const expiresAtMs = String((nowSec + 3600) * 1000)

  await page.addInitScript(
    ({ token, expMs }) => {
      window.localStorage.setItem('hanzo_iam_access_token', token)
      window.localStorage.setItem('hanzo_iam_expires_at', expMs)
    },
    { token: accessToken, expMs: expiresAtMs },
  )

  // The cookie notice can open at any moment after boot; refuse optional cookies
  // whenever it covers what a test is about to press, as a visitor would.
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Close and use essential cookies only' }),
    // Dispatched on the button itself: the notice can sit under an open modal.
    (close) => close.dispatchEvent('click'),
  )

  page.on('pageerror', (err) => harness.pageErrors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text()
      // Ignore expected WebSocket abort/close logs from intercepted mock WS in offline E2E
      if (/WebSocket|live\.hanzo\.ai|transactor/i.test(txt)) return
      harness.consoleErrors.push(txt)
    }
  })

  // Stateful mock backend implementing the exact live production API contract
  const agents = [
    {
      id: 'agent-dev-1',
      name: 'dev',
      model: 'zen6-coder',
      description: 'Engineering specialist',
      instructions: 'Help with code',
      status: 'ready',
      executionMode: 'one-shot',
    },
  ]

  const channels: Array<Record<string, unknown>> = options.chat?.channels ?? [
    {
      id: GENERAL_CH_ID,
      space: SPACE_UUID,
      name: 'general',
      topic: 'Live engineering room',
      kind: 'public',
      direct: false,
      private: false,
      archived: false,
      members: [HUMAN_UUID, DEV_UUID],
    },
  ]
  const messages: Array<Record<string, unknown>> = [
    ...(options.chat?.messages ?? [
      {
        id: THREAD_PARENT_ID,
        channel: GENERAL_CH_ID,
        author: DEV_UUID,
        text: 'Production build is green and live contract is active.',
        mentions: [],
        createdOn: Date.now() - 60_000,
        replies: 1,
        reactions: [],
        files: [],
      },
    ]),
    ...(options.messages ?? []),
  ]
  // Thread replies: the fixture's, plus any reply an inbox item carries.
  const replies: Array<Record<string, unknown>> = [
    ...(options.inbox ?? [])
      .map((i) => i.message as Record<string, unknown> | undefined)
      .filter((m): m is Record<string, unknown> => Boolean(m?.thread)),
    ...(options.chat?.replies ?? [
      {
        id: 'reply-1',
        channel: GENERAL_CH_ID,
        thread: THREAD_PARENT_ID,
        author: HUMAN_UUID,
        text: 'Confirmed live thread reply.',
        mentions: [],
        createdOn: Date.now() - 10_000,
        replies: 0,
        reactions: [],
        files: [],
      },
    ]),
  ]

  // Intercept LiveKit WebSocket connection attempts from Room.connect()
  await page.routeWebSocket(/wss:\/\/live\.hanzo\.ai\/.*/, (ws) => {
    harness.livekitWsUrls.push(ws.url().split('?')[0]!)
    // Keep socket open briefly so Room.connect attempt is cleanly observed
    ws.onMessage(() => {
      /* noop */
    })
  })

  // Intercept transactor WebSocket and speak ZAP framing so `<Space>` settles cleanly offline
  await page.routeWebSocket(/wss:\/\/api\.hanzo\.ai\/v1\/team\/transactor\/.*/, (ws) => {
    ws.onMessage((msg) => {
      const bytes = typeof msg === 'string' ? Buffer.from(msg) : new Uint8Array(msg)
      const env = zapDecode(bytes)
      if (!env) return
      const text = zapBody(env)
      if (text === 'ping') {
        ws.send(Buffer.from(zapEncode({ id: 0, kind: ZapKind.response, method: '', payload: new TextEncoder().encode('pong!') })))
        return
      }
      try {
        const rpc = JSON.parse(text) as { id?: number; method?: string; params?: unknown[] }
        if (typeof rpc.id !== 'number') return
        const params = rpc.params ?? []
        const id = rpc.id
        let result: unknown = { version: '1.0', serverVersion: 'e2e' }
        if (rpc.method === 'findAll') harness.findAlls.push(String(params[0] ?? ''))
        const issueFault = faults.issues
        if (rpc.method === 'findAll' && params[0] === 'tracker:class:Issue' && issueFault) {
          const [cls, query] = params as [string, Record<string, unknown> | undefined]
          void (issueFault.hold ?? Promise.resolve()).then(() =>
            ws.send(
              Buffer.from(
                zapFrame(id, ZapKind.response, 'findAll', issueFault.error !== undefined
                  ? { id, error: issueFault.error }
                  : { id, result: harness.docs.filter((d) => d._class === cls && matches(d, query ?? {})) }),
              ),
            ),
          )
          return
        }
        if (rpc.method === 'findAll') {
          const [cls, query] = params as [string, Record<string, unknown> | undefined]
          result = harness.docs.filter((d) => d._class === cls && matches(d, query ?? {}))
        } else if (rpc.method === 'tx') {
          const tx = params[0] as Record<string, unknown>
          harness.txs.push(tx)
          applyTx(harness.docs, tx)
          result = { success: true }
        }
        ws.send(Buffer.from(zapFrame(rpc.id, ZapKind.response, rpc.method ?? '', { id: rpc.id, result })))
        // The server echoes every write back on the broadcast; that is how the board re-reads.
        if (rpc.method === 'tx') {
          ws.send(Buffer.from(zapFrame(0, ZapKind.push, '', { result: [params[0]] })))
        }
      } catch {
        /* ignore */
      }
    })
  })

  // Intercept IAM discovery and userinfo at the issuer the app itself signs in
  // with: a hardcoded host went stale when the issuer moved and every signed-in
  // test fell through to the live site.
  await page.route((url) => url.origin === brand.issuer && url.pathname === '/.well-known/openid-configuration', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ userinfo_endpoint: `${brand.issuer}/v1/iam/oauth/userinfo` }),
    }),
  )
  await page.route((url) => url.origin === brand.issuer && url.pathname.startsWith('/v1/iam/'), async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        sub: HUMAN_UUID,
        name: 'Alice Engineer',
        preferred_username: 'alice',
        email: 'alice@hanzo.ai',
        owner: 'hanzo',
      }),
    })
  })

  // Intercept all Hanzo Cloud `/v1/*` contract routes
  await page.route(/https:\/\/api\.hanzo\.ai\/v1\/.*/, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method().toUpperCase()
    let body: unknown = null
    const raw = req.postData()
    if (raw) {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw
      }
    }
    harness.requests.push({ method, path, body })

    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: status === 204 ? '' : JSON.stringify(data),
      })

    if (path === '/v1/account/appearance') {
      return json({ font: 'default', density: 'default' })
    }

    if (path === '/v1/team/account' && method === 'POST') {
      const rpc = (body as { method?: string })?.method
      if (rpc === 'getUserWorkspaces' && faults.noSpaces) return json({ result: [] })
      if (rpc === 'getUserWorkspaces') {
        return json({
          result: [{ uuid: SPACE_UUID, name: 'Hanzo', url: 'hanzo', org: 'hanzo', role: 'OWNER' }],
        })
      }
      if (rpc === 'selectWorkspace') {
        return json({
          result: {
            token: makeSyntheticJwt({ account: faults.planeAccount ?? HUMAN_UUID, workspace: SPACE_UUID }),
            endpoint: 'wss://api.hanzo.ai/v1/team/transactor',
            workspace: SPACE_UUID,
            account: faults.planeAccount ?? HUMAN_UUID,
          },
        })
      }
      return json({ result: {} })
    }

    if (path === '/v1/team/members') {
      return json({
        members: [
          {
            id: HUMAN_UUID,
            name: 'Alice Engineer',
            bot: false,
            role: 'owner',
            active: true,
            presence: 'online',
            personRef: `person-${HUMAN_UUID}`,
          },
          {
            id: DEV_UUID,
            name: 'dev',
            bot: true,
            role: 'member',
            active: true,
            presence: 'online',
            personRef: `person-${DEV_UUID}`,
          },
        ],
        degraded: [],
      })
    }

    if (path === '/v1/team/channels' && method === 'GET') {
      return json({ channels })
    }

    const roomPath = /^\/v1\/team\/channels\/([^/]+)\/messages$/.exec(path)
    if (roomPath && method === 'GET') {
      return json({ messages: messages.filter((m) => m.channel === roomPath[1]) })
    }

    if (roomPath && method === 'POST') {
      const payload = body as { space: string; text: string }
      const created = {
        id: `msg-${Date.now()}`,
        channel: roomPath[1],
        author: HUMAN_UUID,
        text: payload.text,
        mentions: payload.text.includes(`<@${DEV_UUID}>`) ? [DEV_UUID] : [],
        createdOn: Date.now(),
        replies: 0,
        reactions: [],
        files: [],
      }
      messages.push(created)
      return json(created, 201)
    }

    const threadPath = /^\/v1\/team\/messages\/([^/]+)\/replies$/.exec(path)
    if (threadPath && method === 'GET') {
      return json({ messages: replies.filter((r) => r.thread === threadPath[1]) })
    }

    if (threadPath && method === 'POST') {
      const payload = body as { space: string; text: string }
      const parent = messages.find((m) => m.id === threadPath[1])
      const created = {
        id: `reply-${Date.now()}`,
        channel: parent?.channel ?? GENERAL_CH_ID,
        thread: threadPath[1],
        author: HUMAN_UUID,
        text: payload.text,
        mentions: [],
        createdOn: Date.now(),
        replies: 0,
        reactions: [],
        files: [],
      }
      replies.push(created)
      return json(created, 201)
    }

    // POST /v1/team/dms (cloud apps/team channel_members.go openDirect): {channel, created}
    if (path === '/v1/team/dms' && method === 'POST') {
      const members = [HUMAN_UUID, ...((body as { members?: string[] })?.members ?? [])]
      return json(
        {
          channel: {
            id: `dm-${members[1]}`,
            space: SPACE_UUID,
            name: '',
            topic: '',
            kind: 'direct',
            direct: true,
            private: true,
            archived: false,
            members,
          },
          created: true,
        },
        201,
      )
    }

    if (path === '/v1/integrations') {
      return json({ integrations: [{ provider: 'github', active: true }] })
    }

    if (path === '/v1/team/inbox' && faults.inboxFails) {
      return json({ error: 'inbox store unavailable' }, 502)
    }

    if (path === '/v1/team/inbox') {
      const items = options.inbox ?? [
        {
          id: 'inbox-1',
          space: SPACE_UUID,
          reason: 'mention',
          read: false,
          archived: false,
          createdOn: Date.now() - 30_000,
          channel: GENERAL_CH_ID,
          message: messages[0],
        },
      ]
      return json({ items, unread: items.filter((i) => !i.read).length })
    }

    if (path === '/v1/team/docs') {
      return json({
        teamspaces: [{ id: 'ts-1', name: 'Engineering', private: false, archived: false }],
        docs: [
          {
            id: 'doc-1',
            space: SPACE_UUID,
            teamspace: 'ts-1',
            title: 'Architecture Spec',
            rank: 'a',
            author: HUMAN_UUID,
            createdOn: Date.now() - 120_000,
            modifiedOn: Date.now() - 60_000,
            comments: 2,
            collaborator: 'doc-collab-1',
          },
        ],
      })
    }

    if (path === '/v1/meet/health') {
      return json({ ready: true, service: 'meet', status: 'ok' })
    }

    if (path === '/v1/meet/session') {
      return json({
        identity: HUMAN_UUID,
        name: 'Alice Engineer',
        ws: 'wss://live.hanzo.ai',
        spaces: [{ uuid: SPACE_UUID, name: 'Hanzo', url: 'hanzo', role: 'OWNER' }],
      })
    }

    if (path === '/v1/meet/call') {
      return json({
        name: `${SPACE_UUID}:${url.searchParams.get('channel') || 'office-theater'}`,
        ws: 'wss://live.hanzo.ai',
        ready: true,
      })
    }

    if (path === '/v1/meet/getToken' && method === 'POST') {
      const lkToken = makeSyntheticJwt({
        sub: HUMAN_UUID,
        name: 'Alice Engineer',
        video: { roomJoin: true, room: (body as { roomName?: string })?.roomName || 'office-theater' },
        exp: nowSec + 3600,
      })
      return route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: lkToken,
      })
    }

    if (path === '/v1/bot/members') {
      return json({
        bots: [
          {
            id: 'agent-dev-1',
            name: 'dev',
            userId: DEV_UUID,
            personRef: `person-${DEV_UUID}`,
            active: true,
          },
        ],
      })
    }

    if (path === '/v1/agents' && method === 'GET') {
      return json({ agents })
    }

    if (path === '/v1/agents' && method === 'POST') {
      const p = body as { name: string; model?: string; description?: string; instructions: string }
      const created = {
        id: 'agent-e2e-temp',
        name: p.name,
        model: p.model || 'zen6-coder',
        description: p.description || 'Temporary E2E agent',
        instructions: p.instructions,
        status: 'ready',
        executionMode: 'one-shot',
      }
      agents.push(created)
      return json(created, 201)
    }

    if (path === '/v1/agents/agent-dev-1/run' && method === 'POST') {
      return json({
        id: 'run-dev-collab-1',
        agentId: 'agent-dev-1',
        status: 'ok',
        output: 'Task completed on Zen worker.',
        durationMs: 38,
      })
    }

    if (path === '/v1/agents/agent-e2e-temp/run' && method === 'POST') {
      return json({
        id: 'run-e2e-1',
        agentId: 'agent-e2e-temp',
        status: 'ok',
        output: 'E2E_OK',
        durationMs: 42,
      })
    }

    const approvals = options.approvals ?? []
    if (path === '/v1/inbox/approvals' && method === 'GET') {
      const status = url.searchParams.get('status')
      return json({ data: approvals.filter((a) => !status || a.status === status) })
    }
    const decide = /^\/v1\/inbox\/approvals\/([^/]+)\/decide$/.exec(path)
    if (decide && method === 'POST') {
      const row = approvals.find((a) => a.id === decodeURIComponent(decide[1]!))
      if (!row) return json({ detail: 'approval not found' }, 404)
      const d = body as { decision?: string; params_digest?: string }
      if (row.status !== 'pending' || d.params_digest !== row.params_digest) {
        return json({ detail: 'params_digest does not match bound approval payload' }, 409)
      }
      row.status = d.decision
      row.decided_by = HUMAN_UUID
      row.receipt_hash = 'e2e-receipt'
      return json(row)
    }

    if (path === '/v1/agents/agent-e2e-temp' && method === 'DELETE') {
      const idx = agents.findIndex((a) => a.id === 'agent-e2e-temp')
      if (idx >= 0) agents.splice(idx, 1)
      return json(null, 204)
    }

    return json({ ok: true })
  })

  return harness
}

export const PROJECT_ID = 'proj-eng-1'
export const ISSUE_ID = 'issue-eng-7'

/** A project, its four workflow columns, and the two people on the roster. */
export const trackerSeed = (): PlaneDoc[] => [
  {
    _id: PROJECT_ID,
    _class: 'tracker:class:Project',
    space: PROJECT_ID,
    modifiedOn: 1,
    name: 'Engineering',
    identifier: 'ENG',
    sequence: 7,
    archived: false,
    private: false,
    members: [],
  },
  ...(
    [
      ['st-backlog', 'Backlog', 'tracker:issueStatusCategory:Backlog'],
      ['st-todo', 'Todo', 'tracker:issueStatusCategory:Unstarted'],
      ['st-doing', 'In Progress', 'tracker:issueStatusCategory:Started'],
      ['st-done', 'Done', 'tracker:issueStatusCategory:Completed'],
    ] as const
  ).map(([id, name, category], i) => ({
    _id: id,
    _class: 'tracker:class:IssueStatus',
    space: PROJECT_ID,
    modifiedOn: 1,
    name,
    category,
    rank: String(i),
  })),
  {
    _id: `person-${HUMAN_UUID}`,
    _class: 'contact:class:Person',
    space: 'contact:space:Contacts',
    modifiedOn: 1,
    name: 'Alice Engineer',
    personUuid: HUMAN_UUID,
  },
  {
    _id: `person-${DEV_UUID}`,
    _class: 'contact:class:Person',
    space: 'contact:space:Contacts',
    modifiedOn: 1,
    name: 'dev',
    personUuid: DEV_UUID,
    position: 'Agent',
  },
]

const handoffFooter = (meta: Record<string, unknown>) =>
  `<!-- hanzo:handoff:v1 ${JSON.stringify(meta)} -->`

/** An issue handed to @dev that has delivered twice: v2 is current, v1 is history. */
export const versionedIssue = (): PlaneDoc => ({
  _id: ISSUE_ID,
  _class: 'tracker:class:Issue',
  space: PROJECT_ID,
  modifiedOn: 2,
  title: 'Ship webhook retry metrics',
  description: [
    'Expose retry counters on /metrics.',
    '',
    handoffFooter({
      owner: { id: `person-${DEV_UUID}`, name: 'dev', kind: 'bot' },
      handedOffBy: 'Alice Engineer',
      handedOffAt: 1_700_000_000_000,
      approvalRequired: true,
      approvalState: 'pending',
      deliverable: {
        version: 2,
        summary: 'Retry counters with per-endpoint labels',
        artifact: 'https://github.com/hanzoai/cloud/pull/912',
        completedBy: '@dev',
        completedAt: 1_700_000_200_000,
        verified: false,
      },
      deliverableHistory: [
        {
          version: 1,
          summary: 'First pass: one global retry counter',
          artifact: 'https://github.com/hanzoai/cloud/pull/901',
          completedBy: '@dev',
          completedAt: 1_700_000_100_000,
          verified: false,
        },
      ],
    }),
  ].join('\n'),
  status: 'st-doing',
  priority: 2,
  number: 7,
  assignee: `person-${DEV_UUID}`,
  collaborators: [`person-${DEV_UUID}`],
  rank: '0|a',
  estimation: 100,
  reportedTime: 75,
})

/** A mention, a thread reply and a document comment, in the backend's `teamInboxItem` shape. */
export const activityInbox = (): Array<Record<string, unknown>> => {
  const replyMsg = {
    id: 'reply-77',
    channel: GENERAL_CH_ID,
    thread: THREAD_PARENT_ID,
    author: DEV_UUID,
    text: 'Retry metrics are live in the thread.',
    mentions: [],
    createdOn: Date.now() - 20_000,
    replies: 0,
    reactions: [],
    files: [],
  }
  const docComment = {
    id: 'doc-msg-3',
    channel: '',
    doc: 'doc-1',
    author: DEV_UUID,
    text: 'Left a note on the architecture spec.',
    mentions: [],
    createdOn: Date.now() - 10_000,
    replies: 0,
    reactions: [],
    files: [],
  }
  return [
      {
        id: 'inbox-mention',
        space: SPACE_UUID,
        reason: 'mention',
        read: false,
        archived: false,
        createdOn: Date.now() - 30_000,
        channel: GENERAL_CH_ID,
        message: {
          id: THREAD_PARENT_ID,
          channel: GENERAL_CH_ID,
          author: DEV_UUID,
          text: 'Production build is green and live contract is active.',
          mentions: [HUMAN_UUID],
          createdOn: Date.now() - 60_000,
          replies: 1,
          reactions: [],
          files: [],
        },
      },
      {
        id: 'inbox-reply',
        space: SPACE_UUID,
        reason: 'reply',
        read: false,
        archived: false,
        createdOn: Date.now() - 20_000,
        channel: GENERAL_CH_ID,
        thread: THREAD_PARENT_ID,
        message: replyMsg,
      },
      {
        id: 'inbox-comment',
        space: SPACE_UUID,
        reason: 'comment',
        read: false,
        archived: false,
        createdOn: Date.now() - 10_000,
        doc: 'doc-1',
        message: docComment,
      },
    ]
}
