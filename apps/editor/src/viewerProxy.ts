import type { ProxyOptions } from 'vite'

/** Forward to the viewer. Used by both server.ts and vite.config.ts. */
export const viewerProxy = (target: string): ProxyOptions => ({
  target,
  changeOrigin: true,
  configure: (proxy) => {
    // When the viewer goes away in the middle of a response, the browser has to
    // hear about it: the editor's event stream reconnects only then.
    proxy.on('proxyRes', (proxyRes, _req, res) => {
      proxyRes.on('close', () => {
        if (!proxyRes.complete) res.destroy()
      })
    })
  },
})
