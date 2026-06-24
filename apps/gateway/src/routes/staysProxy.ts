import { createProxyMiddleware } from 'http-proxy-middleware';
import type { ClientRequest } from 'http';
import type { RequestHandler } from 'express';
import { getStaysUrl } from '../config/services';

/**
 * Stays assessment API uses its own JWT auth (not platform SSO session).
 * Mount before the authenticated /api/v1 stack so login/listings work via Gateway :4000.
 */
export const staysProxy: RequestHandler = createProxyMiddleware({
  target: getStaysUrl(),
  changeOrigin: true,
  on: {
    proxyReq(proxyReq: ClientRequest, req: import('express').Request) {
      const body = (req as import('express').Request & { body?: unknown }).body;
      if (body !== undefined && body !== null && ['POST', 'PUT', 'PATCH'].includes(req.method || '')) {
        const bodyData = typeof body === 'string' ? body : JSON.stringify(body);
        const buf = Buffer.from(bodyData, 'utf8');
        proxyReq.setHeader('Content-Length', buf.length);
        proxyReq.write(buf);
      }
    },
    error(err: NodeJS.ErrnoException, req, res) {
      const msg =
        err.code === 'ECONNREFUSED'
          ? 'Stays API is not running (start stays-service on port 4013).'
          : err.message || err.code || String(err);
      console.error('Stays proxy error:', msg, req.method, req.url);
      (res as import('express').Response).status(502).json({
        error: 'Bad Gateway',
        message: msg,
      });
    },
  },
});
