import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Input, ScrollArea, SizableText, Spinner, XStack, YStack } from '@hanzo/ui'
import {
  Blocks,
  Bot,
  Compass,
  Globe,
  Layers,
  LayoutGrid,
  Mail,
  Plug,
  Shield,
  Wrench,
} from '@hanzogui/lucide-icons-2'

import { v1 } from '~/data/api.ts'
import { call, post } from '~/data/http.ts'
import { useSpace } from '~/data/space.tsx'
import { Find, Group, Nav as Column, Roll, Row } from '~/shell'
import { gap, mark, paint, round, rung } from '~/theme/theme.ts'
import {
  ALL_CATEGORIES,
  appsForCategory,
  appsForCollection,
  COLLECTIONS,
  findCollectionOrCategory,
  findTeamApp,
  POPULAR_CATEGORIES,
  SECTIONS,
  TEAM_APPS,
  toSlug,
  type TeamAppEntry,
} from './directory.ts'

const MARKET = 'https://hanzo.market'
const HANZO_CONTACT = 'https://hanzo.ai/contact'

type LiveProvider = {
  id: string
  name: string
  category?: string
  kind?: string
  available?: boolean
  connected?: boolean
  runnable?: boolean
}

type LiveMcpServer = {
  id: string
  name: string
  url: string
  listing?: string
}

type LiveCatalogMcp = {
  id: string
  name: string
  title?: string
  vendor: string
  description: string
  official?: boolean
}

function useLiveIntegrations() {
  const { org } = useSpace()
  const [providers, setProviders] = useState<Map<string, LiveProvider>>(new Map())
  const [mcpServers, setMcpServers] = useState<LiveMcpServer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.allSettled([
      call<{ providers?: LiveProvider[] }>(v1('provider')),
      call<{ servers?: LiveMcpServer[] }>(v1('tool/mcp/servers')),
    ]).then(([pRes, mRes]) => {
      if (!alive) return
      if (pRes.status === 'fulfilled' && Array.isArray(pRes.value?.providers)) {
        const next = new Map<string, LiveProvider>()
        for (const p of pRes.value.providers) next.set(p.id.toLowerCase(), p)
        setProviders(next)
      }
      if (mRes.status === 'fulfilled' && Array.isArray(mRes.value?.servers)) {
        setMcpServers(mRes.value.servers)
      }
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [org])

  return { providers, mcpServers, loading }
}

export function AppsNav() {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const filteredCollections = COLLECTIONS.filter((c) => !needle || c.title.toLowerCase().includes(needle))
  const filteredCategories = POPULAR_CATEGORIES.filter((c) => !needle || c.title.toLowerCase().includes(needle))

  return (
    <Column title="Marketplace">
      <Find value={q} onChange={setQ} />
      <YStack height={8} />
      <Roll>
        <Group>Discover</Group>
        <Row to="/apps" icon={<LayoutGrid size={15} color={mark('apps')} />} current={(p) => p === '/apps'}>
          All Apps
        </Row>
        <Row to="/apps/collections/featured-apps" icon={<Compass size={15} color={mark('featured')} />}>
          Featured apps
        </Row>
        <Row to="/apps/collections/code-apps" icon={<Wrench size={15} color={mark('code')} />}>
          Code Apps
        </Row>
        <Row to="/apps/collections/mcp-registry" icon={<Plug size={15} color={mark('mcp')} />}>
          MCP Registry
        </Row>
        <Row to="/apps/collections/agent-exchange" icon={<Bot size={15} color={mark('agents')} />}>
          AgentExchange
        </Row>

        <Group>Collections</Group>
        {filteredCollections.map((c) => (
          <Row
            key={c.slug}
            to={`/apps/collections/${c.slug}`}
            icon={<Layers size={14} color={mark(c.slug)} />}
          >
            {c.title}
          </Row>
        ))}

        <Group>Popular Categories</Group>
        {filteredCategories.map((c) => (
          <Row
            key={c.slug}
            to={`/apps/categories/${c.slug}`}
            icon={<Blocks size={14} color={mark(c.slug)} />}
          >
            {c.title}
          </Row>
        ))}

        <Group>Workspace</Group>
        <Row to="/apps/manage" icon={<Shield size={14} color={mark('manage')} />}>
          Manage
        </Row>
        <Row to="/apps/build" icon={<Wrench size={14} color={mark('build')} />}>
          Build
        </Row>
        <Row to="/apps/partners" icon={<Globe size={14} color={mark('partners')} />}>
          Become a Partner
        </Row>
        <Row to="/apps/contact" icon={<Mail size={14} color={mark('contact')} />}>
          Contact Us
        </Row>
      </Roll>
    </Column>
  )
}

const Pill = ({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) => (
  <XStack
    onPress={onPress}
    cursor="pointer"
    px={10}
    py={5}
    rounded={round.pill}
    borderWidth={1}
    borderColor={active ? '$ink' : '$edge'}
    bg={active ? '$hover' : 'transparent'}
    hoverStyle={{ bg: '$hover' }}
  >
    <SizableText fontSize={rung.small} fontWeight={active ? '600' : '400'} color={active ? '$ink' : '$soft'}>
      {label}
    </SizableText>
  </XStack>
)

const ExternalButton = ({ label, href }: { label: string; href: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    style={{ textDecoration: 'none', color: 'inherit' }}
  >
    <XStack
      px={10}
      py={5}
      rounded={round.pill}
      borderWidth={1}
      borderColor="$edge"
      hoverStyle={{ bg: '$hover' }}
    >
      <SizableText fontSize={rung.small} color="$soft">
        {label} ↗
      </SizableText>
    </XStack>
  </a>
)

const AppCard = ({
  app,
  connected,
  onOpen,
}: {
  app: TeamAppEntry
  connected: boolean
  onOpen: () => void
}) => (
  <YStack
    onPress={onOpen}
    cursor="pointer"
    p={14}
    rounded={round.panel}
    borderWidth={1}
    borderColor="$edge"
    hoverStyle={{ bg: '$hover' }}
    gap={8}
    style={{ backgroundColor: paint.panel }}
  >
    <XStack items="center" justify="space-between" gap={8}>
      <SizableText fontSize={rung.chip} color="$faint">
        {app.category}
      </SizableText>
      <SizableText fontSize={rung.chip} color={connected ? '$ink' : '$faint'} fontWeight={connected ? '600' : '400'}>
        {connected ? 'Connected' : app.plan}
      </SizableText>
    </XStack>
    <SizableText fontSize={rung.row} fontWeight="600" color="$ink" numberOfLines={1}>
      {app.name}
    </SizableText>
    <SizableText fontSize={rung.small} color="$soft" numberOfLines={2}>
      {app.summary}
    </SizableText>
    <SizableText fontSize={rung.chip} color="$faint" numberOfLines={1}>
      {app.vendor}
    </SizableText>
  </YStack>
)

export function AppsScreen() {
  const { slug } = useParams()
  const { pathname } = useLocation()
  const go = useNavigate()
  const [search, setSearch] = useState('')
  const [registryHits, setRegistryHits] = useState<LiveCatalogMcp[]>([])
  const { providers, mcpServers } = useLiveIntegrations()

  const isCategory = pathname.startsWith('/apps/categories/')
  const activeMeta = slug ? findCollectionOrCategory(slug) : undefined

  useEffect(() => {
    const q = search.trim()
    if (q.length < 2) {
      setRegistryHits([])
      return
    }
    let alive = true
    void call<{ catalog?: LiveCatalogMcp[] }>(v1(`tool/catalog?q=${encodeURIComponent(q)}&limit=12`))
      .then((res) => {
        if (alive && Array.isArray(res?.catalog)) setRegistryHits(res.catalog)
      })
      .catch(() => {
        if (alive) setRegistryHits([])
      })
    return () => {
      alive = false
    }
  }, [search])

  const filteredApps = useMemo(() => {
    let base: readonly TeamAppEntry[] = TEAM_APPS
    if (slug) {
      base = isCategory ? appsForCategory(slug) : appsForCollection(slug)
    }
    const q = search.trim().toLowerCase()
    if (!q) return base
    return base.filter((a) =>
      `${a.name} ${a.vendor} ${a.category} ${a.summary} ${a.plan} ${a.collections.join(' ')} ${a.sections.join(' ')}`
        .toLowerCase()
        .includes(q),
    )
  }, [slug, isCategory, search])

  const connectedSet = useMemo(() => {
    const s = new Set<string>()
    for (const m of mcpServers) {
      if (m.listing) s.add(m.listing.toLowerCase())
      s.add(m.name.toLowerCase())
    }
    for (const app of TEAM_APPS) {
      if (app.providerId && providers.get(app.providerId.toLowerCase())?.connected) s.add(app.id)
      if (app.mcpListing && s.has(app.mcpListing.toLowerCase())) s.add(app.id)
    }
    return s
  }, [providers, mcpServers])

  const visibleSections = slug || search.trim() ? null : SECTIONS

  return (
    <ScrollArea flex={1} minH={0}>
      <YStack p={24} gap={gap.wide} maxW={1160} width="100%" mx="auto">
        <YStack gap={10}>
          <SizableText fontSize={rung.chip} color="$faint" textTransform="uppercase">
            Hanzo Marketplace in Team
          </SizableText>
          <SizableText fontSize={26} fontWeight="700" color="$ink">
            {activeMeta ? activeMeta.title : 'Welcome to Marketplace'}
          </SizableText>
          <SizableText fontSize={rung.body} color="$soft">
            {activeMeta
              ? activeMeta.summary
              : 'Every tool, every answer all in one conversation with Hanzo. Connect apps, AI agents, and MCP servers for your workspace.'}
          </SizableText>

          <XStack gap={8} flexWrap="wrap" pt={4}>
            <Pill label="Explore Agents" active={pathname === '/bots'} onPress={() => go('/bots')} />
            <Pill label="AgentExchange" active={slug === 'agent-exchange'} onPress={() => go('/apps/collections/agent-exchange')} />
            <Pill label="Manage" onPress={() => go('/apps/manage')} />
            <Pill label="Build" onPress={() => go('/apps/build')} />
            <Pill label="Become a Partner" onPress={() => go('/apps/partners')} />
            <Pill label="Contact Us" onPress={() => go('/apps/contact')} />
            <ExternalButton label="Open hanzo.market" href={MARKET} />
          </XStack>
        </YStack>

        <XStack gap={10} items="center" flexWrap="wrap">
          <Input
            flex={1}
            minW={240}
            value={search}
            onChangeText={setSearch}
            placeholder="Search apps, MCP servers, categories, or collections..."
            borderWidth={1}
            borderColor="$edge"
            rounded={round.field}
            px={12}
            py={8}
            color="$ink"
          />
          {slug ? <Pill label="All Apps" onPress={() => go('/apps')} /> : null}
        </XStack>

        <YStack gap={8}>
          <SizableText fontSize={rung.small} fontWeight="600" color="$soft">
            Collections &amp; Categories
          </SizableText>
          <XStack gap={8} flexWrap="wrap">
            {COLLECTIONS.map((c) => (
              <Pill
                key={c.slug}
                label={c.title}
                active={slug === c.slug}
                onPress={() => go(`/apps/collections/${c.slug}`)}
              />
            ))}
            {ALL_CATEGORIES.map((c) => (
              <Pill
                key={c.slug}
                label={c.title}
                active={slug === c.slug}
                onPress={() => go(`/apps/categories/${c.slug}`)}
              />
            ))}
          </XStack>
        </YStack>

        {visibleSections ? (
          <YStack gap={24}>
            {visibleSections.map((sec) => {
              const items = appsForCollection(sec.slug)
              return (
                <YStack key={sec.slug} gap={10}>
                  <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
                    <YStack gap={2}>
                      <SizableText fontSize={rung.row} fontWeight="600" color="$ink">
                        {sec.title}
                      </SizableText>
                      <SizableText fontSize={rung.small} color="$soft">
                        {sec.summary}
                      </SizableText>
                    </YStack>
                    <Pill label={`See all (${items.length})`} onPress={() => go(`/apps/collections/${sec.slug}`)} />
                  </XStack>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                      gap: 12,
                    }}
                  >
                    {items.map((app) => (
                      <AppCard
                        key={`${sec.slug}:${app.id}`}
                        app={app}
                        connected={connectedSet.has(app.id)}
                        onOpen={() => go(`/apps/${encodeURIComponent(app.id)}`)}
                      />
                    ))}
                  </div>
                </YStack>
              )
            })}
          </YStack>
        ) : (
          <YStack gap={16}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: 12,
              }}
            >
              {filteredApps.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  connected={connectedSet.has(app.id)}
                  onOpen={() => go(`/apps/${encodeURIComponent(app.id)}`)}
                />
              ))}
            </div>
            {!filteredApps.length ? (
              <SizableText fontSize={rung.body} color="$soft">
                No curated apps match “{search}”.
              </SizableText>
            ) : null}

            {registryHits.length ? (
              <YStack gap={8} pt={12}>
                <SizableText fontSize={rung.row} fontWeight="600" color="$ink">
                  MCP Registry Results (/v1/tool/catalog)
                </SizableText>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                    gap: 12,
                  }}
                >
                  {registryHits.map((m) => (
                    <YStack
                      key={m.id}
                      p={14}
                      rounded={round.panel}
                      borderWidth={1}
                      borderColor="$edge"
                      gap={6}
                    >
                      <SizableText fontSize={rung.row} fontWeight="600" color="$ink" numberOfLines={1}>
                        {m.title || m.name}
                      </SizableText>
                      <SizableText fontSize={rung.small} color="$soft" numberOfLines={2}>
                        {m.description}
                      </SizableText>
                      <a
                        href={`${MARKET}/mcp/${encodeURIComponent(m.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'inherit', fontSize: 12 }}
                      >
                        Open on hanzo.market ↗
                      </a>
                    </YStack>
                  ))}
                </div>
              </YStack>
            ) : null}
          </YStack>
        )}
      </YStack>
    </ScrollArea>
  )
}

export function AppDetailScreen() {
  const { appId = '' } = useParams()
  const go = useNavigate()
  const { providers, mcpServers } = useLiveIntegrations()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const app = findTeamApp(appId)

  if (!app) {
    return (
      <YStack p={24} gap={12}>
        <SizableText fontSize={rung.row} fontWeight="600" color="$ink">
          App not found
        </SizableText>
        <Pill label="Back to Marketplace" onPress={() => go('/apps')} />
      </YStack>
    )
  }

  const liveProvider = app.providerId ? providers.get(app.providerId.toLowerCase()) : undefined
  const mcpConnected = app.mcpListing
    ? mcpServers.some((s) => s.listing?.toLowerCase() === app.mcpListing?.toLowerCase())
    : false
  const isConnected = Boolean(liveProvider?.connected || mcpConnected)

  const connect = async () => {
    setBusy(true)
    setStatus(null)
    try {
      if (liveProvider && liveProvider.available) {
        const res = await post<{ authorizeUrl?: string }>(v1(`provider/${encodeURIComponent(liveProvider.id)}/connect`), {})
        if (res?.authorizeUrl) {
          window.open(res.authorizeUrl, '_blank', 'noopener,noreferrer')
          setStatus('Opened provider authorization window.')
        } else {
          setStatus(`Connected ${app.name}.`)
        }
      } else if (app.mcpListing) {
        await post(v1('tool/mcp/servers'), { listing: app.mcpListing })
        setStatus(`Connected ${app.name} MCP server to this organization.`)
      } else {
        window.open(`${MARKET}/mcp/${encodeURIComponent(app.marketId)}`, '_blank', 'noopener,noreferrer')
        setStatus(`Opened ${app.name} on hanzo.market.`)
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to connect right now.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ScrollArea flex={1} minH={0}>
      <YStack p={24} gap={16} maxW={820}>
        <XStack items="center" gap={8}>
          <Pill label="← All Apps" onPress={() => go('/apps')} />
          <Pill label={app.category} onPress={() => go(`/apps/categories/${toSlug(app.category)}`)} />
        </XStack>
        <SizableText fontSize={28} fontWeight="700" color="$ink">
          {app.name}
        </SizableText>
        <SizableText fontSize={rung.small} color="$faint">
          by {app.vendor} · {app.plan} · {isConnected ? 'Connected' : 'Ready to connect'}
        </SizableText>
        <SizableText fontSize={rung.body} color="$soft">
          {app.summary}
        </SizableText>

        <XStack gap={10} flexWrap="wrap" pt={4}>
          <Pill
            label={busy ? 'Connecting…' : isConnected ? 'Connected ✓' : 'Connect App'}
            active={!isConnected}
            onPress={() => void connect()}
          />
          <ExternalButton label="Open on hanzo.market" href={`${MARKET}/mcp/${encodeURIComponent(app.marketId)}`} />
          <Pill label="Contact Us" onPress={() => go('/apps/contact')} />
        </XStack>

        {status ? (
          <SizableText fontSize={rung.small} color="$ink">
            {status}
          </SizableText>
        ) : null}
      </YStack>
    </ScrollArea>
  )
}

export function ManageScreen() {
  const go = useNavigate()
  const { org } = useSpace()
  const { providers, mcpServers, loading } = useLiveIntegrations()
  const connected = [...providers.values()].filter((p) => p.connected)

  return (
    <ScrollArea flex={1} minH={0}>
      <YStack p={24} gap={18} maxW={960}>
        <XStack items="center" justify="space-between" flexWrap="wrap" gap={8}>
          <YStack gap={4}>
            <SizableText fontSize={24} fontWeight="700" color="$ink">
              Manage Installed Apps {org ? `· ${org}` : ''}
            </SizableText>
            <SizableText fontSize={rung.small} color="$soft">
              Live workspace OAuth connections and organization MCP servers.
            </SizableText>
          </YStack>
          <Pill label="Browse Apps" onPress={() => go('/apps')} />
        </XStack>

        {loading ? <Spinner size={16} /> : null}

        <YStack gap={8}>
          <SizableText fontSize={rung.row} fontWeight="600" color="$ink">
            Connected Workspace Providers ({connected.length})
          </SizableText>
          {connected.length ? (
            connected.map((p) => (
              <XStack key={p.id} p={12} rounded={round.panel} borderWidth={1} borderColor="$edge" justify="space-between">
                <SizableText fontSize={rung.body} color="$ink">
                  {p.name}
                </SizableText>
                <SizableText fontSize={rung.small} color="$soft">
                  {p.category || 'Provider'}
                </SizableText>
              </XStack>
            ))
          ) : (
            <SizableText fontSize={rung.small} color="$soft">
              No providers connected in this organization yet.
            </SizableText>
          )}
        </YStack>

        <YStack gap={8}>
          <SizableText fontSize={rung.row} fontWeight="600" color="$ink">
            Installed MCP Servers ({mcpServers.length})
          </SizableText>
          {mcpServers.length ? (
            mcpServers.map((s) => (
              <XStack key={s.id} p={12} rounded={round.panel} borderWidth={1} borderColor="$edge" justify="space-between">
                <SizableText fontSize={rung.body} color="$ink">
                  {s.name}
                </SizableText>
                <SizableText fontSize={rung.small} color="$faint">
                  {s.url}
                </SizableText>
              </XStack>
            ))
          ) : (
            <SizableText fontSize={rung.small} color="$soft">
              No custom or registry MCP servers connected yet.
            </SizableText>
          )}
        </YStack>
      </YStack>
    </ScrollArea>
  )
}

export function BuildScreen() {
  const go = useNavigate()
  return (
    <ScrollArea flex={1} minH={0}>
      <YStack p={24} gap={14} maxW={820}>
        <Pill label="← Back to Apps" onPress={() => go('/apps')} />
        <SizableText fontSize={26} fontWeight="700" color="$ink">
          Build Workspace Apps, Bots &amp; MCP Servers
        </SizableText>
        <SizableText fontSize={rung.body} color="$soft">
          Build once against Model Context Protocol (`npx -y @hanzo/mcp`) and deploy to Hanzo Team, Slack (`/hanzo` + `mcp:connect`), and Hanzo Market with built-in x402 monetization.
        </SizableText>
        <XStack gap={8} flexWrap="wrap">
          <ExternalButton label="Open Build Portal on hanzo.market" href={`${MARKET}/build`} />
          <ExternalButton label="Seller Onboarding (/sell)" href={`${MARKET}/sell`} />
          <Pill label="Become a Partner" onPress={() => go('/apps/partners')} />
        </XStack>
      </YStack>
    </ScrollArea>
  )
}

export function PartnerScreen() {
  const go = useNavigate()
  const [org, setOrg] = useState('')
  const [email, setEmail] = useState('')
  const [appName, setAppName] = useState('')
  const [details, setDetails] = useState('')
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    setErr(null)
    const token = 'tp_' + String(Date.now()).slice(-12)
    const payload = {
      token,
      answers: [
        { field: 'organization', text: org.trim() },
        { field: 'email', text: email.trim() },
        { field: 'app_name', text: appName.trim() },
        ...(details.trim() ? [{ field: 'notes', text: details.trim() }] : []),
      ],
      hidden: { program: 'marketplace-partner', source: 'team.hanzo.ai/apps/partners' },
    }
    try {
      await post(v1('form/public/hanzo.partner-apply/responses'), payload)
      setSent(true)
    } catch {
      try {
        await post(v1('form/public/hanzo.contact-sales/responses'), payload)
        setSent(true)
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Could not submit partner form.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <ScrollArea flex={1} minH={0}>
      <YStack p={24} gap={14} maxW={760}>
        <Pill label="← Back to Apps" onPress={() => go('/apps')} />
        <SizableText fontSize={26} fontWeight="700" color="$ink">
          Become a Partner
        </SizableText>
        <SizableText fontSize={rung.body} color="$soft">
          Submit your SaaS app, Slack-compatible workflow integration, or hosted MCP server to be featured across Hanzo Team and Hanzo Market.
        </SizableText>
        <Input value={org} onChangeText={setOrg} placeholder="Company / Organization" borderWidth={1} borderColor="$edge" px={12} py={8} rounded={round.field} color="$ink" />
        <Input value={email} onChangeText={setEmail} placeholder="Work email" borderWidth={1} borderColor="$edge" px={12} py={8} rounded={round.field} color="$ink" />
        <Input value={appName} onChangeText={setAppName} placeholder="App or Integration name" borderWidth={1} borderColor="$edge" px={12} py={8} rounded={round.field} color="$ink" />
        <Input value={details} onChangeText={setDetails} placeholder="MCP endpoint / OAuth scopes / summary" borderWidth={1} borderColor="$edge" px={12} py={8} rounded={round.field} color="$ink" />
        {err ? (
          <SizableText fontSize={rung.small} color="$soft">
            {err} — You can also email partners@hanzo.ai directly.
          </SizableText>
        ) : null}
        {sent ? (
          <SizableText fontSize={rung.body} fontWeight="600" color="$ink">
            Partner application sent. Our integrations team will reach out shortly.
          </SizableText>
        ) : (
          <XStack gap={8} flexWrap="wrap">
            <Pill
              label={busy ? 'Submitting…' : 'Submit Partner Application'}
              active
              onPress={() => {
                if (!busy && org.trim() && email.trim() && appName.trim()) void submit()
              }}
            />
            <ExternalButton label="Open Partner Page on hanzo.market" href={`${MARKET}/partners`} />
          </XStack>
        )}
      </YStack>
    </ScrollArea>
  )
}

export function ContactScreen() {
  const go = useNavigate()
  return (
    <ScrollArea flex={1} minH={0}>
      <YStack p={24} gap={14} maxW={760}>
        <Pill label="← Back to Apps" onPress={() => go('/apps')} />
        <SizableText fontSize={26} fontWeight="700" color="$ink">
          Contact Us
        </SizableText>
        <SizableText fontSize={rung.body} color="$soft">
          Need a custom workspace connector, enterprise SSO/KMS integration, or partner onboarding? Reach our engineering &amp; partnerships team directly.
        </SizableText>
        <XStack gap={8} flexWrap="wrap">
          <ExternalButton label="Contact on hanzo.market" href={`${MARKET}/contact`} />
          <ExternalButton label="hanzo.ai/contact" href={HANZO_CONTACT} />
          <ExternalButton label="Email partners@hanzo.ai" href="mailto:partners@hanzo.ai" />
          <ExternalButton label="Email hello@hanzo.ai" href="mailto:hello@hanzo.ai" />
        </XStack>
      </YStack>
    </ScrollArea>
  )
}
