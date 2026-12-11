/**
 * Consolidated Agentic Team & Infrastructure Overview panel for Hanzo Team Home (`/home`).
 *
 * Mirrors `hanzoai/app`'s Pulse Fleet overview on Zen near-black `@hanzo/gui` + `@hanzo/ui`
 * tokens: live `/v1/agents`, `/v1/agents/runs`, `/v1/auto/runs`, `/v1/platform/health`,
 * `/v1/build`, `/v1/project/sites`, `/v1/o11y/sentinel/projects`, honest loading/error/
 * unavailable/unauthenticated states per slice, calm monochrome when healthy, zero mocks.
 */
import { SizableText, XStack, YStack } from '@hanzo/ui'
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Hammer,
  RefreshCw,
  Server,
  ShieldAlert,
} from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { resolveApiOrigin } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { useSession } from '~/data/session.tsx'
import { press } from '~/shell/press.ts'
import { paint, ring, round, state } from '~/theme/theme.ts'
import {
  emptyFleetSnapshot,
  fetchFleetOverview,
  filterFleetOverviewByScope,
  formatElapsed,
  type AgentRunStatus,
  type AgentSessionRun,
  type DeployStatus,
  type FleetJsonFetcher,
  type FleetOverviewSnapshot,
  type FleetScope,
  type SliceStatus,
} from './fleetOverview.ts'

export interface FleetInfraPanelProps {
  orgName?: string | null
  orgId?: string | null
}

function formatUpdatedAt(ms: number | null): string {
  if (!ms) return ''
  const d = new Date(ms)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })
}

function runStatusLabel(status: AgentRunStatus): string {
  switch (status) {
    case 'waiting_decision':
      return 'Waiting decision'
    case 'failed':
      return 'Failed'
    case 'working':
      return 'Working'
    default:
      return 'Idle'
  }
}

function deployStatusLabel(status: DeployStatus): string {
  switch (status) {
    case 'live':
      return 'Live'
    case 'building':
      return 'Building'
    case 'failed':
      return 'Failed'
    default:
      return 'Unknown'
  }
}

function SliceCard({
  testId,
  status,
  icon,
  title,
  meta,
  children,
}: {
  testId: string
  status: SliceStatus
  icon: ReactNode
  title: string
  meta?: ReactNode
  children: ReactNode
}) {
  return (
    <YStack
      flex={1}
      minW={220}
      p={14}
      gap={10}
      rounded={12}
      borderWidth={1}
      style={{ backgroundColor: paint.card, borderColor: paint.border }}
      data-testid={testId}
      data-slice-status={status}
    >
      <XStack items="center" justify="space-between" gap={8}>
        <XStack items="center" gap={8} flex={1} minW={0}>
          <YStack
            width={24}
            height={24}
            rounded={6}
            items="center"
            justify="center"
            shrink={0}
            style={{ backgroundColor: paint.elevated }}
          >
            {icon}
          </YStack>
          <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
            {title}
          </SizableText>
        </XStack>
        {meta}
      </XStack>
      {children}
    </YStack>
  )
}

function SliceError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <YStack gap={8} data-testid="fleet-slice-error">
      <SizableText fontSize={12} style={{ color: paint.alert }}>
        {message}
      </SizableText>
      <XStack
        {...press(onRetry, 'Retry')}
        self="flex-start"
        height={24}
        px={9}
        gap={5}
        rounded={6}
        borderWidth={1}
        items="center"
        style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
        hoverStyle={{ background: paint.hover }}
        focusVisibleStyle={ring}
      >
        <RefreshCw size={11} color={paint.mute} />
        <SizableText fontSize={11.5} fontWeight="500" style={{ color: paint.ink }}>
          Retry
        </SizableText>
      </XStack>
    </YStack>
  )
}

export function FleetInfraPanel({ orgName, orgId }: FleetInfraPanelProps) {
  const navigate = useNavigate()
  const { standing, guest, tenant } = useSession()
  const activeOrg = orgId || tenant || orgName || null

  const [scope, setScope] = useState<FleetScope>('all')
  const [tick, setTick] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [rawSnapshot, setRawSnapshot] = useState<FleetOverviewSnapshot>(() =>
    emptyFleetSnapshot(standing === 'out' && !guest ? 'unauthenticated' : 'loading'),
  )

  useEffect(() => {
    if (standing === 'unknown') {
      setRawSnapshot(emptyFleetSnapshot('loading'))
      return
    }
    if (standing === 'out' && !guest) {
      setRefreshing(false)
      setRawSnapshot(emptyFleetSnapshot('unauthenticated'))
      return
    }

    const stop = new AbortController()
    const origin = resolveApiOrigin()
    const fetcher: FleetJsonFetcher = (path, signal) => call(`${origin}${path}`, { signal })

    setRefreshing(true)
    setRawSnapshot((prev) => (prev.updatedAt === null ? emptyFleetSnapshot('loading') : prev))

    void fetchFleetOverview(fetcher, stop.signal)
      .then((next) => {
        if (!stop.signal.aborted) {
          setRawSnapshot(next)
          setRefreshing(false)
        }
      })
      .catch(() => {
        if (!stop.signal.aborted) setRefreshing(false)
      })

    return () => stop.abort()
  }, [standing, guest, activeOrg, tick])

  const refresh = useCallback(() => setTick((n) => n + 1), [])

  const snapshot = useMemo(
    () => filterFleetOverviewByScope(rawSnapshot, scope, activeOrg),
    [rawSnapshot, scope, activeOrg],
  )

  const openHref = (href: string) => {
    if (/^https?:\/\//.test(href)) {
      if (typeof window !== 'undefined') window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    navigate(href)
  }

  const { agenticTeam, infrastructure, surfaces, updatedAt } = snapshot
  const allUnauthenticated =
    agenticTeam.status === 'unauthenticated' &&
    infrastructure.status === 'unauthenticated' &&
    surfaces.status === 'unauthenticated'
  const updatedLabel = formatUpdatedAt(updatedAt)

  const renderRunRow = (run: AgentSessionRun) => {
    const isFailed = run.status === 'failed'
    const isWaiting = run.status === 'waiting_decision'
    const statusColor = isFailed ? paint.alert : isWaiting ? paint.sevInk : state.doing
    return (
      <YStack
        key={`${run.source}:${run.id}`}
        {...press(() => openHref(run.href), `${run.agentName}: ${run.summary}`)}
        p={9}
        gap={3}
        rounded={8}
        borderWidth={1}
        style={{
          backgroundColor: paint.surface,
          borderColor: isWaiting ? paint.sevEdge : paint.rule,
        }}
        hoverStyle={{ background: paint.hover }}
        focusVisibleStyle={ring}
        data-testid="fleet-agent-run"
        data-run-status={run.status}
      >
        <XStack items="center" justify="space-between" gap={6}>
          <XStack items="center" gap={6} flex={1} minW={0}>
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
              {run.agentName}
            </SizableText>
            {run.org ? (
              <SizableText fontSize={10.5} style={{ color: paint.dim }} numberOfLines={1}>
                {run.org}
              </SizableText>
            ) : null}
          </XStack>
          <XStack items="center" gap={6} shrink={0}>
            <SizableText fontSize={10.5} fontWeight="600" style={{ color: statusColor }}>
              {runStatusLabel(run.status)}
            </SizableText>
            {run.startedAt ? (
              <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                {formatElapsed(run.startedAt)}
              </SizableText>
            ) : null}
          </XStack>
        </XStack>
        <SizableText fontSize={11.5} style={{ color: paint.mute }} numberOfLines={1}>
          {run.summary}
        </SizableText>
      </YStack>
    )
  }

  return (
    <YStack gap={10} data-testid="home-fleet-infra-overview">
      <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
        <XStack items="center" gap={8}>
          <Server size={14} color={paint.ink} />
          <SizableText fontSize={13.5} fontWeight="700" style={{ color: paint.ink }}>
            Agentic Team & Infrastructure
          </SizableText>
          {updatedLabel ? (
            <SizableText fontSize={11} style={{ color: paint.dim }} data-testid="fleet-updated-at">
              {`Updated ${updatedLabel}`}
            </SizableText>
          ) : null}
        </XStack>

        <XStack items="center" gap={6} flexWrap="wrap">
          <XStack
            items="center"
            gap={2}
            p={2}
            rounded={round.pill}
            borderWidth={1}
            style={{ backgroundColor: paint.card, borderColor: paint.border }}
          >
            <XStack
              {...press(() => setScope('all'), 'All orgs')}
              height={22}
              px={9}
              rounded={round.pill}
              items="center"
              style={{ backgroundColor: scope === 'all' ? paint.rowActive : 'transparent' }}
              hoverStyle={scope === 'all' ? undefined : { background: paint.rowHover }}
              focusVisibleStyle={ring}
              data-testid="fleet-scope-all"
            >
              <SizableText
                fontSize={11}
                fontWeight={scope === 'all' ? '600' : '500'}
                style={{ color: scope === 'all' ? paint.ink : paint.mute }}
              >
                All orgs
              </SizableText>
            </XStack>
            <XStack
              {...press(() => setScope('org'), activeOrg || 'Current org')}
              height={22}
              px={9}
              rounded={round.pill}
              items="center"
              style={{ backgroundColor: scope === 'org' ? paint.rowActive : 'transparent' }}
              hoverStyle={scope === 'org' ? undefined : { background: paint.rowHover }}
              focusVisibleStyle={ring}
              data-testid="fleet-scope-org"
            >
              <SizableText
                fontSize={11}
                fontWeight={scope === 'org' ? '600' : '500'}
                style={{ color: scope === 'org' ? paint.ink : paint.mute }}
              >
                {orgName || activeOrg || 'Current org'}
              </SizableText>
            </XStack>
          </XStack>

          <XStack
            {...press(refresh, 'Refresh fleet overview')}
            height={26}
            px={9}
            gap={5}
            rounded={6}
            borderWidth={1}
            items="center"
            opacity={refreshing ? 0.6 : 1}
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
            data-testid="fleet-refresh"
          >
            <RefreshCw size={11} color={paint.mute} />
            <SizableText fontSize={11.5} style={{ color: paint.ink }}>
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </SizableText>
          </XStack>
        </XStack>
      </XStack>

      {allUnauthenticated ? (
        <YStack
          p={16}
          rounded={12}
          borderWidth={1}
          style={{ backgroundColor: paint.card, borderColor: paint.border }}
          data-testid="fleet-unauthenticated"
        >
          <SizableText fontSize={12} style={{ color: paint.dim }}>
            Sign in to monitor your agentic team, cluster fleet, and live surfaces.
          </SizableText>
        </YStack>
      ) : (
        <XStack gap={10} flexWrap="wrap" data-testid="fleet-slices-grid">
          {/* 1. Agentic Team */}
          <SliceCard
            testId="fleet-slice-agents"
            status={agenticTeam.status}
            icon={<Bot size={13} color={paint.ink} />}
            title="Agentic Team"
            meta={
              agenticTeam.status === 'ready' && agenticTeam.data?.activeAgentsCount !== null && agenticTeam.data ? (
                <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                  {`${agenticTeam.data.activeAgentsCount} active`}
                </SizableText>
              ) : null
            }
          >
            {agenticTeam.status === 'loading' ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Loading agents and active runs…
              </SizableText>
            ) : agenticTeam.status === 'error' ? (
              <SliceError message={agenticTeam.error || 'Unable to load agentic team.'} onRetry={refresh} />
            ) : agenticTeam.status === 'unauthenticated' ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Sign in to view active agents.
              </SizableText>
            ) : agenticTeam.status === 'unavailable' || !agenticTeam.data ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Agent telemetry unavailable.
              </SizableText>
            ) : (
              <YStack gap={8}>
                <XStack items="center" justify="space-between" gap={8}>
                  <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                    {agenticTeam.data.totalAgentsCount !== null
                      ? `${agenticTeam.data.activeAgentsCount ?? 0} of ${agenticTeam.data.totalAgentsCount} provisioned`
                      : 'Agents unavailable'}
                  </SizableText>
                  <SizableText
                    fontSize={11.5}
                    style={{ color: agenticTeam.data.activeRuns.length > 0 ? paint.ink : paint.dim }}
                  >
                    {`${agenticTeam.data.activeRuns.length} running`}
                  </SizableText>
                </XStack>

                {agenticTeam.partialError ? (
                  <SizableText fontSize={11} style={{ color: paint.alert }}>
                    {agenticTeam.partialError}
                  </SizableText>
                ) : null}

                {agenticTeam.data.activeRuns.length === 0 ? (
                  <SizableText fontSize={12} style={{ color: paint.dim }}>
                    All quiet — no active agent sessions right now.
                  </SizableText>
                ) : (
                  <YStack gap={6}>
                    {agenticTeam.data.activeRuns.slice(0, 4).map(renderRunRow)}
                  </YStack>
                )}
              </YStack>
            )}
          </SliceCard>

          {/* 2. Infrastructure & Cluster Fleet */}
          <SliceCard
            testId="fleet-slice-infra"
            status={infrastructure.status}
            icon={<Server size={13} color={paint.ink} />}
            title="Cluster Fleet"
            meta={
              infrastructure.status === 'ready' && infrastructure.data && infrastructure.data.totalUnits > 0 ? (
                <SizableText
                  fontSize={11.5}
                  fontWeight="600"
                  style={{ color: infrastructure.data.allHealthy ? paint.mute : paint.alert }}
                >
                  {`${infrastructure.data.healthyTotal}/${infrastructure.data.totalUnits}`}
                </SizableText>
              ) : null
            }
          >
            {infrastructure.status === 'loading' ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Checking cluster nodes and core services…
              </SizableText>
            ) : infrastructure.status === 'error' ? (
              <SliceError
                message={infrastructure.error || 'Unable to read platform health.'}
                onRetry={refresh}
              />
            ) : infrastructure.status === 'unauthenticated' ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Sign in to view cluster fleet health.
              </SizableText>
            ) : infrastructure.status === 'unavailable' || !infrastructure.data ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Cluster health telemetry unavailable.
              </SizableText>
            ) : (
              <YStack gap={8}>
                {infrastructure.data.totalUnits > 0 ? (
                  <XStack items="center" gap={10} flexWrap="wrap">
                    {infrastructure.data.totalNodes > 0 ? (
                      <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                        {`${infrastructure.data.healthyNodes}/${infrastructure.data.totalNodes} nodes`}
                      </SizableText>
                    ) : null}
                    {infrastructure.data.totalServices > 0 ? (
                      <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                        {`${infrastructure.data.healthyServices}/${infrastructure.data.totalServices} services`}
                      </SizableText>
                    ) : null}
                  </XStack>
                ) : null}

                {infrastructure.partialError ? (
                  <SizableText fontSize={11} style={{ color: paint.alert }}>
                    {infrastructure.partialError}
                  </SizableText>
                ) : null}

                {infrastructure.data.allHealthy ? (
                  <YStack gap={4} data-testid="fleet-infra-healthy">
                    <SizableText fontSize={12} style={{ color: paint.dim }}>
                      {infrastructure.data.totalUnits === 0 && infrastructure.data.builds.length === 0
                        ? 'No cluster nodes or builds reported.'
                        : 'All nodes and core services nominal.'}
                    </SizableText>
                    {infrastructure.data.runningBuilds.length > 0 ? (
                      <SizableText fontSize={11} style={{ color: paint.mute }}>
                        {`${infrastructure.data.runningBuilds.length} Factory build(s) running`}
                      </SizableText>
                    ) : null}
                  </YStack>
                ) : (
                  <YStack gap={6} data-testid="fleet-infra-degraded">
                    {infrastructure.data.degradedNodes.map((node) => (
                      <XStack
                        key={`node:${node.id}`}
                        px={9}
                        py={6}
                        rounded={8}
                        borderWidth={1}
                        items="center"
                        justify="space-between"
                        gap={8}
                        style={{ backgroundColor: paint.surface, borderColor: paint.sevEdge }}
                        data-testid="fleet-degraded-node"
                      >
                        <XStack items="center" gap={6} flex={1} minW={0}>
                          <AlertTriangle size={12} color={paint.alert} />
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                            {node.name}
                          </SizableText>
                          {node.detail ? (
                            <SizableText fontSize={11} style={{ color: paint.mute }} numberOfLines={1}>
                              {node.detail}
                            </SizableText>
                          ) : null}
                        </XStack>
                        <SizableText fontSize={11} fontWeight="600" style={{ color: paint.alert }}>
                          {node.health}
                        </SizableText>
                      </XStack>
                    ))}

                    {infrastructure.data.degradedServices.map((svc) => (
                      <XStack
                        key={`svc:${svc.id}`}
                        px={9}
                        py={6}
                        rounded={8}
                        borderWidth={1}
                        items="center"
                        justify="space-between"
                        gap={8}
                        style={{ backgroundColor: paint.surface, borderColor: paint.sevEdge }}
                        data-testid="fleet-degraded-service"
                      >
                        <XStack items="center" gap={6} flex={1} minW={0}>
                          <AlertTriangle size={12} color={paint.alert} />
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                            {svc.name}
                          </SizableText>
                          {svc.detail ? (
                            <SizableText fontSize={11} style={{ color: paint.mute }} numberOfLines={1}>
                              {svc.detail}
                            </SizableText>
                          ) : null}
                        </XStack>
                        <SizableText fontSize={11} fontWeight="600" style={{ color: paint.alert }}>
                          {svc.health}
                        </SizableText>
                      </XStack>
                    ))}

                    {[...infrastructure.data.failedBuilds, ...infrastructure.data.queuedBuilds]
                      .slice(0, 3)
                      .map((build) => (
                        <XStack
                          key={`build:${build.id}`}
                          {...press(() => openHref(build.href), `Open build ${build.name}`)}
                          px={9}
                          py={6}
                          rounded={8}
                          borderWidth={1}
                          items="center"
                          justify="space-between"
                          gap={8}
                          style={{ backgroundColor: paint.surface, borderColor: paint.rule }}
                          hoverStyle={{ background: paint.hover }}
                          focusVisibleStyle={ring}
                        >
                          <XStack items="center" gap={6} flex={1} minW={0}>
                            <Hammer size={12} color={paint.mute} />
                            <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }} numberOfLines={1}>
                              {build.name}
                            </SizableText>
                          </XStack>
                          <SizableText
                            fontSize={11}
                            fontWeight="600"
                            style={{ color: build.status === 'failed' ? paint.alert : paint.mute }}
                          >
                            {build.status === 'failed' ? 'Build failed' : 'Queued'}
                          </SizableText>
                        </XStack>
                      ))}
                  </YStack>
                )}
              </YStack>
            )}
          </SliceCard>

          {/* 3. Live Surfaces & Alerts */}
          <SliceCard
            testId="fleet-slice-surfaces"
            status={surfaces.status}
            icon={<Globe size={13} color={paint.ink} />}
            title="Surfaces & Alerts"
            meta={
              surfaces.status === 'ready' && surfaces.data ? (
                <XStack
                  {...press(() => setDrawerOpen((v) => !v), drawerOpen ? 'Hide details' : 'Inspect details')}
                  items="center"
                  gap={3}
                  px={6}
                  py={2}
                  rounded={6}
                  hoverStyle={{ background: paint.hover }}
                  focusVisibleStyle={ring}
                  data-testid="fleet-surfaces-toggle"
                >
                  <SizableText fontSize={11} style={{ color: paint.mute }}>
                    {drawerOpen ? 'Hide' : 'Inspect'}
                  </SizableText>
                  {drawerOpen ? <ChevronUp size={12} color={paint.mute} /> : <ChevronDown size={12} color={paint.mute} />}
                </XStack>
              ) : null
            }
          >
            {surfaces.status === 'loading' ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Checking deployed apps and Sentinel alerts…
              </SizableText>
            ) : surfaces.status === 'error' ? (
              <SliceError
                message={surfaces.error || 'Unable to load live surfaces and alerts.'}
                onRetry={refresh}
              />
            ) : surfaces.status === 'unauthenticated' ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Sign in to view deployed surfaces and alerts.
              </SizableText>
            ) : surfaces.status === 'unavailable' || !surfaces.data ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                Sites and Sentinel telemetry unavailable.
              </SizableText>
            ) : (
              <YStack gap={8}>
                <XStack gap={8}>
                  <YStack
                    {...press(() => setDrawerOpen((v) => !v), 'Inspect deployed sites')}
                    flex={1}
                    minW={0}
                    p={9}
                    gap={2}
                    rounded={8}
                    borderWidth={1}
                    style={{ backgroundColor: paint.surface, borderColor: paint.rule }}
                    hoverStyle={{ background: paint.hover }}
                    focusVisibleStyle={ring}
                  >
                    <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                      Deployed sites
                    </SizableText>
                    <SizableText fontSize={18} fontWeight="700" style={{ color: paint.ink }}>
                      {surfaces.data.sitesCount === null ? '—' : String(surfaces.data.sitesCount)}
                    </SizableText>
                    <SizableText fontSize={10.5} style={{ color: paint.mute }} numberOfLines={1}>
                      {surfaces.data.sites[0]
                        ? `${surfaces.data.sites[0].name} · ${deployStatusLabel(surfaces.data.sites[0].deployStatus)}`
                        : surfaces.data.sitesCount === null
                          ? 'Unavailable'
                          : 'None deployed'}
                    </SizableText>
                  </YStack>

                  <YStack
                    {...press(() => setDrawerOpen((v) => !v), 'Inspect Sentinel alerts')}
                    flex={1}
                    minW={0}
                    p={9}
                    gap={2}
                    rounded={8}
                    borderWidth={1}
                    style={{
                      backgroundColor: paint.surface,
                      borderColor:
                        surfaces.data.openAlertsCount && surfaces.data.openAlertsCount > 0
                          ? paint.sevEdge
                          : paint.rule,
                    }}
                    hoverStyle={{ background: paint.hover }}
                    focusVisibleStyle={ring}
                  >
                    <XStack items="center" gap={4}>
                      <ShieldAlert size={11} color={paint.mute} />
                      <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                        Sentinel alerts
                      </SizableText>
                    </XStack>
                    <SizableText
                      fontSize={18}
                      fontWeight="700"
                      style={{
                        color:
                          surfaces.data.openAlertsCount && surfaces.data.openAlertsCount > 0
                            ? paint.alert
                            : paint.ink,
                      }}
                    >
                      {surfaces.data.openAlertsCount === null ? '—' : String(surfaces.data.openAlertsCount)}
                    </SizableText>
                    <SizableText fontSize={10.5} style={{ color: paint.mute }} numberOfLines={1}>
                      {surfaces.data.openAlertsCount === null
                        ? 'Unavailable'
                        : surfaces.data.openAlertsCount === 0
                          ? 'No open errors'
                          : 'Click to inspect'}
                    </SizableText>
                  </YStack>
                </XStack>

                {surfaces.partialError ? (
                  <SizableText fontSize={11} style={{ color: paint.alert }}>
                    {surfaces.partialError}
                  </SizableText>
                ) : null}

                {drawerOpen ? (
                  <YStack
                    gap={8}
                    pt={8}
                    borderTopWidth={1}
                    style={{ borderTopColor: paint.rule }}
                    data-testid="fleet-surfaces-drawer"
                  >
                    {surfaces.data.sites.length > 0 ? (
                      <YStack gap={4}>
                        <SizableText fontSize={10.5} fontWeight="600" style={{ color: paint.dim }}>
                          Live deployments
                        </SizableText>
                        {surfaces.data.sites.slice(0, 5).map((siteItem) => (
                          <XStack
                            key={siteItem.id}
                            {...press(() => openHref(siteItem.href), `Open ${siteItem.name}`)}
                            px={7}
                            py={5}
                            rounded={6}
                            items="center"
                            justify="space-between"
                            gap={8}
                            hoverStyle={{ background: paint.hover }}
                          >
                            <SizableText fontSize={12} style={{ color: paint.ink }} numberOfLines={1} flex={1}>
                              {siteItem.name}
                            </SizableText>
                            <XStack items="center" gap={4} shrink={0}>
                              <SizableText
                                fontSize={11}
                                style={{ color: siteItem.deployStatus === 'failed' ? paint.alert : paint.mute }}
                              >
                                {deployStatusLabel(siteItem.deployStatus)}
                              </SizableText>
                              <ExternalLink size={11} color={paint.dim} />
                            </XStack>
                          </XStack>
                        ))}
                      </YStack>
                    ) : null}

                    {surfaces.data.sentinelProjects.length > 0 ? (
                      <YStack gap={4}>
                        <SizableText fontSize={10.5} fontWeight="600" style={{ color: paint.dim }}>
                          Sentinel projects
                        </SizableText>
                        {surfaces.data.sentinelProjects.slice(0, 5).map((proj) => (
                          <XStack
                            key={proj.id}
                            {...press(() => openHref(proj.href), `Inspect ${proj.name}`)}
                            px={7}
                            py={5}
                            rounded={6}
                            items="center"
                            justify="space-between"
                            gap={8}
                            hoverStyle={{ background: paint.hover }}
                          >
                            <SizableText fontSize={12} style={{ color: paint.ink }} numberOfLines={1} flex={1}>
                              {proj.name}
                            </SizableText>
                            <SizableText
                              fontSize={11}
                              fontWeight={proj.openAlerts > 0 ? '600' : '400'}
                              style={{ color: proj.openAlerts > 0 ? paint.alert : paint.mute }}
                            >
                              {`${proj.openAlerts} open`}
                            </SizableText>
                          </XStack>
                        ))}
                      </YStack>
                    ) : null}

                    {surfaces.data.sites.length === 0 && surfaces.data.sentinelProjects.length === 0 ? (
                      <SizableText fontSize={12} style={{ color: paint.dim }}>
                        No deployed sites or Sentinel projects found.
                      </SizableText>
                    ) : null}
                  </YStack>
                ) : null}
              </YStack>
            )}
          </SliceCard>
        </XStack>
      )}
    </YStack>
  )
}
