/**
 * Hanzo Team Apps & Integrations Marketplace Directory.
 *
 * Mirrors every category, collection, section, and workspace app across
 * Hanzo Market, Model Context Protocol registry, and OAuth/Piece connectors.
 */

export type PricingPlan =
  | 'Free'
  | 'Free and paid plans available'
  | 'Paid with free trial'
  | 'Paid'
  | 'Included with service subscription'

export interface MarketplaceMeta {
  slug: string
  title: string
  summary: string
}

export interface TeamAppEntry {
  id: string
  name: string
  vendor: string
  category: string
  plan: PricingPlan
  summary: string
  collections: string[]
  sections: string[]
  /** Provider id on `/v1/provider` (native OAuth or piece connector) when present. */
  providerId?: string
  /** Listing id on `hanzo.market/mcp/:id` and `/v1/tool/catalog`. */
  marketId: string
  /** Streamable-HTTP MCP server listing id when direct MCP attach is supported. */
  mcpListing?: string
  /** Direct workspace route override (e.g. `/bots`, `https://hanzo.ai/contact`). */
  href?: string
}

export const POPULAR_CATEGORIES: readonly MarketplaceMeta[] = [
  { slug: 'analytics', title: 'Analytics', summary: 'Observability, engagement metrics, commerce analytics, and research.' },
  { slug: 'communication', title: 'Communication', summary: 'Messaging bridges, video calls, live support, and async video.' },
  { slug: 'developer-tools', title: 'Developer Tools', summary: 'Coding agents, GitHub PRs, APM telemetry, and issue workflows.' },
  { slug: 'hr-team-culture', title: 'HR & Team Culture', summary: 'Pulse surveys, virtual team intros, and recognition workflows.' },
  { slug: 'productivity', title: 'Productivity', summary: 'Calendars, file drives, mail bridges, meetings, and docs.' },
  { slug: 'social-fun', title: 'Social & Fun', summary: 'Team rituals, celebrations, polls, and virtual coffee pairings.' },
]

export const EXTRA_CATEGORIES: readonly MarketplaceMeta[] = [
  { slug: 'design', title: 'Design', summary: 'Design systems, Figma frames, Creative Cloud, and brand assets.' },
  { slug: 'marketing', title: 'Marketing', summary: 'Creative assets, campaign templates, and commerce sync.' },
  { slug: 'project-management', title: 'Project Management', summary: 'Sprints, roadmaps, and cross-functional task tracking.' },
  { slug: 'security-compliance', title: 'Security & Compliance', summary: 'Enterprise password vaults, secret governance, and audits.' },
]

export const ALL_CATEGORIES: readonly MarketplaceMeta[] = [...POPULAR_CATEGORIES, ...EXTRA_CATEGORIES]

export const COLLECTIONS: readonly MarketplaceMeta[] = [
  {
    slug: 'workflow-automation',
    title: 'Workflow automation',
    summary: 'Trigger multi-step flows across channels, issues, docs, and e-signatures.',
  },
  {
    slug: 'office-365',
    title: 'Office 365',
    summary: 'Outlook Calendar, OneDrive and SharePoint, Teams Calls, and Outlook Mail.',
  },
  {
    slug: 'google-workspace',
    title: 'Google Workspace',
    summary: 'Google Calendar, Google Drive, and Gmail workspace bridges.',
  },
  {
    slug: 'agent-exchange',
    title: 'AgentExchange',
    summary: 'AI assistants, coding agents, and autonomous enterprise tools.',
  },
]

export const SECTIONS: readonly MarketplaceMeta[] = [
  { slug: 'featured-apps', title: 'Featured apps', summary: 'Curated list of apps from our editorial team.' },
  { slug: 'code-apps', title: 'Code Apps', summary: 'Repositories, instant sandboxes, issue tracking, and APM alerts.' },
  { slug: 'mcp-registry', title: 'MCP Registry', summary: 'Model Context Protocol servers and workspace automation connectors.' },
  { slug: 'ai-apps-assistants', title: 'AI Apps & Assistants', summary: 'Digital workers, autonomous engineers, and AI channel copilots.' },
  { slug: 'enterprise-ready-apps', title: 'Enterprise-Ready Apps', summary: 'Secrets vaults, enterprise agile workflows, and digital signatures.' },
  { slug: 'working-from-home', title: 'Working from home', summary: 'Culture bots, engagement insights, async video, polls, and project tasks.' },
  { slug: 'daily-tools', title: 'Daily Tools', summary: 'Calendars, cloud drives, and video meetings inside every conversation.' },
  { slug: 'essential-apps', title: 'Essential Apps', summary: 'Core AWS/code assistants, Gmail & Outlook bridges, and Zapier automation.' },
  { slug: 'brilliant-bots', title: 'Brilliant Bots', summary: 'Visitor chat, AI meeting assistants, and superhuman docs workflows.' },
]

export const TEAM_APPS: readonly TeamAppEntry[] = [
  {
    id: 'claude',
    name: 'Claude',
    vendor: 'Anthropic',
    category: 'Developer Tools',
    plan: 'Included with service subscription',
    summary: "Anthropic's AI agent for any task — think, write, and code with Claude in channels and threads.",
    collections: ['agent-exchange'],
    sections: ['featured-apps', 'ai-apps-assistants'],
    providerId: 'anthropic',
    marketId: 'claude-anthropic',
    mcpListing: 'claude-anthropic',
  },
  {
    id: 'adobe',
    name: 'Adobe',
    vendor: 'Adobe',
    category: 'Design',
    plan: 'Free',
    summary: 'Create and collaborate with your team using Adobe Creative Cloud, Express, and Acrobat tools in Slack & Team.',
    collections: ['workflow-automation'],
    sections: ['featured-apps'],
    marketId: 'adobe-connector',
  },
  {
    id: 'muse',
    name: 'Muse',
    vendor: 'Muse AI',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Muse is your personal AI agent for summarizing threads, drafting memos, and tracking action items.',
    collections: ['agent-exchange'],
    sections: ['featured-apps', 'ai-apps-assistants'],
    marketId: 'muse-agent',
  },
  {
    id: 'gamma',
    name: 'Gamma',
    vendor: 'Gamma',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Generate beautiful, on-brand presentations directly from your team content and discussions.',
    collections: ['workflow-automation'],
    sections: ['featured-apps'],
    providerId: 'gamma',
    marketId: 'gamma-presentations',
  },
  {
    id: 'perplexity-computer',
    name: 'Perplexity Computer',
    vendor: 'Perplexity',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Your AI general-purpose digital worker and grounded research engine directly in workspace threads.',
    collections: ['agent-exchange'],
    sections: ['featured-apps', 'ai-apps-assistants'],
    providerId: 'perplexity',
    marketId: 'perplexity-computer',
  },
  {
    id: 'maia',
    name: 'MAIA',
    vendor: 'MAIA',
    category: 'Developer Tools',
    plan: 'Free',
    summary: 'MAIA remembers, acts, and anticipates for you and your team across engineering workflows.',
    collections: ['agent-exchange'],
    sections: ['featured-apps', 'ai-apps-assistants'],
    marketId: 'maia-assistant',
  },
  {
    id: 'github',
    name: 'GitHub',
    vendor: 'GitHub & Hanzo AI',
    category: 'Developer Tools',
    plan: 'Free and paid plans available',
    summary: 'Connect pull requests, commits, issues, CI checks, and code reviews with real-time notifications.',
    collections: ['workflow-automation'],
    sections: ['code-apps', 'mcp-registry', 'essential-apps'],
    providerId: 'github',
    marketId: 'github-connector',
    mcpListing: 'github-connector',
  },
  {
    id: 'replit',
    name: 'Replit',
    vendor: 'Replit',
    category: 'Developer Tools',
    plan: 'Free',
    summary: 'Launch instant collaborative sandboxes, share live apps, and inspect deployments via MCP.',
    collections: ['agent-exchange'],
    sections: ['code-apps', 'mcp-registry'],
    marketId: 'replit-mcp',
  },
  {
    id: 'datadog',
    name: 'Datadog',
    vendor: 'Datadog',
    category: 'Developer Tools',
    plan: 'Paid with free trial',
    summary: 'Stream production monitors, APM alerts, logs, and incident graphs directly into workspace channels.',
    collections: ['workflow-automation'],
    sections: ['code-apps', 'analytics'],
    providerId: 'datadog',
    marketId: 'datadog-observability',
  },
  {
    id: 'linear',
    name: 'Linear',
    vendor: 'Linear & Hanzo AI',
    category: 'Developer Tools',
    plan: 'Free and paid plans available',
    summary: 'Sync Linear issues, roadmap milestones, and triage notifications bi-directionally with Hanzo Tracker.',
    collections: ['workflow-automation'],
    sections: ['mcp-registry', 'code-apps'],
    providerId: 'linear',
    marketId: 'linear-connector',
  },
  {
    id: 'figma',
    name: 'Figma',
    vendor: 'Figma & Hanzo AI',
    category: 'Design',
    plan: 'Free and paid plans available',
    summary: 'Inspect design frames, sync UI tokens, and reply to file comments from team channels.',
    collections: ['workflow-automation'],
    sections: ['mcp-registry'],
    providerId: 'figma',
    marketId: 'figma-design-mcp',
  },
  {
    id: 'zapier',
    name: 'Zapier',
    vendor: 'Zapier',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Automate cross-app workflows and connect thousands of SaaS triggers without custom boilerplate.',
    collections: ['workflow-automation'],
    sections: ['mcp-registry', 'essential-apps'],
    marketId: 'zapier-automation',
  },
  {
    id: 'polly',
    name: 'Polly',
    vendor: 'Polly',
    category: 'HR & Team Culture',
    plan: 'Free and paid plans available',
    summary: 'Run quick polls, async standups, onboarding check-ins, and team pulse analytics.',
    collections: ['workflow-automation'],
    sections: ['mcp-registry', 'working-from-home'],
    providerId: 'pollybot-ai',
    marketId: 'polly-culture',
  },
  {
    id: 'canva',
    name: 'Canva',
    vendor: 'Canva',
    category: 'Marketing',
    plan: 'Free and paid plans available',
    summary: 'Design marketing assets, review comments, and approve templates directly from channel previews.',
    collections: ['workflow-automation'],
    sections: ['mcp-registry'],
    providerId: 'canva',
    marketId: 'canva-design',
  },
  {
    id: 'devin',
    name: 'Devin',
    vendor: 'Cognition',
    category: 'Developer Tools',
    plan: 'Paid',
    summary: 'Mention @Devin to delegate bug fixes, refactors, and end-to-end PR authoring in an isolated environment.',
    collections: ['agent-exchange'],
    sections: ['ai-apps-assistants', 'code-apps'],
    providerId: 'devin',
    marketId: 'devin-ai',
  },
  {
    id: 'coco',
    name: 'Coco',
    vendor: 'Coco AI',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Conversational AI assistant for customer support escalations, triage routing, and thread digests.',
    collections: ['agent-exchange'],
    sections: ['ai-apps-assistants'],
    marketId: 'coco-assistant',
  },
  {
    id: '1password',
    name: '1Password',
    vendor: '1Password',
    category: 'Security & Compliance',
    plan: 'Paid with free trial',
    summary: 'Enterprise credential governance, secret audit alerts, and fast access approvals.',
    collections: ['workflow-automation'],
    sections: ['enterprise-ready-apps'],
    marketId: '1password-enterprise',
  },
  {
    id: 'jira-integration',
    name: 'Jira Integration+',
    vendor: 'Atlassian',
    category: 'Project Management',
    plan: 'Paid with free trial',
    summary: 'Create, transition, and triage Jira Cloud & Data Center issues right from conversations.',
    collections: ['workflow-automation'],
    sections: ['enterprise-ready-apps'],
    providerId: 'jira-cloud',
    marketId: 'jira-atlassian-connector',
  },
  {
    id: 'docusign',
    name: 'Docusign',
    vendor: 'Docusign',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Track contract signatures, trigger renewal notifications, and send agreement envelopes from deals & channels.',
    collections: ['workflow-automation'],
    sections: ['enterprise-ready-apps'],
    providerId: 'docusign',
    marketId: 'docusign-agreements',
  },
  {
    id: 'donut',
    name: 'Donut',
    vendor: 'Donut',
    category: 'HR & Team Culture',
    plan: 'Free and paid plans available',
    summary: 'Automate virtual coffee chats, new-hire onboarding buddies, anniversaries, and team rituals.',
    collections: ['workflow-automation'],
    sections: ['working-from-home', 'social-fun'],
    marketId: 'donut-culture',
  },
  {
    id: 'culture-amp',
    name: 'Culture Amp',
    vendor: 'Culture Amp',
    category: 'HR & Team Culture',
    plan: 'Paid',
    summary: 'Deliver engagement check-ins, 1-on-1 feedback prompts, and people analytics via MCP.',
    collections: ['workflow-automation'],
    sections: ['working-from-home', 'analytics'],
    marketId: 'culture-amp-hr',
  },
  {
    id: 'loom',
    name: 'Loom',
    vendor: 'Atlassian Loom',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Record quick async video walkthroughs, play inline with AI summaries, and turn feedback into tasks.',
    collections: ['workflow-automation'],
    sections: ['working-from-home'],
    marketId: 'loom-video',
  },
  {
    id: 'ipoll',
    name: 'iPoll',
    vendor: 'iPoll',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Lightweight polling and instant team voting right inside any channel or thread.',
    collections: ['workflow-automation'],
    sections: ['working-from-home', 'social-fun'],
    marketId: 'ipoll-polls',
  },
  {
    id: 'asana',
    name: 'Asana',
    vendor: 'Asana',
    category: 'Project Management',
    plan: 'Free and paid plans available',
    summary: 'Turn channel messages into Asana tasks, assign owners, and track milestone status inline.',
    collections: ['workflow-automation'],
    sections: ['working-from-home'],
    providerId: 'asana',
    marketId: 'asana-projects',
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    vendor: 'Google Workspace',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Daily schedule digests, meeting reminders, one-click RSVP, and automatic focus status.',
    collections: ['google-workspace', 'workflow-automation'],
    sections: ['daily-tools'],
    providerId: 'google-calendar',
    marketId: 'google-calendar-connector',
  },
  {
    id: 'google-drive',
    name: 'Google Drive',
    vendor: 'Google Workspace',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Share Docs, Sheets, and Slides with automatic sharing verification and comment notifications.',
    collections: ['google-workspace', 'workflow-automation'],
    sections: ['daily-tools'],
    providerId: 'google-drive',
    marketId: 'google-drive-connector',
  },
  {
    id: 'zoom',
    name: 'Zoom',
    vendor: 'Zoom',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Start instant Zoom meetings from any channel and post transcripts and action items afterward.',
    collections: ['workflow-automation'],
    sections: ['daily-tools'],
    providerId: 'zoom',
    marketId: 'zoom-meetings',
  },
  {
    id: 'outlook-calendar',
    name: 'Outlook Calendar',
    vendor: 'Microsoft Office 365',
    category: 'Productivity',
    plan: 'Included with service subscription',
    summary: 'Microsoft 365 Outlook calendar sync, event reminders, and Teams meeting join links.',
    collections: ['office-365', 'workflow-automation'],
    sections: ['daily-tools'],
    providerId: 'microsoft-outlook-calendar',
    marketId: 'outlook-calendar-connector',
  },
  {
    id: 'onedrive-sharepoint',
    name: 'OneDrive and SharePoint',
    vendor: 'Microsoft Office 365',
    category: 'Productivity',
    plan: 'Included with service subscription',
    summary: 'Search, preview, and grant permissions on OneDrive and SharePoint files directly from channels.',
    collections: ['office-365'],
    sections: ['daily-tools'],
    providerId: 'microsoft-onedrive',
    marketId: 'onedrive-sharepoint-connector',
  },
  {
    id: 'microsoft-teams-calls',
    name: 'Microsoft Teams Calls',
    vendor: 'Microsoft Office 365',
    category: 'Communication',
    plan: 'Free and paid plans available',
    summary: 'Launch Microsoft Teams voice & video calls and sync meeting outcomes into Hanzo Team.',
    collections: ['office-365'],
    sections: ['daily-tools'],
    providerId: 'microsoft-teams',
    marketId: 'microsoft-teams-calls',
  },
  {
    id: 'amazon-q-developer',
    name: 'Amazon Q Developer',
    vendor: 'Amazon Web Services',
    category: 'Developer Tools',
    plan: 'Free and paid plans available',
    summary: 'AWS operational diagnostics, architecture answers, and cloud cost triage directly in channel.',
    collections: ['agent-exchange'],
    sections: ['essential-apps', 'ai-apps-assistants'],
    marketId: 'amazon-q-developer',
  },
  {
    id: 'slack-for-gmail',
    name: 'Slack for Gmail',
    vendor: 'Google Workspace & Hanzo AI',
    category: 'Productivity',
    plan: 'Free',
    summary: 'Send emails and attachments straight from Gmail into workspace channels and threads.',
    collections: ['google-workspace', 'workflow-automation'],
    sections: ['essential-apps'],
    providerId: 'gmail',
    marketId: 'hanzo-gmail-connector',
  },
  {
    id: 'slack-for-outlook',
    name: 'Slack for Outlook',
    vendor: 'Microsoft Office 365 & Hanzo AI',
    category: 'Productivity',
    plan: 'Free',
    summary: 'Forward Outlook messages into channels, coordinate replies, and archive threads with CRM context.',
    collections: ['office-365', 'workflow-automation'],
    sections: ['essential-apps'],
    providerId: 'microsoft-outlook',
    marketId: 'hanzo-outlook-connector',
  },
  {
    id: 'chatlio',
    name: 'Chatlio',
    vendor: 'Chatlio',
    category: 'Communication',
    plan: 'Paid with free trial',
    summary: 'Bridge live website customer chat widgets right into support channels.',
    collections: ['workflow-automation'],
    sections: ['brilliant-bots'],
    marketId: 'chatlio-livechat',
  },
  {
    id: 'otter-ai',
    name: 'Otter.ai | AI Meeting Assistant',
    vendor: 'Otter.ai',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Real-time voice transcription, speaker summaries, and shared meeting follow-ups.',
    collections: ['agent-exchange', 'workflow-automation'],
    sections: ['brilliant-bots'],
    marketId: 'otter-ai-meetings',
  },
  {
    id: 'superhuman-docs',
    name: 'Superhuman Docs',
    vendor: 'Superhuman & Grammarly',
    category: 'Productivity',
    plan: 'Free and paid plans available',
    summary: 'Collaborative AI docs, writing feedback, and instant document sharing across teams.',
    collections: ['agent-exchange'],
    sections: ['brilliant-bots'],
    marketId: 'superhuman-docs',
  },
  {
    id: 'hanzo-mcp',
    name: 'Hanzo MCP Core',
    vendor: 'Hanzo AI',
    category: 'Developer Tools',
    plan: 'Free',
    summary: '60+ unified developer, shell, search, memory, and cloud orchestration tools over Model Context Protocol.',
    collections: ['agent-exchange', 'workflow-automation'],
    sections: ['mcp-registry', 'code-apps'],
    marketId: 'hanzo-mcp',
    mcpListing: 'hanzo-mcp',
  },
]

export const toSlug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const appsForCategory = (slug: string): TeamAppEntry[] => {
  const norm = toSlug(slug)
  return TEAM_APPS.filter((a) => toSlug(a.category) === norm || a.sections.includes(norm))
}

export const appsForCollection = (slug: string): TeamAppEntry[] => {
  const norm = toSlug(slug)
  return TEAM_APPS.filter((a) => a.collections.includes(norm) || a.sections.includes(norm))
}

export const findTeamApp = (id: string): TeamAppEntry | undefined => {
  const norm = id.toLowerCase()
  return TEAM_APPS.find((a) => a.id.toLowerCase() === norm || a.marketId.toLowerCase() === norm)
}

export const findCollectionOrCategory = (slug: string): MarketplaceMeta | undefined =>
  [...COLLECTIONS, ...SECTIONS, ...ALL_CATEGORIES].find((m) => m.slug === toSlug(slug))
