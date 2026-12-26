const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const http = require('http');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const workspaceNodeModules = path.resolve(workspaceRoot, 'node_modules');

const config = getDefaultConfig(projectRoot);

// Hỗ trợ đầy đủ cấu trúc pnpm Monorepo (chia sẻ @crewlink/maritime-constants & @crewlink/shared-types)
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  workspaceNodeModules,
];

const ASSET_MIME_BY_EXT = {
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware, metroServer) => {
    const baseMiddleware = middleware;
    return (req, res, next) => {
      const reqUrl = req.url || '';

      // Same-origin dev/preview proxy tới Backend API (:4000) để tránh chặn CORS / Private Network Access
      if (reqUrl.startsWith('/api/v1') || reqUrl.startsWith('/socket.io')) {
        const apiPort = Number(process.env.API_PORT || 4000);
        const proxyHeaders = { ...req.headers, host: `127.0.0.1:${apiPort}` };
        const proxyReq = http.request(
          {
            hostname: '127.0.0.1',
            port: apiPort,
            path: reqUrl,
            method: req.method,
            headers: proxyHeaders,
          },
          (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res, { end: true });
          },
        );
        proxyReq.on('error', () => {
          if (!res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
          }
          res.end(JSON.stringify({ message: 'Không kết nối được máy chủ API cục bộ (:4000)' }));
        });
        req.pipe(proxyReq, { end: true });
        return;
      }

      // Cho phép phục vụ font/icon tĩnh của pnpm monorepo (node_modules ở thư mục gốc)
      if (reqUrl.startsWith('/assets/')) {
        try {
          const parsed = new URL(reqUrl, 'http://localhost');
          const unstablePath = parsed.searchParams.get('unstable_path');
          const relCandidate = unstablePath
            ? decodeURIComponent(unstablePath)
            : decodeURIComponent(parsed.pathname.replace(/^\/assets\//, ''));
          const resolvedAsset = path.resolve(projectRoot, relCandidate);
          if (
            resolvedAsset.startsWith(workspaceNodeModules + path.sep) &&
            fs.existsSync(resolvedAsset) &&
            fs.statSync(resolvedAsset).isFile()
          ) {
            const ext = path.extname(resolvedAsset).toLowerCase();
            const mime = ASSET_MIME_BY_EXT[ext] || 'application/octet-stream';
            res.writeHead(200, {
              'Content-Type': mime,
              'Cache-Control': 'public, max-age=31536000',
            });
            fs.createReadStream(resolvedAsset).pipe(res);
            return;
          }
        } catch {
          // Rơi về middleware mặc định của Metro nếu không khớp
        }
      }

      return baseMiddleware(req, res, next);
    };
  },
};

module.exports = config;
