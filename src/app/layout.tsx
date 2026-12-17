import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import "./globals.css";
import { Loading } from "@/components/common";
import { ToastProvider } from "@/components/ui";
import { ConsoleFallback } from "@/app/console-frame";
import { RequestConsoleFrame } from "@/app/request-console-frame";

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

// Mise en page commune : langue française, police, console (barre haute, navigation, contenu) ou écran de connexion du cluster.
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
