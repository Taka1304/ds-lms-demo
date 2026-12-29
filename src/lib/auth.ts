import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import { env } from "./env";

// Check if the email is from the university
const checkDomain = (email: string) => {
  const arrowDomains = ["@planet.kanazawa-it.ac.jp", "@st.kanazawa-it.ac.jp"];
  const arrowEmails = env.ARROW_EMAILS.split(",");
  if (arrowEmails.includes(email)) {
    return true;
  }
  return arrowDomains.some((domain) => email.endsWith(domain));
};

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
