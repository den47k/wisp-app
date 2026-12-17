import type { LinkResult } from "@/features/auth/utils/oauth";
import { ConnectedAccounts } from "./ConnectedAccounts";
import { Sessions } from "./Sessions";

export const SignInTab = ({ linkResult }: { linkResult: LinkResult | null }) => (
  <div>
    <h3 className="wh-settings-h">Sign-in</h3>
    <ConnectedAccounts linkResult={linkResult} />
    <Sessions />
  </div>
);
