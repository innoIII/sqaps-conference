import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { SiteContentProvider } from "@/components/conference/SiteContentProvider";
import { getAllContent } from "@/lib/site-content-server";

// Cairo is the site's only typeface. next/font self-hosts it (no request to
// Google at runtime) and serves the variable font, so every weight is covered.
const cairo = Cairo({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-cairo-next",
});

const SITE_URL = "https://sqaps-conference.vercel.app";
// Neutral on purpose: the event changes (conference, forum…) without a code
// change. The tab title follows the event's content once the page loads
// (DocumentTitle in SiteContentProvider).
const TITLE = "نظام إدارة الجلسات | أكاديمية السلطان قابوس لعلوم الشرطة";
const DESCRIPTION =
  "نظام إدارة الجلسات لفعاليات أكاديمية السلطان قابوس لعلوم الشرطة: المحاور والجلسات والمتحدثون والبرنامج ودليل القاعات.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["أكاديمية السلطان قابوس لعلوم الشرطة", "نظام إدارة الجلسات", "نزوى", "عمان", "علوم الشرطة"],
  authors: [{ name: "أكاديمية السلطان قابوس لعلوم الشرطة" }],
  // Share card (WhatsApp / X / LinkedIn …). The image is app/opengraph-image.jpg.
  openGraph: {
    type: "website",
    locale: "ar_OM",
    url: SITE_URL,
    siteName: "نظام إدارة الجلسات",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1B3D",
  colorScheme: "light",
};

// Pages are rebuilt with the saved site content at most once a minute (one
// database read per minute, whatever the traffic), so they open on the
// current event's texts instead of flashing the built-in defaults.
export const revalidate = 60;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Falls back to the built-in defaults when the database is unreachable.
  const initialContent = await getAllContent();
  return (
    <html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning>
      <body className="font-cairo antialiased bg-background text-foreground">
        <SiteContentProvider initialContent={initialContent}>{children}</SiteContentProvider>
        <Toaster />
      </body>
    </html>
  );
}
