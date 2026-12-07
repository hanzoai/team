import { useEffect } from 'react'
import { BrowserRouter, useLocation, useRoutes } from 'react-router'
import { Hanzo, Toaster, TooltipProvider } from '@hanzo/ui'
import { Consent } from '@hanzo/ui/consent'
import { iam } from '~/data/iam.ts'
import { Session } from '~/data/session.tsx'
import { Space } from '~/data/space.tsx'
import { routes } from '~/routes'
import { AuthGate } from '~/login/Login.tsx'
import { Serve } from '~/serve.tsx'
import { titleFor } from '~/title.ts'
import { WorkspaceBridge } from '~/workspace/WorkspaceBridge.tsx'
import {
  applyTeamSettingsToDocument,
  readTeamSettings,
  releaseAutoDark,
  syncAccountAppearance,
  useHanzoPreferences,
} from '~/settings/preferences.ts'

const Routed = () => {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = titleFor(pathname)
  }, [pathname])
  return useRoutes(routes)
}

/** How long a hint waits before it appears, everywhere. ONE provider, so the
 *  product cannot have two hover speeds depending on which subtree the pointer
 *  is in — and the rail is glyphs alone, so every one of them has a hint. */
const HINT = 200

const AppearanceBridge = () => {
  const { effectiveTheme } = useHanzoPreferences()
  useEffect(() => {
    releaseAutoDark()
    applyTeamSettingsToDocument(readTeamSettings())
    void syncAccountAppearance(iam().getAccessToken())
  }, [])
  return <Toaster theme={effectiveTheme} position="top-center" />
}

/** A device that has chosen nothing follows its own light or dark; a saved choice wins. */
const APPEARANCE = { install: { theme: 'system' } } as const

export const App = () => (
  <Hanzo appearance={APPEARANCE}>
    <TooltipProvider delay={HINT}>
      <Session>
        <Space>
          <WorkspaceBridge />
          <Serve />
          <AuthGate>
            <BrowserRouter>
              <Routed />
            </BrowserRouter>
          </AuthGate>
        </Space>
      </Session>
    </TooltipProvider>
    <AppearanceBridge />
    <Consent floating={false} />
  </Hanzo>
)
