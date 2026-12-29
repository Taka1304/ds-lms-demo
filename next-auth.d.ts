import type { $Enums } from "@prisma/client";
import type { DefaultSession, DefaultUser } from "next-auth";

declare module "next-auth" {
  interface User extends DefaultUser {
    role: $Enums.SystemRole;
    displayName?: string;
  }

  interface Session extends DefaultSession {
    user: {
      id: string;
      role: $Enums.SystemRole;
      displayName: string;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: $Enums.SystemRole;
    displayName: string;
  }
}
