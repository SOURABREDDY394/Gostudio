import { NextRequest, NextResponse } from "next/server";

/**
 * Optional demo passcode gate. The deployed app spends the owner's fal
 * credits, so public links should not be open. Set DEMO_PASSCODE in the
 * environment; visitors pass ?passcode=... once and get a cookie.
 * Unset DEMO_PASSCODE disables the gate (local development).
 */
export function middleware(req: NextRequest) {
  const passcode = process.env.DEMO_PASSCODE;
  if (!passcode) return NextResponse.next();

  const provided =
    req.nextUrl.searchParams.get("passcode") ?? req.cookies.get("demo-passcode")?.value;
  if (provided === passcode) {
    const res = NextResponse.next();
    res.cookies.set("demo-passcode", passcode, { httpOnly: true, sameSite: "lax" });
    return res;
  }
  return new NextResponse("Passcode required. Append ?passcode=... to the URL.", {
    status: 401,
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
