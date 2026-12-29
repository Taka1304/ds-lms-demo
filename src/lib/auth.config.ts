import type { NextAuthConfig } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { env } from "./env";

/**
 * Edge Runtime（middleware）でも使える認証設定。
 * Prisma Adapter など Node.js 専用のものは `auth.ts` 側で追加する。
 */
export const authConfig = {
  providers: [
    MicrosoftEntraID({
      clientId: env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: `https://login.microsoftonline.com/${env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/v2.0`,
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.email = user.email;
        token.id = user.id as string;
        token.role = user.role;
        token.picture = user.image;
        token.displayName = user.displayName || "";
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        // pnpm では @auth/core が直接解決できず JWT 型を拡張できないためキャストする
        session.user.id = token.id as string;
        session.user.role = token.role as typeof session.user.role;
        session.user.displayName = token.displayName as string;
        session.user.image = token.picture;
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth/signin",
  },
} satisfies NextAuthConfig;
