import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import "./globals.css";
import { Loading } from "@/components/common";
import { Header, Navigation } from "@/components/layout";
import { getAccess, type Access } from "@/services/access.service";

export const metadata: Metadata = {
  title: "devzone",
  description: "Portail et supervision de la plateforme devzone.",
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

// Navigation selon les droits, lus à la requête : rendue dans sa propre frontière Suspense.
async function AccessNavigation() {
  const access = await loadAccess();
  return <Navigation canSupervise={access.canSupervise} />;
}

// Mise en page commune : langue française, en-tête et navigation selon les droits, styles globaux.
// Pourquoi Suspense : les droits et les pages sont lus à la requête ; le shell statique reste rendu au build.
export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <Header>
          <Suspense fallback={<Navigation canSupervise={false} />}>
            <AccessNavigation />
          </Suspense>
        </Header>
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </body>
    </html>
  );
}
