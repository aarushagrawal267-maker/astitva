import { servePrivateObject } from "@/server/storage/serve";

// Signed delivery of PRIVATE files for the local storage driver (§7.7: 5-minute signed URLs,
// issued only after an authorization check by issuePrivateMediaUrl or a domain service).
// With R2, signed URLs point at the bucket directly and this route answers 404.

type Params = { params: Promise<{ key: string[] }> };

export async function GET(request: Request, { params }: Params): Promise<Response> {
  return servePrivateObject(request, (await params).key);
}

export async function HEAD(request: Request, { params }: Params): Promise<Response> {
  return servePrivateObject(request, (await params).key);
}
