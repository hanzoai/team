import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { isAuthCallbackPath } from './auth-routing.ts'

const ROUTES_SRC = readFileSync(new URL('../routes.tsx', import.meta.url), 'utf8')

test('isAuthCallbackPath recognizes all Android and Web OAuth / Google Auth callback paths', () => {
  // Standard callback
  assert.equal(isAuthCallbackPath('/auth/callback'), true)
  assert.equal(isAuthCallbackPath('/auth/callback/'), true)
  assert.equal(isAuthCallbackPath('/auth/callback/token'), true)

  // OAuth / OAuth2 callback variants common on Android & Mobile
  assert.equal(isAuthCallbackPath('/oauth/callback'), true)
  assert.equal(isAuthCallbackPath('/oauth/callback/'), true)
  assert.equal(isAuthCallbackPath('/oauth2/callback'), true)
  assert.equal(isAuthCallbackPath('/auth/google/callback'), true)
  assert.equal(isAuthCallbackPath('/login/callback'), true)

  // Regular routes must not be classified as callback
  assert.equal(isAuthCallbackPath('/'), false)
  assert.equal(isAuthCallbackPath('/chat'), false)
  assert.equal(isAuthCallbackPath('/home'), false)
  assert.equal(isAuthCallbackPath('/issues'), false)
})

test('routes table contains wildcard and specific handlers for auth & oauth routes', () => {
  assert.ok(ROUTES_SRC.includes("path: '/auth/callback'"), 'registers /auth/callback')
  assert.ok(ROUTES_SRC.includes("path: '/auth/callback/*'"), 'registers /auth/callback/*')
  assert.ok(ROUTES_SRC.includes("path: '/auth/*'"), 'registers /auth/*')
  assert.ok(ROUTES_SRC.includes("path: '/oauth/callback'"), 'registers /oauth/callback')
  assert.ok(ROUTES_SRC.includes("path: '/oauth/callback/*'"), 'registers /oauth/callback/*')
  assert.ok(ROUTES_SRC.includes("path: '/oauth/*'"), 'registers /oauth/*')
  assert.ok(ROUTES_SRC.includes("path: '/oauth2/*'"), 'registers /oauth2/*')
})
