import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  FLEET_ENDPOINTS,
  emptyFleetSnapshot,
  fetchFleetOverview,
  filterFleetOverviewByScope,
  formatElapsed,
  type FleetJsonFetcher,
} from './fleetOverview.ts'

function makeFetcher(routes: Record<string, () => unknown | Promise<unknown>>): FleetJsonFetcher {
  return async <T,>(path: string) => {
    const handler = routes[path]
    if (!handler) {
      const err = Object.assign(new Error(`Not found: ${path}`), { status: 404 })
      throw err
    }
    return (await handler()) as T
  }
}

test('aggregates live /v1/agents, /v1/agents/runs, /v1/auto/runs, /v1/platform/health, /v1/build, /v1/project/sites, and /v1/o11y/sentinel/projects in parallel', async () => {
  const now = 1_760_000_000_000
  const fetcher = makeFetcher({
    [FLEET_ENDPOINTS.agents]: () => ({
      agents: [
        { id: 'a1', name: 'Dev Agent', status: 'active', org: 'hanzo' },
        { id: 'a2', name: 'Infra Agent', status: 'paused', org: 'lux' },
      ],
    }),
    [FLEET_ENDPOINTS.agentRuns]: () => ({
      runs: [
        {
          id: 'run-1',
          agentName: 'Dev Agent',
          org: 'hanzo',
          task: 'Deploy pulse overview',
          status: 'running',
          startedAt: now - 75_000,
          sessionId: 'sess-1',
        },
      ],
    }),
    [FLEET_ENDPOINTS.autoRuns]: () => ({
      runs: [
        {
          id: 'auto-1',
          flowName: 'Release train',
          org: 'lux',
          status: 'WAITING_APPROVAL',
          startTime: now - 240_000,
        },
      ],
    }),
    [FLEET_ENDPOINTS.platformHealth]: () => ({
      nodes: [
        { name: 'evo', status: 'healthy' },
        { name: 'dgx', status: 'healthy' },
        { name: 'van', status: 'healthy' },
      ],
      services: {
        cloud: 'ok',
        s3: 'ok',
        sql: 'ok',
        datastore: 'ok',
        git: 'ok',
        mail: 'ok',
        markets: 'ok',
        ingress: 'ok',
      },
    }),
    [FLEET_ENDPOINTS.builds]: () => ({
      builds: [{ id: 'b-1', name: 'hanzoai/team', status: 'succeeded', org: 'hanzo' }],
    }),
    [FLEET_ENDPOINTS.sites]: () => ({
      sites: [
        { id: 's-1', slug: 'hanzo-team', name: 'hanzo.team', liveUrl: 'https://hanzo.team', status: 'live', org: 'hanzo', updatedAt: now - 10_000 },
        { id: 's-2', slug: 'lux-network', name: 'lux.network', liveUrl: 'https://lux.network', status: 'live', org: 'lux', updatedAt: now - 20_000 },
      ],
    }),
    [FLEET_ENDPOINTS.sentinelProjects]: () => ({
      projects: [
        { id: 'p-1', name: 'team-web', org: 'hanzo', unresolvedCount: 4, severity: 'critical' },
        { id: 'p-2', name: 'lux-rpc', org: 'lux', unresolvedCount: 1, severity: 'warning' },
      ],
    }),
  })

  const snap = await fetchFleetOverview(fetcher, undefined, now)

  assert.equal(snap.updatedAt, now)
  assert.equal(snap.agenticTeam.status, 'ready')
  assert.equal(snap.agenticTeam.data?.activeAgentsCount, 1)
  assert.equal(snap.agenticTeam.data?.totalAgentsCount, 2)
  assert.deepEqual(
    snap.agenticTeam.data?.activeRuns.map((r) => [r.id, r.status]),
    [
      ['auto-1', 'waiting_decision'],
      ['run-1', 'working'],
    ],
  )

  assert.equal(snap.infrastructure.status, 'ready')
  assert.equal(snap.infrastructure.data?.allHealthy, true)
  assert.equal(snap.infrastructure.data?.healthyTotal, 11)
  assert.equal(snap.infrastructure.data?.totalUnits, 11)

  assert.equal(snap.surfaces.status, 'ready')
  assert.equal(snap.surfaces.data?.sitesCount, 2)
  assert.equal(snap.surfaces.data?.openAlertsCount, 5)

  // Scope toggle to current org narrows agents, runs, sites, and Sentinel alerts.
  const scoped = filterFleetOverviewByScope(snap, 'org', 'hanzo')
  assert.equal(scoped.agenticTeam.data?.activeAgentsCount, 1)
  assert.equal(scoped.agenticTeam.data?.totalAgentsCount, 1)
  assert.deepEqual(scoped.agenticTeam.data?.activeRuns.map((r) => r.id), ['run-1'])
  assert.equal(scoped.surfaces.data?.sitesCount, 1)
  assert.equal(scoped.surfaces.data?.openAlertsCount, 4)
})

test('partial API failure preserves healthy slices and marks ONLY the failed slice with an honest error state', async () => {
  const fetcher = makeFetcher({
    [FLEET_ENDPOINTS.agents]: () => [{ id: 'a1', name: 'Coder', status: 'active' }],
    [FLEET_ENDPOINTS.agentRuns]: () => [],
    [FLEET_ENDPOINTS.autoRuns]: () => [],
    [FLEET_ENDPOINTS.platformHealth]: () => {
      throw Object.assign(new Error('platform gateway 503'), { status: 503 })
    },
    [FLEET_ENDPOINTS.builds]: () => {
      throw Object.assign(new Error('factory 503'), { status: 503 })
    },
    [FLEET_ENDPOINTS.sites]: () => [{ id: 's-1', name: 'hanzo.team', status: 'live' }],
    [FLEET_ENDPOINTS.sentinelProjects]: () => {
      throw Object.assign(new Error('sentinel unreachable'), { status: 502 })
    },
  })

  const snap = await fetchFleetOverview(fetcher)

  assert.equal(snap.agenticTeam.status, 'ready')
  assert.equal(snap.agenticTeam.data?.activeAgentsCount, 1)

  assert.equal(snap.infrastructure.status, 'error')
  assert.equal(snap.infrastructure.data, null)
  assert.match(snap.infrastructure.error ?? '', /platform gateway 503/)

  assert.equal(snap.surfaces.status, 'ready')
  assert.equal(snap.surfaces.data?.sitesCount, 1)
  assert.equal(snap.surfaces.data?.openAlertsCount, null)
  assert.match(snap.surfaces.partialError ?? '', /sentinel unreachable/)
})

test('surfaces degraded nodes/services and queued/failed builds while keeping zero fake rows when empty or loading', async () => {
  const loading = emptyFleetSnapshot('loading')
  assert.equal(loading.agenticTeam.status, 'loading')
  assert.equal(loading.agenticTeam.data, null)
  assert.equal(loading.infrastructure.status, 'loading')
  assert.equal(loading.surfaces.status, 'loading')

  const degraded = await fetchFleetOverview(
    makeFetcher({
      [FLEET_ENDPOINTS.agents]: () => [],
      [FLEET_ENDPOINTS.agentRuns]: () => [],
      [FLEET_ENDPOINTS.autoRuns]: () => [],
      [FLEET_ENDPOINTS.platformHealth]: () => ({
        nodes: [
          { name: 'evo', status: 'healthy' },
          { name: 'dgx', status: 'degraded', detail: 'Thermal throttle' },
        ],
        services: { cloud: 'ok', ingress: { status: 'unhealthy', message: '502 spike' } },
      }),
      [FLEET_ENDPOINTS.builds]: () => ({
        builds: [
          { id: 'b-fail', name: 'hanzoai/cloud', status: 'failed' },
          { id: 'b-q', name: 'hanzoai/app', status: 'queued' },
        ],
      }),
      [FLEET_ENDPOINTS.sites]: () => [],
      [FLEET_ENDPOINTS.sentinelProjects]: () => [],
    }),
  )

  assert.equal(degraded.agenticTeam.data?.activeAgentsCount, 0)
  assert.equal(degraded.agenticTeam.data?.activeRuns.length, 0)
  assert.equal(degraded.infrastructure.data?.allHealthy, false)
  assert.deepEqual(degraded.infrastructure.data?.degradedNodes.map((n) => n.name), ['dgx'])
  assert.deepEqual(degraded.infrastructure.data?.degradedServices.map((s) => s.name), ['ingress'])
  assert.deepEqual(degraded.infrastructure.data?.failedBuilds.map((b) => b.id), ['b-fail'])
  assert.deepEqual(degraded.infrastructure.data?.queuedBuilds.map((b) => b.id), ['b-q'])

  // Compact live `/v1/platform/health` shape
  const compact = await fetchFleetOverview(
    makeFetcher({
      [FLEET_ENDPOINTS.platformHealth]: () => ({ service: 'platform', status: 'ok', k8s: true, crd: true }),
    }),
  )
  assert.equal(compact.infrastructure.status, 'ready')
  assert.equal(compact.infrastructure.data?.allHealthy, true)
  assert.equal(compact.infrastructure.data?.healthyServices, 3)
  assert.equal(compact.agenticTeam.status, 'unavailable')
  assert.equal(compact.surfaces.status, 'unavailable')

  assert.equal(formatElapsed(1_000, 19_000), '18s')
  assert.equal(formatElapsed(1_000, 135_000), '2m 14s')
})
