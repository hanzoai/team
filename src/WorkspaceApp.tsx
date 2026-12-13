import { useEffect } from 'react'
import { BrowserRouter, useLocation, useRoutes } from 'react-router'

import { routes } from '~/routes'
import { Serve } from '~/serve.tsx'
import { titleFor } from '~/title.ts'
import { WorkspaceBridge } from '~/workspace/WorkspaceBridge.tsx'

const Routed = () => {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = titleFor(pathname)
  }, [pathname])
  return useRoutes(routes)
}

export default function WorkspaceApp() {
  return (
    <>
      <WorkspaceBridge />
      <Serve />
      <BrowserRouter>
        <Routed />
      </BrowserRouter>
    </>
  )
}
