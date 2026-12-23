import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { installBrowserWebviewHostPolicy } from './browser-webview-host-policy'

vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events')
  return {
    app: Object.assign(new Emitter(), {
      getPath: () => '/tmp/orca-test-userdata',
      isReady: () => false
    }),
    ipcMain: new Emitter(),
    powerMonitor: new Emitter(),
    session: { fromPartition: () => ({}) }
  }
})

it('isolates browser guests from the privileged preload and host arguments', () => {
  const webContents = Object.assign(new EventEmitter(), { id: 1 })
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the host policy only needs the host id and lifecycle events.
  const policy = installBrowserWebviewHostPolicy({
    webContents
  } as unknown as Electron.BrowserWindow)
  const params = { src: 'data:text/html,', preload: 'file:///tmp/untrusted-preload.js' }
  const prefs = {
    partition: 'persist:orca-browser',
    preload: '/tmp/untrusted-preload.js',
    additionalArguments: ['--orca-browser-client-host-id=privileged'],
    nodeIntegration: true,
    sandbox: false
  }
  try {
    const event = {
      preventDefault: () => {
        throw new Error('Blank guest denied')
      }
    }
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the attach policy can only prevent this event.
    policy.willAttach(event as Electron.Event, prefs, params)
    expect(params.preload).toBeUndefined()
    expect(prefs).toMatchObject({
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: expect.stringMatching(/browser-guest-preload\.js$/)
    })
    expect(prefs.additionalArguments).not.toContain('--orca-browser-client-host-id=privileged')
  } finally {
    webContents.emit('destroyed')
  }
})
