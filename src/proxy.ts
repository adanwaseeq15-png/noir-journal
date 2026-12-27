import { NextRequest, NextResponse } from "next/server";

/**
 * Central gate for page loads: without a session cookie there is nothing
 * to render but the login wall. Only full document navigations are
 * redirected here — client-side (RSC / prefetch) requests pass through
 * and are guarded by the pages themselves (requireUser), because
 * redirecting an RSC request poisons the client router's cache and
 * bounces a freshly logged-in user back to /login.
 * This is a presence check only; the session is validated server-side
 * on every page and API route.
 */
export function proxy(req: NextRequest) {
  const mode = req.headers.get("sec-fetch-mode");
  const isDocumentLoad = mode === null || mode === "navigate";
  if (!isDocumentLoad) return NextResponse.next();
  if (!req.cookies.get("noir_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!login|signup|api|_next/static|_next/image|icon.svg|favicon.ico|wallpaper.svg|bg/).*)",
  ],
};
