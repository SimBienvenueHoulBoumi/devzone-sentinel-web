import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import "../globals.css";
import { Loading } from "@/components/common";
import { ToastProvider } from "@/components/ui";
import { ConsoleFallback } from "@/app/console-frame";
import { RequestConsoleFrame } from "@/app/request-console-frame";
import { createTranslator, isLocale, LOCALES, resolveLocale } from "@/i18n";
import { I18nProvider } from "@/i18n/provider";

// Police unique de l'interface, auto-hébergée au build : aucune requête externe à l'exécution.
// Pourquoi variable CSS : le jeton --font-sans du thème la référence, sans classe répétée partout.
const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

// Une coque statique par langue : la langue vient de la route interne posée par le proxy, jamais de la requête.
// Toute autre valeur de langue répond 404 : la mise en page vérifie la langue (cacheComponents interdit dynamicParams).

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { t } = createTranslator(resolveLocale((await params).locale));
  return {
    title: { default: "devzone", template: "%s · devzone" },
    description: t("meta.description"),
  };
}

// Mise en page commune : langue de la page, police, console (barre haute, navigation, contenu) ou écran de connexion du cluster.
// Pourquoi ToastProvider ici : les notifications doivent survivre aux changements de page.
// Pourquoi I18nProvider au plus haut : notifications, fenêtres et alertes lisent la même langue que la page.
export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  return (
    <html lang={locale} className={plex.variable}>
      <body className="bg-mist text-graphite min-h-screen font-sans text-base antialiased">
        <I18nProvider locale={locale}>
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
        </I18nProvider>
      </body>
    </html>
  );
}
