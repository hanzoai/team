/**
 * Unified Agentic Team & Infrastructure Overview data layer for Hanzo Team Home (Pulse).
 *
 * Pure, zero-UI, zero-mock aggregation module verified directly in Node's test runner.
 * Fetches all live estate slices in parallel so a failure in one slice marks ONLY that
 * slice as `error` / `unavailable` / `unauthenticated` and NEVER fails the whole panel
 * or fabricates `0` counts or placeholder rows:
 *
 * 1. Agentic Team:
 *    - `GET /v1/agents`
 *    - `GET /v1/agents/runs`
 *    - `GET /v1/auto/runs`
 * 2. Infrastructure & Cluster Fleet:
 *    - `GET /v1/platform/health`
 *    - `GET /v1/build`
 * 3. Live Surfaces & Alerts:
 *    - `GET /v1/project/sites`
 *    - `GET /v1/o11y/sentinel/projects`
 */

export type FleetScope = 'all' | 'org'

export type SliceStatus = 'loading' | 'ready' | 'error' | 'unavailable' | 'unauthenticated'

export interface SliceState<T> {
  status: SliceStatus
  data: T | null
  error: string | null
  /** Non-fatal partial warning when one sub-endpoint failed while another succeeded. */
  partialError?: string | null
}

export type AgentRunStatus = 'working' | 'waiting_decision' | 'failed' | 'idle'

export interface FleetAgent {
  id: string
  name: string
  status: string
  active: boolean
  org?: string
  model?: string
}

export interface AgentSessionRun {
  id: string
  source: 'agent_run' | 'auto_run'
  agentName: string
  org?: string
  summary: string
  status: AgentRunStatus
  startedAt: number
  updatedAt: number
  durationMs?: number
  sessionId?: string
  href: string
}

export interface AgenticTeamData {
  /** Number of active agents from `/v1/agents`, or `null` when `/v1/agents` could not be read. */
  activeAgentsCount: number | null
  /** Total provisioned agents from `/v1/agents`, or `null` when `/v1/agents` could not be read. */
  totalAgentsCount: number | null
  agents: FleetAgent[]
  runs: AgentSessionRun[]
  activeRuns: AgentSessionRun[]
}

export type HealthState = 'healthy' | 'degraded' | 'unhealthy'

export interface FleetNode {
  id: string
  name: string
  health: HealthState
  role?: string
  region?: string
  detail?: string
}

export interface CoreServiceHealth {
  id: string
  name: string
  health: HealthState
  detail?: string
}

export type FactoryBuildStatus = 'queued' | 'running' | 'failed' | 'succeeded'

export interface FactoryBuildItem {
  id: string
  name: string
  org?: string
  status: FactoryBuildStatus
  branch?: string
  commit?: string
  startedAt: number
  detail?: string
  href: string
}

export interface InfraFleetData {
  nodes: FleetNode[]
  services: CoreServiceHealth[]
  builds: FactoryBuildItem[]
  healthyNodes: number
  totalNodes: number
  healthyServices: number
  totalServices: number
  healthyTotal: number
  totalUnits: number
  degradedNodes: FleetNode[]
  degradedServices: CoreServiceHealth[]
  queuedBuilds: FactoryBuildItem[]
  failedBuilds: FactoryBuildItem[]
  runningBuilds: FactoryBuildItem[]
  allHealthy: boolean
  buildsAvailable: boolean
}

export type DeployStatus = 'live' | 'building' | 'failed' | 'unknown'

export interface LiveSiteItem {
  id: string
  name: string
  slug?: string
  url?: string
  org?: string
  deployStatus: DeployStatus
  updatedAt: number
  href: string
}

export interface SentinelAlertProject {
  id: string
  name: string
  org?: string
  openAlerts: number
  severity: 'critical' | 'warning' | 'info'
  lastSeenAt: number
  href: string
}

export interface SurfacesAlertsData {
  /** Total deployed sites from `/v1/project/sites`, or `null` when unavailable/errored. */
  sitesCount: number | null
  sites: LiveSiteItem[]
  /** Total open Sentinel alerts, or `null` when unavailable/errored. */
  openAlertsCount: number | null
  sentinelProjects: SentinelAlertProject[]
}

export interface FleetOverviewSnapshot {
  agenticTeam: SliceState<AgenticTeamData>
  infrastructure: SliceState<InfraFleetData>
  surfaces: SliceState<SurfacesAlertsData>
  updatedAt: number | null
}

export type FleetJsonFetcher = <T = unknown>(path: string, signal?: AbortSignal) => Promise<T>

/** Canonical live endpoints wired by the Agentic Team & Infrastructure overview. */
export const FLEET_ENDPOINTS = {
  agents: '/v1/agents',
  agentRuns: '/v1/agents/runs',
  autoRuns: '/v1/auto/runs',
  platformHealth: '/v1/platform/health',
  builds: '/v1/build',
  sites: '/v1/project/sites',
  sentinelProjects: '/v1/o11y/sentinel/projects',
} as const

type SubErr = { ok: false; kind: 'unauthenticated' | 'unavailable' | 'error'; message: string }
type SubResult<T> = { ok: true; value: T } | SubErr

function isErr<T>(res: SubResult<T>): res is SubErr {
  return res.ok === false
}

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const num = (v: unknown): number | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v)
  return undefined
}

function toMs(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (v <= 0) return 0
    return v < 1e12 ? v * 1000 : v
  }
  if (typeof v === 'string' && v.trim()) {
    const parsed = Date.parse(v)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

function httpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined
  const status = (err as { status?: unknown }).status
  return typeof status === 'number' ? status : undefined
}

function errorMessage(err: unknown, fallback = 'Request failed'): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'string' && err.trim()) return err.trim()
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return fallback
}

async function readJson(fetcher: FleetJsonFetcher, path: string, signal?: AbortSignal): Promise<SubResult<unknown>> {
  try {
    const value = await fetcher<unknown>(path, signal)
    return { ok: true, value }
  } catch (err) {
    const status = httpStatus(err)
    if (status === 401) {
      return { ok: false, kind: 'unauthenticated', message: errorMessage(err, 'Sign in required') }
    }
    if (status === 404 || status === 405 || status === 501) {
      return { ok: false, kind: 'unavailable', message: errorMessage(err, 'Endpoint unavailable') }
    }
    return { ok: false, kind: 'error', message: errorMessage(err, 'Unable to load') }
  }
}

function extractRows(raw: unknown, keys: readonly string[]): unknown[] {
  if (Array.isArray(raw)) return raw
  const envelope = obj(raw)
  for (const key of keys) {
    if (Array.isArray(envelope[key])) return envelope[key] as unknown[]
  }
  return []
}

function isAgentActive(status: string): boolean {
  const s = status.toLowerCase()
  if (!s) return true
  if (['disabled', 'stopped', 'offline', 'archived', 'paused', 'inactive', 'deleted'].includes(s)) return false
  return ['active', 'online', 'running', 'working', 'busy', 'ready', 'enabled', 'healthy', 'idle'].includes(s)
}

function normalizeAgents(raw: unknown): FleetAgent[] {
  const rows = extractRows(raw, ['agents', 'items', 'data'])
  const out: FleetAgent[] = []
  for (const row of rows) {
    const o = obj(row)
    const id = str(o.id) || str(o.slug) || str(o.name)
    const name = str(o.name) || str(o.displayName) || str(o.handle) || id
    if (!id || !name) continue
    const status = str(o.status) || 'active'
    const org = str(o.org ?? o.orgId ?? o.org_id ?? o.workspace ?? o.tenant) || undefined
    out.push({
      id,
      name,
      status,
      active: o.active === undefined ? isAgentActive(status) : Boolean(o.active),
      org,
      model: str(o.model) || undefined,
    })
  }
  return out
}

function mapRunStatus(raw: string): AgentRunStatus {
  const s = raw.toLowerCase()
  if (['waiting_decision', 'waiting_approval', 'needs_approval', 'paused', 'held', 'waiting', 'blocked'].includes(s)) {
    return 'waiting_decision'
  }
  if (['failed', 'error', 'errored', 'timeout', 'crashed'].includes(s)) {
    return 'failed'
  }
  if (['running', 'working', 'in_progress', 'active', 'queued', 'pending', 'starting', 'executing'].includes(s)) {
    return 'working'
  }
  return 'idle'
}

function normalizeAgentRuns(raw: unknown, source: 'agent_run' | 'auto_run'): AgentSessionRun[] {
  const rows = extractRows(raw, ['runs', 'sessions', 'items', 'data'])
  const out: AgentSessionRun[] = []
  for (const row of rows) {
    const o = obj(row)
    const id = str(o.id) || str(o.runId ?? o.run_id)
    if (!id) continue
    const status = mapRunStatus(str(o.status ?? o.state))
    const agentName =
      str(o.agentName ?? o.agent_name ?? o.agent ?? o.actor ?? o.flowName ?? o.flow_name ?? o.name) ||
      str(o.agentId ?? o.agent_id) ||
      (source === 'auto_run' ? 'Automation' : 'Agent')
    const summary =
      str(o.task ?? o.summary ?? o.title ?? o.prompt ?? o.input ?? o.step ?? o.currentStep ?? o.flowName ?? o.flow_name ?? o.output ?? o.error) ||
      `Run ${id.slice(0, 10)}`
    const org = str(o.org ?? o.orgId ?? o.org_id ?? o.workspace ?? o.tenant) || undefined
    const sessionId = str(o.sessionId ?? o.session_id) || undefined
    const startedAt = toMs(o.startedAt ?? o.started_at ?? o.startTime ?? o.createdAt ?? o.created_at ?? o.created)
    const updatedAt = toMs(o.updatedAt ?? o.updated_at ?? o.finishTime ?? o.endedAt ?? o.ended_at) || startedAt
    const durationMs = num(o.durationMs ?? o.duration_ms)

    let href: string
    if (status === 'waiting_decision') {
      href = '/inbox'
    } else if (sessionId) {
      href = `/threads/${encodeURIComponent(sessionId)}`
    } else if (source === 'auto_run') {
      href = '/activity'
    } else {
      href = `/agents/${encodeURIComponent(agentName)}`
    }

    out.push({
      id,
      source,
      agentName,
      org,
      summary,
      status,
      startedAt,
      updatedAt,
      durationMs,
      sessionId,
      href,
    })
  }
  return out
}

const RUN_PRIORITY: Record<AgentRunStatus, number> = {
  waiting_decision: 0,
  failed: 1,
  working: 2,
  idle: 3,
}

function sortRuns(runs: readonly AgentSessionRun[]): AgentSessionRun[] {
  const seen = new Set<string>()
  const deduped: AgentSessionRun[] = []
  for (const r of runs) {
    const key = `${r.source}:${r.id}`
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(r)
  }
  return deduped.sort((a, b) => {
    const rank = RUN_PRIORITY[a.status] - RUN_PRIORITY[b.status]
    if (rank !== 0) return rank
    return (b.updatedAt || b.startedAt) - (a.updatedAt || a.startedAt)
  })
}

function toHealthState(raw: unknown): HealthState {
  if (typeof raw === 'boolean') return raw ? 'healthy' : 'unhealthy'
  const s = str(raw).toLowerCase()
  if (!s || ['ok', 'healthy', 'up', 'ready', 'pass', 'passing', 'online', 'active', 'green', 'running'].includes(s)) {
    return 'healthy'
  }
  if (['degraded', 'warn', 'warning', 'slow', 'partial', 'yellow', 'amber'].includes(s)) {
    return 'degraded'
  }
  return 'unhealthy'
}

function parseHealthCollection<T>(
  raw: unknown,
  build: (id: string, entry: Record<string, unknown>, rawVal: unknown) => T | null,
): T[] {
  const out: T[] = []
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && item.trim()) {
        const built = build(item.trim(), { name: item.trim(), status: 'ok' }, item)
        if (built) out.push(built)
        continue
      }
      const o = obj(item)
      const id = str(o.id ?? o.name ?? o.host ?? o.node ?? o.service)
      if (!id) continue
      const built = build(id, o, item)
      if (built) out.push(built)
    }
    return out
  }
  const map = obj(raw)
  for (const [key, value] of Object.entries(map)) {
    if (!key.trim()) continue
    const o = typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : { status: value }
    const built = build(key.trim(), o, value)
    if (built) out.push(built)
  }
  return out
}

function normalizePlatformHealth(raw: unknown): { nodes: FleetNode[]; services: CoreServiceHealth[] } {
  const root = obj(raw)
  const cluster = obj(root.cluster)
  const rawNodes = root.nodes ?? cluster.nodes ?? root.machines ?? root.hosts
  const rawServices = root.services ?? root.components ?? root.checks

  const nodes = parseHealthCollection<FleetNode>(rawNodes, (id, o, rawVal) => {
    const healthSource = o.healthy !== undefined ? o.healthy : o.ready !== undefined ? o.ready : o.status ?? o.state ?? rawVal
    return {
      id,
      name: str(o.name ?? o.hostname ?? o.host) || id,
      health: toHealthState(healthSource),
      role: str(o.role ?? o.kind ?? o.tier) || undefined,
      region: str(o.region ?? o.zone) || undefined,
      detail: str(o.detail ?? o.message ?? o.error ?? o.reason) || undefined,
    }
  })

  const services = parseHealthCollection<CoreServiceHealth>(rawServices, (id, o, rawVal) => {
    const healthSource = o.healthy !== undefined ? o.healthy : o.ok !== undefined ? o.ok : o.status ?? o.state ?? rawVal
    return {
      id,
      name: str(o.name ?? o.service) || id,
      health: toHealthState(healthSource),
      detail: str(o.detail ?? o.message ?? o.error ?? o.reason) || undefined,
    }
  })

  // Support compact platform health response: `{ service: "platform", status: "ok", k8s: true, crd: true }`
  if (nodes.length === 0 && services.length === 0 && (root.service || root.status !== undefined)) {
    const svcName = str(root.service) || 'platform'
    services.push({
      id: svcName,
      name: svcName,
      health: toHealthState(root.status),
      detail: str(root.message ?? root.error) || undefined,
    })
    if (typeof root.k8s === 'boolean') {
      services.push({ id: 'k8s', name: 'k8s', health: root.k8s ? 'healthy' : 'unhealthy' })
    }
    if (typeof root.crd === 'boolean') {
      services.push({ id: 'crd', name: 'crd', health: root.crd ? 'healthy' : 'unhealthy' })
    }
  }

  return { nodes, services }
}

function mapBuildStatus(raw: string): FactoryBuildStatus {
  const s = raw.toLowerCase()
  if (['queued', 'pending', 'waiting', 'scheduled'].includes(s)) return 'queued'
  if (['running', 'building', 'in_progress', 'active', 'executing'].includes(s)) return 'running'
  if (['failed', 'error', 'errored', 'timeout', 'cancelled', 'canceled'].includes(s)) return 'failed'
  return 'succeeded'
}

function normalizeBuilds(raw: unknown): FactoryBuildItem[] {
  const rows = extractRows(raw, ['builds', 'runs', 'jobs', 'items', 'data'])
  const out: FactoryBuildItem[] = []
  for (const row of rows) {
    const o = obj(row)
    const id = str(o.id ?? o.buildId ?? o.build_id)
    if (!id) continue
    const name = str(o.name ?? o.repo ?? o.project ?? o.target ?? o.service) || `Build ${id.slice(0, 8)}`
    const status = mapBuildStatus(str(o.status ?? o.state))
    out.push({
      id,
      name,
      org: str(o.org ?? o.orgId ?? o.org_id ?? o.workspace) || undefined,
      status,
      branch: str(o.branch ?? o.ref) || undefined,
      commit: str(o.commit ?? o.sha)?.slice(0, 8) || undefined,
      startedAt: toMs(o.startedAt ?? o.started_at ?? o.createdAt ?? o.created_at),
      detail: str(o.error ?? o.message ?? o.summary) || undefined,
      href: str(o.url ?? o.href) || '/activity',
    })
  }
  return out
}

function mapDeployStatus(raw: string): DeployStatus {
  const s = raw.toLowerCase()
  if (['live', 'ready', 'active', 'deployed', 'succeeded', 'ok', 'healthy', 'published'].includes(s)) return 'live'
  if (['building', 'deploying', 'queued', 'pending', 'in_progress', 'running'].includes(s)) return 'building'
  if (['failed', 'error', 'errored', 'crashed', 'down'].includes(s)) return 'failed'
  return 'unknown'
}

function normalizeSites(raw: unknown): LiveSiteItem[] {
  const rows = extractRows(raw, ['sites', 'projects', 'apps', 'items', 'data'])
  const out: LiveSiteItem[] = []
  for (const row of rows) {
    const o = obj(row)
    const slug = str(o.slug) || undefined
    const id = str(o.id) || slug || str(o.domain) || str(o.name)
    const name = str(o.name) || slug || str(o.domain) || id
    if (!id || !name) continue
    const latest = obj(o.latestDeploy ?? o.latest_deploy ?? o.deployment)
    const rawUrl = str(o.liveUrl ?? o.live_url ?? o.url ?? latest.url)
    const domain = str(o.domain)
    const url = rawUrl || (domain ? (domain.startsWith('http') ? domain : `https://${domain}`) : undefined)
    const rawStatus = str(o.deployStatus ?? o.deploy_status ?? latest.status ?? o.status)
    const deployStatus = rawStatus ? mapDeployStatus(rawStatus) : url ? 'live' : 'unknown'
    out.push({
      id,
      name,
      slug,
      url,
      org: str(o.org ?? o.orgId ?? o.org_id ?? o.workspace) || undefined,
      deployStatus,
      updatedAt: toMs(o.updatedAt ?? o.updated_at ?? latest.updatedAt ?? latest.createdAt),
      href: url || '/apps',
    })
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt)
}

function normalizeSentinelProjects(raw: unknown): SentinelAlertProject[] {
  const rows = extractRows(raw, ['projects', 'items', 'data'])
  const out: SentinelAlertProject[] = []
  for (const row of rows) {
    const o = obj(row)
    const id = str(o.id) || str(o.slug) || str(o.name)
    const name = str(o.name) || str(o.slug) || id
    if (!id || !name) continue
    const stats = obj(o.stats ?? o.summary)
    const count =
      num(
        o.openAlerts ??
          o.open_alerts ??
          o.unresolvedCount ??
          o.unresolved_count ??
          o.openIssues ??
          o.open_issues ??
          o.errorCount ??
          o.error_count ??
          o.alertCount ??
          o.alert_count ??
          stats.unresolved ??
          stats.open ??
          stats.errors,
      ) ?? (Array.isArray(o.issues) ? o.issues.length : Array.isArray(o.alerts) ? o.alerts.length : 0)

    const orgObj = obj(o.organization)
    const rawSev = str(o.severity ?? o.level).toLowerCase()
    const severity: 'critical' | 'warning' | 'info' =
      rawSev === 'critical' || rawSev === 'fatal' || rawSev === 'error'
        ? 'critical'
        : rawSev === 'warning' || rawSev === 'warn'
          ? 'warning'
          : count > 0
            ? 'warning'
            : 'info'

    out.push({
      id,
      name,
      org: str(o.org ?? o.orgId ?? o.org_id ?? orgObj.slug ?? orgObj.name) || undefined,
      openAlerts: Math.max(0, Math.floor(count)),
      severity,
      lastSeenAt: toMs(o.lastSeenAt ?? o.last_seen_at ?? o.lastEvent ?? o.updatedAt),
      href: str(o.url ?? o.href) || 'https://sentry.hanzo.ai',
    })
  }
  return out.sort((a, b) => b.openAlerts - a.openAlerts || b.lastSeenAt - a.lastSeenAt)
}

function buildInfraData(
  nodes: FleetNode[],
  services: CoreServiceHealth[],
  builds: FactoryBuildItem[],
  buildsAvailable: boolean,
): InfraFleetData {
  const healthyNodes = nodes.filter((n) => n.health === 'healthy').length
  const healthyServices = services.filter((s) => s.health === 'healthy').length
  const degradedNodes = nodes.filter((n) => n.health !== 'healthy')
  const degradedServices = services.filter((s) => s.health !== 'healthy')
  const queuedBuilds = builds.filter((b) => b.status === 'queued')
  const failedBuilds = builds.filter((b) => b.status === 'failed')
  const runningBuilds = builds.filter((b) => b.status === 'running')
  const totalNodes = nodes.length
  const totalServices = services.length
  const healthyTotal = healthyNodes + healthyServices
  const totalUnits = totalNodes + totalServices
  const allHealthy =
    degradedNodes.length === 0 &&
    degradedServices.length === 0 &&
    queuedBuilds.length === 0 &&
    failedBuilds.length === 0

  return {
    nodes,
    services,
    builds,
    healthyNodes,
    totalNodes,
    healthyServices,
    totalServices,
    healthyTotal,
    totalUnits,
    degradedNodes,
    degradedServices,
    queuedBuilds,
    failedBuilds,
    runningBuilds,
    allHealthy,
    buildsAvailable,
  }
}

export async function fetchAgenticTeamSlice(
  fetcher: FleetJsonFetcher,
  signal?: AbortSignal,
): Promise<SliceState<AgenticTeamData>> {
  const [agentsRes, agentRunsRes, autoRunsRes] = await Promise.all([
    readJson(fetcher, FLEET_ENDPOINTS.agents, signal),
    readJson(fetcher, FLEET_ENDPOINTS.agentRuns, signal),
    readJson(fetcher, FLEET_ENDPOINTS.autoRuns, signal),
  ])

  if (isErr(agentsRes) && isErr(agentRunsRes) && isErr(autoRunsRes)) {
    const failed: SubErr[] = [agentsRes, agentRunsRes, autoRunsRes]
    const errors = failed.filter((r) => r.kind === 'error')
    if (errors.length > 0) return { status: 'error', data: null, error: errors[0]!.message }
    if (failed.some((r) => r.kind === 'unauthenticated')) {
      return { status: 'unauthenticated', data: null, error: null }
    }
    return { status: 'unavailable', data: null, error: null }
  }

  const agents = agentsRes.ok ? normalizeAgents(agentsRes.value) : []
  const agentRuns = agentRunsRes.ok ? normalizeAgentRuns(agentRunsRes.value, 'agent_run') : []
  const autoRuns = autoRunsRes.ok ? normalizeAgentRuns(autoRunsRes.value, 'auto_run') : []
  const runs = sortRuns([...agentRuns, ...autoRuns])
  const activeRuns = runs.filter((r) => r.status !== 'idle')

  const partialErrors: string[] = []
  if (isErr(agentsRes) && agentsRes.kind === 'error') partialErrors.push(`Agents: ${agentsRes.message}`)
  if (isErr(agentRunsRes) && agentRunsRes.kind === 'error') partialErrors.push(`Agent runs: ${agentRunsRes.message}`)
  if (isErr(autoRunsRes) && autoRunsRes.kind === 'error') partialErrors.push(`Auto runs: ${autoRunsRes.message}`)

  return {
    status: 'ready',
    data: {
      activeAgentsCount: agentsRes.ok ? agents.filter((a) => a.active).length : null,
      totalAgentsCount: agentsRes.ok ? agents.length : null,
      agents,
      runs,
      activeRuns,
    },
    error: null,
    partialError: partialErrors.length > 0 ? partialErrors.join(' · ') : null,
  }
}

export async function fetchInfraFleetSlice(
  fetcher: FleetJsonFetcher,
  signal?: AbortSignal,
): Promise<SliceState<InfraFleetData>> {
  const [healthRes, buildRes] = await Promise.all([
    readJson(fetcher, FLEET_ENDPOINTS.platformHealth, signal),
    readJson(fetcher, FLEET_ENDPOINTS.builds, signal),
  ])

  const builds = buildRes.ok ? normalizeBuilds(buildRes.value) : []

  if (isErr(healthRes)) {
    if (healthRes.kind === 'error') {
      return { status: 'error', data: null, error: healthRes.message }
    }
    if (isErr(buildRes)) {
      if (buildRes.kind === 'error') return { status: 'error', data: null, error: buildRes.message }
      if (healthRes.kind === 'unauthenticated' || buildRes.kind === 'unauthenticated') {
        return { status: 'unauthenticated', data: null, error: null }
      }
      return { status: 'unavailable', data: null, error: null }
    }
    return {
      status: 'ready',
      data: buildInfraData([], [], builds, true),
      error: null,
      partialError: null,
    }
  }

  const { nodes, services } = normalizePlatformHealth(healthRes.value)
  const partialError = isErr(buildRes) && buildRes.kind === 'error' ? `Builds: ${buildRes.message}` : null

  return {
    status: 'ready',
    data: buildInfraData(nodes, services, builds, buildRes.ok),
    error: null,
    partialError,
  }
}

export async function fetchSurfacesAlertsSlice(
  fetcher: FleetJsonFetcher,
  signal?: AbortSignal,
): Promise<SliceState<SurfacesAlertsData>> {
  const [sitesRes, sentinelRes] = await Promise.all([
    readJson(fetcher, FLEET_ENDPOINTS.sites, signal),
    readJson(fetcher, FLEET_ENDPOINTS.sentinelProjects, signal),
  ])

  if (isErr(sitesRes) && isErr(sentinelRes)) {
    if (sitesRes.kind === 'error') return { status: 'error', data: null, error: sitesRes.message }
    if (sentinelRes.kind === 'error') return { status: 'error', data: null, error: sentinelRes.message }
    if (sitesRes.kind === 'unauthenticated' || sentinelRes.kind === 'unauthenticated') {
      return { status: 'unauthenticated', data: null, error: null }
    }
    return { status: 'unavailable', data: null, error: null }
  }

  const sites = sitesRes.ok ? normalizeSites(sitesRes.value) : []
  const sentinelProjects = sentinelRes.ok ? normalizeSentinelProjects(sentinelRes.value) : []
  const openAlertsCount = sentinelRes.ok
    ? sentinelProjects.reduce((sum, p) => sum + p.openAlerts, 0)
    : null

  const partialErrors: string[] = []
  if (isErr(sitesRes) && sitesRes.kind === 'error') partialErrors.push(`Sites: ${sitesRes.message}`)
  if (isErr(sentinelRes) && sentinelRes.kind === 'error') partialErrors.push(`Sentinel: ${sentinelRes.message}`)

  return {
    status: 'ready',
    data: {
      sitesCount: sitesRes.ok ? sites.length : null,
      sites,
      openAlertsCount,
      sentinelProjects,
    },
    error: null,
    partialError: partialErrors.length > 0 ? partialErrors.join(' · ') : null,
  }
}

/** Fetch all three Fleet & Infrastructure slices in parallel with independent resilience. */
export async function fetchFleetOverview(
  fetcher: FleetJsonFetcher,
  signal?: AbortSignal,
  now = Date.now(),
): Promise<FleetOverviewSnapshot> {
  const [agenticTeam, infrastructure, surfaces] = await Promise.all([
    fetchAgenticTeamSlice(fetcher, signal),
    fetchInfraFleetSlice(fetcher, signal),
    fetchSurfacesAlertsSlice(fetcher, signal),
  ])
  return { agenticTeam, infrastructure, surfaces, updatedAt: now }
}

function matchesOrg(itemOrg: string | undefined, activeOrg: string | null | undefined): boolean {
  if (!activeOrg) return true
  if (!itemOrg) return true
  return itemOrg.trim().toLowerCase() === activeOrg.trim().toLowerCase()
}

export function filterFleetOverviewByScope(
  snapshot: FleetOverviewSnapshot,
  scope: FleetScope,
  activeOrg: string | null | undefined,
): FleetOverviewSnapshot {
  if (scope === 'all' || !activeOrg) return snapshot

  const agenticTeam: SliceState<AgenticTeamData> =
    snapshot.agenticTeam.status === 'ready' && snapshot.agenticTeam.data
      ? (() => {
          const agents = snapshot.agenticTeam.data.agents.filter((a) => matchesOrg(a.org, activeOrg))
          const runs = snapshot.agenticTeam.data.runs.filter((r) => matchesOrg(r.org, activeOrg))
          return {
            ...snapshot.agenticTeam,
            data: {
              activeAgentsCount:
                snapshot.agenticTeam.data.activeAgentsCount === null
                  ? null
                  : agents.filter((a) => a.active).length,
              totalAgentsCount: snapshot.agenticTeam.data.totalAgentsCount === null ? null : agents.length,
              agents,
              runs,
              activeRuns: runs.filter((r) => r.status !== 'idle'),
            },
          }
        })()
      : snapshot.agenticTeam

  const infrastructure: SliceState<InfraFleetData> =
    snapshot.infrastructure.status === 'ready' && snapshot.infrastructure.data
      ? (() => {
          const d = snapshot.infrastructure.data
          const builds = d.builds.filter((b) => matchesOrg(b.org, activeOrg))
          return {
            ...snapshot.infrastructure,
            data: buildInfraData(d.nodes, d.services, builds, d.buildsAvailable),
          }
        })()
      : snapshot.infrastructure

  const surfaces: SliceState<SurfacesAlertsData> =
    snapshot.surfaces.status === 'ready' && snapshot.surfaces.data
      ? (() => {
          const d = snapshot.surfaces.data
          const sites = d.sites.filter((s) => matchesOrg(s.org, activeOrg))
          const sentinelProjects = d.sentinelProjects.filter((p) => matchesOrg(p.org, activeOrg))
          return {
            ...snapshot.surfaces,
            data: {
              sitesCount: d.sitesCount === null ? null : sites.length,
              sites,
              openAlertsCount:
                d.openAlertsCount === null ? null : sentinelProjects.reduce((sum, p) => sum + p.openAlerts, 0),
              sentinelProjects,
            },
          }
        })()
      : snapshot.surfaces

  return {
    agenticTeam,
    infrastructure,
    surfaces,
    updatedAt: snapshot.updatedAt,
  }
}

export function formatElapsed(startedAt: number, now = Date.now()): string {
  if (!startedAt || startedAt > now) return 'just now'
  const sec = Math.max(0, Math.floor((now - startedAt) / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  const remSec = sec % 60
  if (min < 60) return `${min}m ${String(remSec).padStart(2, '0')}s`
  const hr = Math.floor(min / 60)
  const remMin = min % 60
  if (hr < 24) return `${hr}h ${String(remMin).padStart(2, '0')}m`
  const days = Math.floor(hr / 24)
  return `${days}d ${hr % 24}h`
}

export function emptyFleetSnapshot(status: SliceStatus): FleetOverviewSnapshot {
  const empty = <T,>(): SliceState<T> => ({ status, data: null, error: null })
  return {
    agenticTeam: empty<AgenticTeamData>(),
    infrastructure: empty<InfraFleetData>(),
    surfaces: empty<SurfacesAlertsData>(),
    updatedAt: null,
  }
}
