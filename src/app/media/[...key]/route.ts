import { servePublicObject } from "@/server/storage/serve";

// Public media at /media/<content-hashed key> (§7.7, §20.2A). With the local storage driver
// the file is served from ./.storage/public with its explicit content type, `nosniff` and a
// one-year immutable cache; with R2 this redirects to the CDN. PRIVATE files are never
// reachable here: they are served only through short-lived signed URLs.

type Params = { params: Promise<{ key: string[] }> };

export async function GET(request: Request, { params }: Params): Promise<Response> {
  return servePublicObject(request, (await params).key);
}

export async function HEAD(request: Request, { params }: Params): Promise<Response> {
  return servePublicObject(request, (await params).key);
}
