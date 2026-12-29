import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";

// TODO: 検証用にドメイン制限を無効化中。本番運用に戻す際は有効化する。
// 元の実装: 大学ドメイン（@planet/@st.kanazawa-it.ac.jp）または ARROW_EMAILS に含まれるメールのみ許可
const checkDomain = (_email: string) => true;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ profile, user, account }) {
      const email = profile?.email;
      if (!email || !checkDomain(email)) return false;
      if (profile && account?.provider === "microsoft-entra-id") {
        // 名前と表示名の処理
        const { given_name, family_name } = profile as { given_name?: string; family_name?: string };
        user.name = given_name && family_name ? `${family_name} ${given_name}` : profile.name;
        user.displayName = profile.name ?? "";
      }

      return true;
    },
  },
});
