import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import localFont from "next/font/local";
import { Suspense } from "react";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import Providers from "@/app/components/Providers";
import ToastFromParams from "@/app/components/ToastFromParams";

// Clash has no naira sign (₦). Plex draws only that: the latin-ext file holds U+20A6, and with
// preload off the browser fetches it only on pages that show an amount. All other text is Clash.
const plexSans = IBM_Plex_Sans({
  subsets: ["latin-ext"],
  weight: ["400", "600"],
  variable: "--font-sans",
  display: "swap",
  preload: false,
});

// The website's faces (Fontshare, ITF Free Font License), self-hosted
const clashDisplay = localFont({
  src: [
    { path: "./fonts/ClashDisplay-Medium.woff2", weight: "500" },
    { path: "./fonts/ClashDisplay-Semibold.woff2", weight: "600" },
    { path: "./fonts/ClashDisplay-Bold.woff2", weight: "700" },
  ],
  variable: "--font-clash-display",
  display: "swap",
});

const clashGrotesk = localFont({
  src: [
    { path: "./fonts/ClashGrotesk-Light.woff2", weight: "300" },
    { path: "./fonts/ClashGrotesk-Regular.woff2", weight: "400" },
    { path: "./fonts/ClashGrotesk-Medium.woff2", weight: "500" },
    { path: "./fonts/ClashGrotesk-Semibold.woff2", weight: "600" },
  ],
  variable: "--font-clash-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://luxaeonspaces.com"),
  title: {
    default: "Luxaeon Spaces | Interior Design Studio",
    template: "%s | Luxaeon Spaces",
  },
  description:
    "Luxury interior design, project management, and architectural styling for residential and commercial spaces.",
  alternates: {
    canonical: "https://luxaeonspaces.com",
  },
  openGraph: {
    title: "Luxaeon Spaces",
    description:
      "Luxury interior design, concept development, project coordination, and tailored lifestyle spaces.",
    url: "https://luxaeonspaces.com",
    siteName: "Luxaeon Spaces",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Luxaeon Spaces",
    description:
      "Luxury interior design, project planning, and refined spaces for modern living.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${clashDisplay.variable} ${clashGrotesk.variable}`}>
      <body className="font-sans antialiased">
        <Toaster position="top-center" toastOptions={{ duration: 4000 }} />
        <Suspense fallback={null}>
          <ToastFromParams />
        </Suspense>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}