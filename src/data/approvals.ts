/**
 * Approvals: the one human-decision primitive (HIP-1452), read and decided here.
 *
 * Agents and pipelines file a request at `POST /v1/inbox/approvals` carrying a
 * payload with its evidence and links; the record is owned by `/v1/auto`, which
 * computes the role a decider must hold from the kind (`platform.*` needs the
 * SuperAdmin, anything else an org admin) and binds the decision to the exact
 * payload revision. This module lists what is pending and records approve or
 * deny; it decides nothing about authority, which the server holds.
 *
 * A decision carries the `params_digest` and `policy_version` the person saw,
 * so a payload revised after the card rendered is refused (409) rather than
 * approved unseen. Its `Idempotency-Key` is derived from the approval revision
 * and the verdict, so a retried press returns the first receipt instead of
 * deciding twice.
 */
import { resolveApiOrigin } from './api.ts'
import { call } from './http.ts'

export interface ApprovalDto {
  id: string
  org: string
  kind: string
  title: string
  summary?: string
  requester?: string
  required_role: string
  target?: string
  payload?: unknown
  params_digest: string
  policy_version: number
  revision?: number
  status: 'pending' | 'approved' | 'rejected' | 'canceled' | 'superseded' | 'expired' | 'consumed' | string
  decided_by?: string
  decision_note?: string
  decided_at?: string
  receipt_hash?: string
  expires_at: string
  created_at: string
}

export type Verdict = 'approved' | 'rejected'

type Fetch = <T>(path: string, init?: RequestInit) => Promise<T>

/** The approvals collection on the active API origin (`/v1/inbox`, HIP-1452). */
export const approvalsPath = (): string => `${resolveApiOrigin()}/v1/inbox/approvals`

/** Pending approvals for the caller's org, newest first. */
export const listPendingApprovals = async (fetcher: Fetch = call): Promise<ApprovalDto[]> => {
  const res = await fetcher<{ data?: ApprovalDto[] }>(`${approvalsPath()}?status=pending&limit=200`)
  return res?.data ?? []
}

/** The key that makes one press on one revision one decision. */
export const decisionKey = (
  a: Pick<ApprovalDto, 'id' | 'policy_version' | 'params_digest'>,
  verdict: Verdict,
): string => `team:${a.id}:${a.policy_version}:${a.params_digest}:${verdict}`

/** The request that records `verdict` on the revision the person reviewed. */
export const decisionRequest = (
  a: ApprovalDto,
  verdict: Verdict,
  note?: string,
): { path: string; init: RequestInit } => ({
  path: `${approvalsPath()}/${encodeURIComponent(a.id)}/decide`,
  init: {
    method: 'POST',
    headers: { 'Idempotency-Key': decisionKey(a, verdict) },
    body: JSON.stringify({
      decision: verdict,
      params_digest: a.params_digest,
      policy_version: a.policy_version,
      ...(note?.trim() ? { note: note.trim() } : {}),
    }),
  },
})

/** Record the decision; the server's receipt is returned. */
export const decideApproval = (
  a: ApprovalDto,
  verdict: Verdict,
  note?: string,
  fetcher: Fetch = call,
): Promise<ApprovalDto> => {
  const { path, init } = decisionRequest(a, verdict, note)
  return fetcher<ApprovalDto>(path, init)
}

/**
 * The links an approval carries as evidence: `payload.links` (`{label, url}` or
 * a bare URL) and `payload.receipts`, each only when it is an https URL, so a
 * filed request cannot put a `javascript:` link in front of the person deciding.
 */
export const evidenceLinks = (a: Pick<ApprovalDto, 'payload'>): Array<{ label: string; url: string }> => {
  const p = a.payload
  if (!p || typeof p !== 'object') return []
  const out: Array<{ label: string; url: string }> = []
  const take = (v: unknown, fallback: string) => {
    const url = typeof v === 'string' ? v : v && typeof v === 'object' ? (v as { url?: unknown }).url : undefined
    if (typeof url !== 'string' || !/^https:\/\//.test(url)) return
    const label =
      v && typeof v === 'object' && typeof (v as { label?: unknown }).label === 'string'
        ? (v as { label: string }).label
        : fallback
    out.push({ label, url })
  }
  for (const key of ['links', 'receipts'] as const) {
    const list = (p as Record<string, unknown>)[key]
    if (Array.isArray(list)) list.forEach((v, i) => take(v, key === 'links' ? `Link ${i + 1}` : `Receipt ${i + 1}`))
  }
  return out
}

/** Who may decide, in words. */
export const authorityLabel = (requiredRole: string): string =>
  /super/i.test(requiredRole) ? 'SuperAdmin' : 'Org admin'
