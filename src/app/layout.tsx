import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import "./globals.css";
import { Loading } from "@/components/common";
import { ToastProvider } from "@/components/ui";
import { ConsoleFallback, ConsoleFrame } from "@/app/console-frame";
import { getAccess, type Access } from "@/services/access.service";
import type { PlatformStatus } from "@/models";
import {
  getPlatformStatus,
  UNKNOWN_PLATFORM_STATUS,
} from "@/services/platform-status.service";

// Police unique de l'interface, auto-hébergée au build : aucune requête externe à l'exécution.
// Pourquoi variable CSS : le jeton --font-sans du thème la référence, sans classe répétée partout.
const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "devzone", template: "%s · devzone" },
  description: "La console de votre plateforme devzone.",
};

// Droits sans aucun privilège : repli utilisé quand l'API des droits est indisponible.
const NO_ACCESS: Access = { canPortal: false, canSupervise: false };

// Lit les droits sans jamais faire planter la mise en page.
// Pourquoi unstable_rethrow : headers() lève une erreur interne de Next pendant le rendu, à ne pas avaler.
async function loadAccess(): Promise<Access> {
  try {
    return await getAccess();
  } catch (error) {
    unstable_rethrow(error);
    // Journalise sans détail sensible : seul le message d'erreur est écrit, jamais les en-têtes.
    console.error(
      "Lecture des droits impossible, navigation réduite :",
      error instanceof Error ? error.message : "erreur inconnue",
    );
    return NO_ACCESS;
  }
}

// Lit l'état global de la plateforme ; en cas d'échec inattendu, la pastille reste masquée.
// Pourquoi unstable_rethrow : même garde-fou que pour les droits, les erreurs internes de Next remontent.
async function loadPlatformStatus(): Promise<PlatformStatus> {
  try {
    return await getPlatformStatus();
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      "Lecture de l'état de la plateforme impossible :",
      error instanceof Error ? error.message : "erreur inconnue",
    );
    return UNKNOWN_PLATFORM_STATUS;
  }
}

// Coque lue à la requête : droits et état global sont récupérés en parallèle, puis passés à la console.
// Pourquoi une frontière Suspense distincte : la coque n'empêche pas le shell statique de se rendre au build.
async function RequestConsoleFrame({ children }: { children: ReactNode }) {
  const [access, platformStatus] = await Promise.all([
    loadAccess(),
    loadPlatformStatus(),
  ]);
  return (
    <ConsoleFrame access={access} platformStatus={platformStatus}>
      {children}
    </ConsoleFrame>
  );
}

// Mise en page commune : langue française, police, console (barre haute, navigation, contenu).
// Pourquoi ToastProvider ici : les notifications doivent survivre aux changements de page.
export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="fr" className={plex.variable}>
      <body className="bg-mist text-graphite min-h-screen font-sans text-base antialiased">
        <ToastProvider>
          <Suspense
            fallback={
              <ConsoleFallback>
                <Loading />
              </ConsoleFallback>
            }
          >
            <RequestConsoleFrame>{children}</RequestConsoleFrame>
          </Suspense>
        </ToastProvider>
      </body>
    </html>
  );
}
