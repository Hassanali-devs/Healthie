import http from 'node:http';
import { URL } from 'node:url';

const TARGET = new URL(process.env.EXPO_URL ?? 'http://127.0.0.1:8081');
const PORT = Number(process.env.PROXY_PORT ?? 8090);

const ISOLATION_HEADERS = {
  'cross-origin-embedder-policy': 'credentialless',
  'cross-origin-opener-policy': 'same-origin',
};

function withIsolation(headers) {
  return { ...headers, ...ISOLATION_HEADERS };
}

const server = http.createServer((req, res) => {
  const options = {
    hostname: TARGET.hostname,
    port: TARGET.port,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: TARGET.host },
  };

  const upstream = http.request(options, (up) => {
    res.writeHead(up.statusCode ?? 502, withIsolation(up.headers));
    up.pipe(res);
  });

  upstream.on('error', (err) => {
    console.error('proxy error', err.message);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain', ...ISOLATION_HEADERS });
      res.end('Bad gateway');
    }
  });

  req.pipe(upstream);
});

server.on('upgrade', (req, socket, head) => {
  const options = {
    hostname: TARGET.hostname,
    port: TARGET.port,
    path: req.url,
    method: 'GET',
    headers: { ...req.headers, host: TARGET.host },
  };

  const upstream = http.request(options);
  upstream.on('upgrade', (upRes, upSocket, upHead) => {
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\n` +
        Object.entries(withIsolation(upRes.headers))
          .flatMap(([k, v]) => {
            if (v == null) return [];
            const values = Array.isArray(v) ? v : [v];
            return values.map((value) => `${k}: ${value}\r\n`);
          })
          .join('') +
        '\r\n',
    );
    if (upHead?.length) socket.write(upHead);
    upSocket.pipe(socket);
    socket.pipe(upSocket);
  });
  upstream.on('error', () => socket.destroy());
  upstream.end();
  if (head?.length) upstream.write(head);
});

server.listen(PORT, () => {
  console.log(`FORMIQ web proxy http://localhost:${PORT} -> ${TARGET.origin}`);
});
