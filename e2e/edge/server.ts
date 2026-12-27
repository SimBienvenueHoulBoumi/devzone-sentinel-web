// Relais d'entrée des tests de bout en bout : joue le rôle de l'ingress et d'oauth2-proxy devant la console.
// - /api/* va au faux serveur sentinel (ou à la sentinelle réelle, API_PORT), le reste à l'interface (serveur standalone, comme l'image) ;
// - l'en-tête des groupes vient du cookie e2e-groups (posé par le test, comme le SSO pose sa session) ;
//   un en-tête envoyé par le navigateur est retiré, comme le fait oauth2-proxy ;
// - les réponses sont relayées en flux, sans tampon : le flux d'événements en direct passe.
import { createServer, request, type IncomingMessage } from "node:http";

const PORT = Number(process.env.EDGE_PORT ?? 3300);
const WEB = { host: "127.0.0.1", port: Number(process.env.WEB_PORT ?? 3200) };
// API_PORT vise la sentinelle réelle (tests de contrat) ; par défaut, le faux serveur.
const API = {
  host: "127.0.0.1",
  port: Number(process.env.API_PORT ?? process.env.MOCK_API_PORT ?? 4010),
};
const GROUPS_HEADER = "x-auth-request-groups";
const COOKIE = "e2e-groups";

function groupsFromCookie(req: IncomingMessage): string | undefined {
  const cookies = req.headers.cookie?.split(";") ?? [];
  for (const cookie of cookies) {
    const [name, ...value] = cookie.trim().split("=");
    if (name === COOKIE) return decodeURIComponent(value.join("="));
  }
  return undefined;
}

const server = createServer((req, res) => {
  const target = req.url?.startsWith("/api/") ? API : WEB;
  const headers = { ...req.headers };
  delete headers[GROUPS_HEADER];
  const groups = groupsFromCookie(req);
  if (groups) headers[GROUPS_HEADER] = groups;

  const upstream = request(
    { ...target, path: req.url, method: req.method, headers },
    (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  upstream.on("error", (error) => {
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end(`edge: upstream error: ${error.message}`);
  });
  req.pipe(upstream);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`e2e edge on http://127.0.0.1:${PORT}`);
});
