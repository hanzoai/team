import { START } from './start.ts'

const SITE = 'https://hanzo.ai'
const RETURN_URL = encodeURIComponent('https://hanzo.team/')

export function TeamCheckoutLinks() {
  return (
    <div
      data-slot="team-checkout-links"
      style={{
        width: '100%',
        paddingTop: 10,
        marginTop: 4,
        borderTop: '1px solid var(--hanzo-guest-border)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        fontSize: 12.5,
      }}
    >
      <a
        href={START}
        data-slot="team-start-cta"
        style={{
          width: '100%',
          height: 38,
          borderRadius: 10,
          border: '1px solid var(--hanzo-guest-border)',
          backgroundColor: 'var(--hanzo-guest-bg)',
          color: 'var(--hanzo-guest-fg)',
          fontSize: 13,
          fontWeight: 500,
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        Create a team — $20/seat/mo
      </a>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 14,
          fontSize: 12,
          opacity: 0.72,
        }}
      >
        <a href={`${START}?plan=team-premium`} style={{ color: 'inherit', textDecoration: 'none' }}>
          Team Premium
        </a>
        <span aria-hidden="true">·</span>
        <a
          href={`${SITE}/pay/cart?plan=founders-edition&returnUrl=${RETURN_URL}`}
          style={{ color: 'inherit', textDecoration: 'none' }}
        >
          Founders ($99)
        </a>
        <span aria-hidden="true">·</span>
        <a
          href={`${SITE}/pay?returnUrl=${RETURN_URL}`}
          style={{ color: 'inherit', textDecoration: 'none' }}
        >
          Billing
        </a>
      </div>
    </div>
  )
}
