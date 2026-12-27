import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { GoogleAnalytics } from "@next/third-parties/google";
import { PwaRegister } from "@/components/vault/pwa";
import { OfflineIndicator } from "@/components/vault/offline-indicator";

/* Black Notes typography: Atkinson Hyperlegible Mono + JetBrains Mono. */
const monoFont = Atkinson_Hyperlegible_Mono({
  variable: "--font-mono-base",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const mono2Font = JetBrains_Mono({
  variable: "--font-mono-2",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://xnocode.vercel.app"),
  title: "xnocode~",
  description:
    "Personal knowledge vault. Notes, essays, and ideas grown in Obsidian and published with a single command.",
  keywords: [
    "digital vault",
    "obsidian",
    "second brain",
    "notes",
    "zettelkasten",
    "knowledge graph",
  ],
  authors: [{ name: "xnocode" }],
  icons: {
    icon: "/icon.svg",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "xnocode",
  },
  manifest: "/manifest.webmanifest",
  alternates: {
    types: {
      "application/rss+xml": "/api/rss",
    },
  },
  openGraph: {
    title: "xnocode~",
    description: "Notes grown in Obsidian, published with a single command.",
    siteName: "xnocode",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "xnocode~",
    description: "Notes grown in Obsidian, published with a single command.",
  },
  verification: {
    google: "DGFnNHgwU1P5kvjfZqOX-Ac8UnDXpHewT6wDAUgm4Ns",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <head>
        {/* Deep-link boot veil — the page is static and always ships the home
            view; when a note/view link is opened directly (?p=, ?view=, ?tag=,
            ?q=), hide the app until the client router renders the right view,
            so home never flashes first. Safety-removed after 4s no matter what. */}
        <script
          id="vault-boot"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(location.pathname!=='/'||/[?&](p|view|tag|q)=[^&]/.test(location.search)){var c=document.documentElement.classList;c.add('vault-boot');setTimeout(function(){c.remove('vault-boot');},800);}}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "xnocode~",
              url: "https://xnocode.vercel.app",
              description:
                "A quiet corner of the internet for notes, essays, photos, and ideas.",
              author: {
                "@type": "Person",
                name: "Ridoy",
                url: "https://github.com/xnocode",
              },
            }),
          }}
        />
      </head>
      <body
        className={`${monoFont.variable} ${mono2Font.variable} antialiased bg-background text-foreground font-sans`}
      >
        {children}
        <Toaster />
        <PwaRegister />
        <OfflineIndicator />

        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
      </body>
    </html>
  );
}
