/**
 * Canonical Hanzo model registry for hanzoai/team, aligned with hanzoai/models.
 * Alphabetical top-level family order: Enso -> Kai -> Zen.
 * Superseded Zen 6 flagships remain resolvable for pinned compatibility (hiddenInPicker: true,
 * deprecated: true) and are NEVER silently substituted with Zen 7 weights.
 */

export type ModelAvailability = 'downloadable' | 'local' | 'remote'
export type CanonicalFamily = 'Enso' | 'Kai' | 'Zen'

export interface CanonicalModelEntry {
  readonly id: string
  readonly label: string
  readonly desc: string
  readonly family: CanonicalFamily
  readonly pickerGroup: 'intelligence' | 'zen-flagship' | 'zen-edge' | 'specialists'
  readonly architecture: string
  readonly revision: string
  readonly checksum: string | null
  readonly hfRepo: string | null
  readonly license: string
  readonly capabilities: readonly string[]
  readonly contextLength: number
  readonly backendCompatibility: readonly string[]
  readonly availability: ModelAvailability
  readonly deprecated: boolean
  readonly hiddenInPicker: boolean
  readonly replacedBy?: string
}

export const CANONICAL_FAMILIES: readonly CanonicalFamily[] = ['Enso', 'Kai', 'Zen'] as const

export const CANONICAL_MODELS: readonly CanonicalModelEntry[] = [
  // 1. Enso
  {
    id: 'enso',
    label: 'Enso',
    desc: 'Adaptive routing & orchestration',
    family: 'Enso',
    pickerGroup: 'intelligence',
    architecture: 'Adaptive-Router',
    revision: 'v1',
    checksum: null,
    hfRepo: null,
    license: 'Hanzo-API',
    capabilities: ['chat', 'code', 'vision', 'media', 'routing'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: false,
    hiddenInPicker: false,
  },
  // 2. Kai
  {
    id: 'kai',
    label: 'Kai',
    desc: 'Structured decision intelligence',
    family: 'Kai',
    pickerGroup: 'intelligence',
    architecture: 'Encoder-PerOption-Scorer',
    revision: 'v1',
    checksum: null,
    hfRepo: null,
    license: 'Hanzo-API',
    capabilities: ['decision', 'choice', 'noul', 'score'],
    contextLength: 65536,
    backendCompatibility: ['hanzo-gateway', 'hanzo-decisions'],
    availability: 'remote',
    deprecated: false,
    hiddenInPicker: false,
  },
  // 3. Zen · Flagship (35B-A3B)
  {
    id: 'zen7',
    label: 'Zen 7',
    desc: '35B-A3B flagship general intelligence',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'MoE-35B-A3B',
    revision: 'main',
    checksum: null,
    hfRepo: 'zenlm/zen7',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'reasoning', 'tool-use'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: false,
    hiddenInPicker: false,
  },
  {
    id: 'zen7-coder',
    label: 'Zen 7 Coder',
    desc: '35B-A3B agentic software engineering',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'MoE-35B-A3B',
    revision: 'main',
    checksum: null,
    hfRepo: 'zenlm/zen7-coder',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'agentic-engineering', 'tool-use'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: false,
    hiddenInPicker: false,
  },
  {
    id: 'zen7-cyber',
    label: 'Zen 7 Cyber',
    desc: '35B-A3B security reasoning & auditing',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'MoE-35B-A3B',
    revision: 'main',
    checksum: null,
    hfRepo: 'zenlm/zen7-cyber',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'security', 'reasoning'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: false,
    hiddenInPicker: false,
  },
  // 4. Zen · Edge (Zen 6 Nano 2B/4B/9B)
  {
    id: 'zen6-nano-2b',
    label: 'Zen 6 Nano 2B',
    desc: 'Edge 2B · local private AI',
    family: 'Zen',
    pickerGroup: 'zen-edge',
    architecture: 'Dense-2B',
    revision: 'main',
    checksum: null,
    hfRepo: 'zenlm/zen6-nano-2b',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'local', 'edge'],
    contextLength: 128000,
    backendCompatibility: ['hanzo-engine', 'mlx', 'gguf', 'ollama', 'hanzod'],
    availability: 'downloadable',
    deprecated: false,
    hiddenInPicker: false,
  },
  {
    id: 'zen6-nano-4b',
    label: 'Zen 6 Nano 4B',
    desc: 'Edge 4B · local private AI',
    family: 'Zen',
    pickerGroup: 'zen-edge',
    architecture: 'Dense-4B',
    revision: 'main',
    checksum: null,
    hfRepo: 'zenlm/zen6-nano-4b',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'local', 'edge'],
    contextLength: 128000,
    backendCompatibility: ['hanzo-engine', 'mlx', 'gguf', 'ollama', 'hanzod'],
    availability: 'downloadable',
    deprecated: false,
    hiddenInPicker: false,
  },
  {
    id: 'zen6-nano-9b',
    label: 'Zen 6 Nano 9B',
    desc: 'Edge 9B · local private AI',
    family: 'Zen',
    pickerGroup: 'zen-edge',
    architecture: 'Dense-9B',
    revision: 'main',
    checksum: null,
    hfRepo: 'zenlm/zen6-nano-9b',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'reasoning', 'local', 'edge'],
    contextLength: 128000,
    backendCompatibility: ['hanzo-engine', 'mlx', 'gguf', 'ollama', 'hanzod'],
    availability: 'downloadable',
    deprecated: false,
    hiddenInPicker: false,
  },
  // 5. Pinned historical Zen 6 flagships (hidden from default pickers; never substituted)
  {
    id: 'zen6',
    label: 'Zen 6 (Historical)',
    desc: 'Pinned historical Zen 6 flagship',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'MoE-Zen6',
    revision: 'pinned-zen6',
    checksum: null,
    hfRepo: 'zenlm/zen6',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'reasoning'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: true,
    hiddenInPicker: true,
    replacedBy: 'zen7',
  },
  {
    id: 'zen6-max',
    label: 'Zen 6 Max (Historical)',
    desc: 'Pinned historical Zen 6 Max',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'MoE-Zen6-Max',
    revision: 'pinned-zen6-max',
    checksum: null,
    hfRepo: 'zenlm/zen6-max',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code', 'vision', 'reasoning'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: true,
    hiddenInPicker: true,
    replacedBy: 'zen7',
  },
  {
    id: 'zen6-coder',
    label: 'Zen 6 Coder (Historical)',
    desc: 'Pinned historical Zen 6 Coder',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'MoE-Zen6-Coder',
    revision: 'pinned-zen6-coder',
    checksum: null,
    hfRepo: 'zenlm/zen6-coder',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code'],
    contextLength: 262144,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: true,
    hiddenInPicker: true,
    replacedBy: 'zen7-coder',
  },
  {
    id: 'zen6-flash',
    label: 'Zen 6 Flash (Historical)',
    desc: 'Pinned historical Zen 6 Flash',
    family: 'Zen',
    pickerGroup: 'zen-flagship',
    architecture: 'Dense-Zen6-Flash',
    revision: 'pinned-zen6-flash',
    checksum: null,
    hfRepo: 'zenlm/zen6-flash',
    license: 'Apache-2.0',
    capabilities: ['chat', 'code'],
    contextLength: 128000,
    backendCompatibility: ['hanzo-gateway', 'openai-compatible'],
    availability: 'remote',
    deprecated: true,
    hiddenInPicker: true,
    replacedBy: 'zen6-nano-4b',
  },
] as const

export function getPickerModels(): readonly CanonicalModelEntry[] {
  return CANONICAL_MODELS.filter((m) => !m.hiddenInPicker && !m.deprecated)
}

export function resolveCanonicalModel(id: string): CanonicalModelEntry | undefined {
  const want = id.trim().toLowerCase()
  return CANONICAL_MODELS.find((m) => m.id === want)
}
