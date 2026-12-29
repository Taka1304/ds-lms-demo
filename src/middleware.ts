import { authConfig } from "@/lib/auth.config";
import NextAuth from "next-auth";
import { NextResponse } from "next/server";

const adminPages = ["/admin", "/manage"];

const { auth } = NextAuth(authConfig);

export default auth(async (req) => {
  if (!req.auth) {
    const signInUrl = new URL("/auth/signin", req.url);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.href);
    return NextResponse.redirect(signInUrl);
  }
  if (adminPages.some((url) => req.nextUrl.pathname.startsWith(url)) && req.auth.user.role === "USER") {
    return NextResponse.redirect(new URL("/auth/forbidden", req.url));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/students/:path*", "/manage/:path*", "/auth/newUser"],
};
