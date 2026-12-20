import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

const API_SERVER_URL = (
  process.env.PLANOKA_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://planoka-api.vercel.app"
).replace(/\/+$/, "");

const PUBLIC_NO_AUTH_PATHS = new Set(["categories", "feed/top"]);
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function requiresAuthentication(method: string, path: string[]): boolean {
  const route = path.join("/");

  if (method === "GET") {
    if (
      route === "categories" ||
      route === "feed/top" ||
      route === "search" ||
      route === "notifications/vapid-public-key"
    ) {
      return false;
    }

    if (route === "plans" || route.startsWith("plans/")) {
      return false;
    }

    if (path[0] === "users" && path.length === 2 && path[1] !== "me") {
      return false;
    }

    return true;
  }

  return true;
}

function isSameOrigin(req: NextRequest): boolean {
  const expectedOrigin = req.nextUrl.origin;
  const origin = req.headers.get("origin");
  if (origin) return origin === expectedOrigin;
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  return false;
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (STATE_CHANGING_METHODS.has(req.method) && !isSameOrigin(req)) {
    return NextResponse.json({ message: "Origine de requête non autorisée." }, { status: 403 });
  }

  const { path } = await context.params;
  const cleanPath = path.map((segment) => encodeURIComponent(segment)).join("/");
  const targetUrl = `${API_SERVER_URL}/api/${cleanPath}${req.nextUrl.search}`;

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }
  const accept = req.headers.get("accept");
  if (accept) {
    headers.set("Accept", accept);
  }

  const rawPath = path.join("/");
  const authenticationRequired = requiresAuthentication(req.method, path);
  if (!PUBLIC_NO_AUTH_PATHS.has(rawPath)) {
    let token: string | null = null;
    try {
      const { getToken } = await auth();
      token = await getToken();
    } catch (error) {
      console.error("[API proxy] Clerk authentication failed:", error);
      if (authenticationRequired) {
        return NextResponse.json(
          { message: "Impossible de vérifier la session. Réessayez ou reconnectez-vous." },
          { status: 503 },
        );
      }
    }

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    } else if (authenticationRequired) {
      return NextResponse.json(
        { message: "Connexion requise ou session expirée. Veuillez vous reconnecter." },
        { status: 401 },
      );
    }
  }

  const hasBody = !["GET", "HEAD"].includes(req.method);
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { message: "Impossible de joindre le serveur Planoka API." },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get("content-type");
  if (upstreamType) {
    responseHeaders.set("Content-Type", upstreamType);
  }
  const feedSessionId = upstream.headers.get("x-feed-session-id");
  if (feedSessionId) {
    responseHeaders.set("X-Feed-Session-Id", feedSessionId);
  }
  responseHeaders.set("Cache-Control", "no-store");

  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204, headers: responseHeaders });
  }

  const responseBody = await upstream.arrayBuffer();
  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
