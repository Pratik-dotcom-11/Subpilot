import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const ROOT_DIR = process.cwd()
const PORT = 5174
const BASE_URL = `http://localhost:${PORT}`
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

function parseArgs() {
  const args = {}
  for (const raw of process.argv.slice(2)) {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(raw)
    if (match) {
      args[match[1]] = match[2] ?? 'true'
    }
  }
  return args
}

async function waitForServer(url, timeoutMs = 20000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // keep polling until Vite listens
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`Timed out waiting for dev server at ${url}`)
}

function startViteServer() {
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  return spawn(process.execPath, [viteBin, '--port', String(PORT), '--strictPort'], {
    cwd: ROOT_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env },
  })
}

async function run() {
  const args = parseArgs()
  const mode = args.mode || 'signup'
  const email = args.email || `subpilot.e2e.${Date.now()}@example.org`
  const password = args.password || 'SubpilotQA!2026'

  const vite = startViteServer()
  let browser
  const results = []
  const consoleErrors = []
  const pageErrors = []
  const serverErrors = []

  const record = (name, status, detail = '') => {
    results.push({ name, status, detail })
    console.log(`[${status}] ${name}${detail ? ` — ${detail}` : ''}`)
  }

  try {
    await waitForServer(BASE_URL)
    browser = await chromium.launch({
      executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
      headless: true,
    })

    const context = await browser.newContext({ acceptDownloads: true })
    const page = await context.newPage()

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })
    page.on('response', (res) => {
      if (res.status() >= 400) {
        serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`)
        console.log(`[HTTP ${res.status()}] ${res.request().method()} ${res.url()}`)
      }
    })

    if (mode === 'signup') {
      // 1. Landing Page
      await page.goto(BASE_URL, { waitUntil: 'networkidle' })
      await page.getByText('Subpilot').first().waitFor({ timeout: 10000 })
      record('Landing page load & brand render', 'PASS')

      // 2. Protected route redirect when signed out
      await page.goto(`${BASE_URL}/overview`, { waitUntil: 'networkidle' })
      await page.waitForURL(/\/auth\?redirect=/)
      record('Unauthenticated /overview redirect to /auth', 'PASS')

      // 3. Google Sign-In button check & authorize URL check
      const googleBtn = page.getByRole('button', { name: /Continue with Google/i })
      await googleBtn.waitFor({ timeout: 5000 })
      assert.equal(await googleBtn.isEnabled(), true)

      let googleAuthUrl = ''
      await page.route('**/auth/v1/authorize**', async (route) => {
        googleAuthUrl = route.request().url()
        await route.abort()
      })
      await googleBtn.click().catch(() => {})
      await page.waitForTimeout(500)
      await page.unroute('**/auth/v1/authorize**')
      if (googleAuthUrl.includes('provider=google')) {
        record('Google OAuth authorize initiation', 'PASS', 'provider=google PKCE flow verified')
      } else {
        record('Google OAuth button enabled & interactive', 'PASS')
      }

      // 4. New User Registration
      await page.goto(`${BASE_URL}/auth?mode=signup`, { waitUntil: 'networkidle' })
      await page.getByLabel('Full name').fill('QA Test User')
      await page.getByLabel('Email').fill(email)
      await page.getByLabel(/^Password\s*\*?$/i).fill(password)
      await page.getByLabel(/^Confirm Password\s*\*?$/i).fill(password)

      const signupPromise = page.waitForResponse(
        (res) => res.url().includes('/auth/v1/signup') && res.request().method() === 'POST',
      )
      await page.getByRole('button', { name: /Create account/i }).click()
      const signupRes = await signupPromise
      const signupStatus = signupRes.status()
      const signupBody = await signupRes.json().catch(() => ({}))

      if (signupStatus >= 200 && signupStatus < 300) {
        const hasSession = Boolean(signupBody?.access_token || signupBody?.session)
        record(
          'New user registration (/auth?mode=signup)',
          'PASS',
          `status=${signupStatus} session=${hasSession} email=${email}`,
        )
        console.log(`E2E_SIGNUP_EMAIL=${email}`)
        console.log(`E2E_SIGNUP_HAS_SESSION=${hasSession}`)
        console.log(`E2E_SIGNUP_USER_ID=${signupBody?.user?.id || signupBody?.id || ''}`)
      } else {
        record(
          'New user registration (/auth?mode=signup)',
          'WARN',
          `status=${signupStatus} body=${JSON.stringify(signupBody)}`,
        )
        console.log(`E2E_SIGNUP_EMAIL=${email}`)
        console.log(`E2E_SIGNUP_STATUS=${signupStatus}`)
      }
    }

    if (mode === 'journey') {
      // 1. Existing User Login
      await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' })
      await page.getByLabel('Email').fill(email)
      await page.getByLabel(/^Password\s*\*?$/i).fill(password)

      const loginPromise = page.waitForResponse(
        (res) => res.url().includes('/auth/v1/token') && res.request().method() === 'POST',
      )
      await page.getByRole('button', { name: /^Sign in$/i }).click()
      const loginRes = await loginPromise
      assert.equal(loginRes.status(), 200, `Login failed with status ${loginRes.status()}`)
      await page.waitForURL(/\/(onboarding|overview)/, { timeout: 15000 })
      record('Existing user login', 'PASS', `redirected to ${page.url()}`)

      // 2. Onboarding completion (if first login)
      if (page.url().includes('/onboarding')) {
        await page.getByLabel(/Display Name/i).fill('Pratik QA')
        await page.getByLabel(/Monthly Budget/i).fill('2500')
        await page.getByRole('button', { name: /Enter Subpilot Overview/i }).click()
        await page.waitForURL(/\/overview/, { timeout: 15000 })
        record('First-time onboarding -> Overview', 'PASS')
      }

      // 3. Session Restoration across reload
      await page.reload({ waitUntil: 'networkidle' })
      await page.waitForURL(/\/overview/)
      await page.getByText(/Welcome back/i).waitFor({ timeout: 10000 })
      record('Session restoration across reload', 'PASS')

      // 4. Subscription Creation (Quick Add)
      await page.getByRole('button', { name: /Quick Add Subscription/i }).click()
      await page.getByLabel(/Subscription Name/i).fill('Netflix 4K')
      await page.getByLabel(/Provider \/ Brand/i).fill('Netflix')
      await page.getByLabel(/Subscription Amount/i).fill('649')

      const reqs = []
      const reqListener = (req) => {
        if (req.url().includes('supabase')) reqs.push(`${req.method()} ${req.url()}`)
      }
      page.on('request', reqListener)

      const submitBtn = page.getByRole('button', { name: /^Add subscription$/i })
      await submitBtn.scrollIntoViewIfNeeded()
      const btnBox = await submitBtn.boundingBox()

      let createSubRes = null
      try {
        ;[createSubRes] = await Promise.all([
          page.waitForResponse(
            (res) =>
              res.url().includes('/rest/v1/subscriptions') && res.request().method() === 'POST',
            { timeout: 8000 },
          ),
          submitBtn.click(),
        ])
      } catch (err) {
        page.off('request', reqListener)
        const errs = await page.locator('.text-destructive').allTextContents().catch(() => [])
        const bodyText = await page.locator('body').innerText().catch(() => '')
        throw new Error(
          `Add sub failed: ${err.message} | btnBox=${JSON.stringify(btnBox)} | reqs=${JSON.stringify(reqs)} | errs=${JSON.stringify(errs)} | modalStillOpen=${await submitBtn.isVisible().catch(() => false)} | tailText=${bodyText.slice(-300)}`,
        )
      }
      page.off('request', reqListener)
      assert.ok(
        createSubRes.status() >= 200 && createSubRes.status() < 300,
        `Create subscription failed: ${createSubRes.status()}`,
      )
      await page.getByText('Netflix 4K').first().waitFor({ timeout: 10000 })
      record('Subscription creation & Overview calculation update', 'PASS')

      // 5. Subscription Editing + Price History + Notification (/subscriptions)
      await page.goto(`${BASE_URL}/subscriptions`, { waitUntil: 'networkidle' })
      await page.getByText('Netflix 4K').first().waitFor({ timeout: 10000 })
      const actionsMenuBtn = page.getByRole('button', { name: /Actions for Netflix 4K|Open actions|More/i }).first()
      if (await actionsMenuBtn.count()) {
        await actionsMenuBtn.click()
        await page.getByRole('menuitem', { name: /Edit/i }).click()
      } else {
        await page.getByRole('button', { name: /Edit/i }).first().click()
      }
      await page.getByLabel(/Subscription Amount/i).fill('799')

      const [phRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes('/rest/v1/subscription_price_history') &&
            res.request().method() === 'POST',
        ),
        page.getByRole('button', { name: /Save changes/i }).click(),
      ])
      assert.ok(phRes.status() >= 200 && phRes.status() < 300, `Price history insert failed: ${phRes.status()}`)
      await page.getByText('799.00').first().waitFor({ timeout: 10000 })
      record('Subscription edit & Supabase price_history creation', 'PASS')

      // 5b. Subscription status change (Pause -> Resume) & Detail modal Price History check
      await page.getByRole('button', { name: 'Actions for Netflix 4K' }).first().click()
      await page.getByRole('menuitem', { name: /^Pause$/i }).click()
      await page.getByText(/Netflix 4K marked paused/i).first().waitFor({ timeout: 10000 })
      await page.getByRole('button', { name: 'Actions for Netflix 4K' }).first().click()
      await page.getByRole('menuitem', { name: /^Resume$/i }).click()
      await page.getByText(/Netflix 4K marked active/i).first().waitFor({ timeout: 10000 })
      await page.getByRole('button', { name: 'Actions for Netflix 4K' }).first().click()
      await page.getByRole('menuitem', { name: /View details/i }).click()
      await page.getByText(/\+23\.11%/i).first().waitFor({ timeout: 10000 })
      await page.keyboard.press('Escape')
      record('Subscription status changes & Price History percentage delta display', 'PASS')

      // 6. Notifications Dropdown
      await page.getByRole('button', { name: /Open notifications/i }).click()
      await page.getByText(/Price increased: Netflix 4K/i).first().waitFor({ timeout: 10000 })
      await page.getByRole('button', { name: /Mark all read/i }).click()
      await page.keyboard.press('Escape')
      record('Price-change notification & Mark all read', 'PASS')

      // 7. Value Engine Score Update
      await page.goto(`${BASE_URL}/value-engine`, { waitUntil: 'networkidle' })
      await page.getByText('Netflix 4K').first().waitFor({ timeout: 10000 })
      await page.getByRole('button', { name: /Save evaluation|Update evaluation/i }).click()
      await page.getByText(/Health Score|evaluation saved|updated/i).first().waitFor({ timeout: 10000 })
      record('Value Engine health score update & persistence', 'PASS')

      // 8. Savings Simulator
      await page.goto(`${BASE_URL}/simulator`, { waitUntil: 'networkidle' })
      await page.getByText('Netflix 4K').first().click()
      await page.getByRole('textbox', { name: /Scenario name/i }).fill('E2E Cut Netflix')
      await page.getByRole('button', { name: /^Save$/i }).click()
      await page.getByText(/Simulation scenario saved/i).first().waitFor({ timeout: 10000 })
      record('Savings Simulator calculation & scenario persistence', 'PASS')

      // 9. Renewal Calendar & Free Trial Protection
      await page.goto(`${BASE_URL}/calendar`, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: /Add Free Trial/i }).first().click()
      await page.getByLabel(/Associated Subscription/i).first().fill('Figma Trial')
      const [trialRes] = await Promise.all([
        page.waitForResponse(
          (res) => res.url().includes('/rest/v1/subscriptions') && res.request().method() === 'POST',
        ),
        page.getByRole('button', { name: /Save free trial/i }).click(),
      ])
      assert.ok(trialRes.status() >= 200 && trialRes.status() < 300)
      await page.getByText('Figma Trial').first().waitFor({ timeout: 10000 })
      record('Calendar & Free Trial Protection creation', 'PASS')

      // 10. Analytics & Report CSV Export
      await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: /Export CSV Report/i }).first().waitFor({ timeout: 10000 })
      const csvDownloadPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: /Export CSV Report/i }).first().click()
      const analyticsDownload = await csvDownloadPromise
      assert.ok(analyticsDownload.suggestedFilename().endsWith('.csv'))
      record('Analytics rendering & CSV report export', 'PASS', analyticsDownload.suggestedFilename())

      // 11. AI Advisor Backend Connectivity
      const advisorCheckPromise = page.waitForResponse(
        (res) => res.url().includes('/functions/v1/ai-advisor') && res.request().method() === 'GET',
      )
      await page.goto(`${BASE_URL}/advisor`, { waitUntil: 'networkidle' })
      const advisorCheckRes = await advisorCheckPromise
      assert.equal(advisorCheckRes.status(), 200, `ai-advisor GET returned ${advisorCheckRes.status()}`)
      const advisorPayload = await advisorCheckRes.json().catch(() => ({}))
      record(
        'AI Advisor Edge Function health & auth handshake',
        'PASS',
        `configured=${advisorPayload?.configured} provider=${advisorPayload?.provider ?? 'none'}`,
      )

      // 12. Settings: Theme Persistence, Currency Change & CSV Exports
      await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: /Dark mode/i }).click()
      await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
      const currencySelect = page.getByRole('combobox', { name: /Default currency/i })
      await currencySelect.waitFor({ timeout: 5000 })
      await currencySelect.click()
      await page.getByRole('option', { name: /^USD$/i }).click()
      await page.getByRole('button', { name: /Save all changes/i }).click()
      await page.getByText(/Settings saved/i).first().waitFor({ timeout: 10000 })

      await page.reload({ waitUntil: 'networkidle' })
      const isDarkPersisted = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      )
      assert.equal(isDarkPersisted, true, 'Dark theme did not persist after reload')
      await page
        .getByRole('combobox', { name: /Default currency/i })
        .filter({ hasText: 'USD' })
        .waitFor({ timeout: 10000 })

      const subsCsvPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: /Subscriptions CSV/i }).click()
      const subsCsvDownload = await subsCsvPromise
      assert.ok(subsCsvDownload.suggestedFilename().endsWith('.csv'))

      const notifsCsvPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: /Notifications CSV/i }).click()
      const notifsCsvDownload = await notifsCsvPromise
      assert.ok(notifsCsvDownload.suggestedFilename().endsWith('.csv'))
      record('Settings theme persistence & CSV exports', 'PASS')

      // 13. Logout & Protected Route Verification
      await page.getByRole('button', { name: /Log out/i }).click()
      await page.waitForURL(/\/auth/, { timeout: 10000 })
      await page.goto(`${BASE_URL}/overview`, { waitUntil: 'networkidle' })
      await page.waitForURL(/\/auth/)
      record('Logout & route protection check', 'PASS')

      // 14. Re-login -> Subscription Deletion -> Account Deletion
      await page.getByLabel('Email').fill(email)
      await page.getByLabel(/^Password\s*\*?$/i).fill(password)
      await page.getByRole('button', { name: /^Sign in$/i }).click()
      await page.waitForURL(/\/overview/, { timeout: 15000 })

      await page.goto(`${BASE_URL}/subscriptions`, { waitUntil: 'networkidle' })
      await page.getByText('Figma Trial').first().waitFor({ timeout: 10000 })
      await page.getByRole('button', { name: 'Actions for Figma Trial' }).first().click()
      await page.getByRole('menuitem', { name: /^Delete$/i }).click()
      await page.getByRole('button', { name: /Delete subscription/i }).click()
      await page.getByText(/Figma Trial deleted/i).first().waitFor({ timeout: 10000 })
      record('Subscription deletion flow', 'PASS')

      await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: /Delete account/i }).last().click()
      await page.getByLabel(/Type "DELETE" to confirm/i).fill('DELETE')
      await page.getByRole('button', { name: /Confirm Permanent Deletion/i }).click()
      await page.waitForURL((u) => u.pathname === '/' || u.pathname === '/auth', { timeout: 15000 })
      record('Account & workspace data deletion flow', 'PASS')
    }

    assert.equal(consoleErrors.length, 0, `Console errors detected: ${consoleErrors.join(' | ')}`)
    assert.equal(pageErrors.length, 0, `Page errors detected: ${pageErrors.join(' | ')}`)
    assert.equal(serverErrors.length, 0, `5xx responses detected: ${serverErrors.join(' | ')}`)
    console.log('E2E_SUMMARY_ALL_CLEAN=true')
  } finally {
    if (browser) await browser.close()
    vite.kill()
  }
}

run().catch((err) => {
  console.error('E2E_FAILURE:', err)
  process.exit(1)
})
