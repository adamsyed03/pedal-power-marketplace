import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import { readFile } from 'node:fs/promises'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id: string) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

function staticSeoPages(): Plugin {
  return {
    name: 'static-seo-pages',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = request.url?.split('?')[0]
        if (!pathname) return next()
        // Uzbrdo daily game and the pretplata landing page: served without a trailing-slash redirect, matching vercel.json
        const standalonePage = /^\/(uzbrdo|pretplata)\/?$/.exec(pathname)?.[1]
        if (standalonePage) {
          try {
            const html = await readFile(path.resolve(__dirname, `public/${standalonePage}/index.html`), 'utf8')
            response.statusCode = 200
            response.setHeader('Content-Type', 'text/html; charset=utf-8')
            response.end(html)
          } catch (error) {
            next(error)
          }
          return
        }
        const productPage = /^\/products\/(?:core|cargo|glide)\/?$/.test(pathname)
        const staticPage = productPage || /^\/(?:oprema|o-nama|electric-bikes|prethodni-modeli|vodici(?:\/[a-z0-9-]+)?|elektricni-bicikli(?:\/(?:core|cargo|glide|beograd|novi-sad|nis|kragujevac))?)\/?$/.test(pathname)
        if (!staticPage) return next()
        if (!pathname.endsWith('/')) {
          response.statusCode = 308
          response.setHeader('Location', `${pathname}/`)
          response.end()
          return
        }
        try {
          const htmlPath = productPage ? `.${pathname}index.html` : `public${pathname}index.html`
          const html = await readFile(path.resolve(__dirname, htmlPath), 'utf8')
          const responseHtml = productPage ? await server.transformIndexHtml(pathname, html) : html
          response.statusCode = 200
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(responseHtml)
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

// Plain Vite does not execute Vercel functions. This middleware is deliberately
// scoped to the read-only admin routes so local CRM previews behave like
// deployment without involving checkout or payment endpoints.
function adminOrdersDevApi(): Plugin {
  return {
    name: 'admin-orders-dev-api',
    apply: 'serve',
    configureServer(server) {
      const handleAdminRequest = (moduleId: string, query?: Record<string, string>): Connect.NextHandleFunction => async (request, response) => {
        if (query) Object.assign(request, { query })
        const { default: handler } = await server.ssrLoadModule(moduleId)
        const apiResponse = {
          setHeader(name: string, value: string) {
            response.setHeader(name, value)
            return apiResponse
          },
          status(code: number) {
            response.statusCode = code
            return apiResponse
          },
          json(payload: unknown) {
            if (!response.hasHeader('Content-Type')) response.setHeader('Content-Type', 'application/json; charset=utf-8')
            response.end(JSON.stringify(payload))
            return apiResponse
          },
        }
        await handler(request, apiResponse)
      }
      server.middlewares.use('/api/admin/orders', handleAdminRequest('/api/admin/orders.ts'))
      server.middlewares.use('/api/admin/uzbrdo-stats', handleAdminRequest('/api/uzbrdo.ts', { action: 'stats' }))
    },
  }
}

// Keep the direct-send contact form functional in the normal Vite preview.
// Production uses the same handler as a Vercel function.
function contactDevApi(): Plugin {
  return {
    name: 'contact-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/contact', async (request, response) => {
        try {
          if (request.method === 'POST') {
            const chunks: Buffer[] = []
            for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
            ;(request as typeof request & { body?: string }).body = Buffer.concat(chunks).toString('utf8')
          }
          const { default: handler } = await server.ssrLoadModule('/api/contact.ts')
          const apiResponse = {
            setHeader(name: string, value: string) {
              response.setHeader(name, value)
              return apiResponse
            },
            status(code: number) {
              response.statusCode = code
              return apiResponse
            },
            json(payload: unknown) {
              if (!response.hasHeader('Content-Type')) response.setHeader('Content-Type', 'application/json; charset=utf-8')
              response.end(JSON.stringify(payload))
              return apiResponse
            },
          }
          await handler(request, apiResponse)
        } catch {
          response.statusCode = 500
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(JSON.stringify({ error: 'Poruku trenutno nije moguće poslati. Pokušajte ponovo.' }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, process.cwd(), '')
  process.env.SUPABASE_URL ||= serverEnv.SUPABASE_URL
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= serverEnv.SUPABASE_SERVICE_ROLE_KEY
  for (const name of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM']) {
    process.env[name] ||= serverEnv[name]
  }

  return {
    plugins: [
      figmaAssetResolver(),
      staticSeoPages(),
      adminOrdersDevApi(),
      contactDevApi(),
      // The React and Tailwind plugins are both required for Make, even if
      // Tailwind is not being actively used; do not remove them.
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        // Alias @ to the src directory
        '@': path.resolve(__dirname, './src'),
      },
    },

    // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
    assetsInclude: ['**/*.svg', '**/*.csv'],

    build: {
      rollupOptions: {
        input: {
          home: path.resolve(__dirname, 'index.html'),
          'products/cargo': path.resolve(__dirname, 'products/cargo/index.html'),
          'products/core': path.resolve(__dirname, 'products/core/index.html'),
          'products/glide': path.resolve(__dirname, 'products/glide/index.html'),
        },
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom'],
            'motion': ['motion/react'],
          },
        },
      },
    },
  }
})
