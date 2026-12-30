import Nav from "@/components/Nav";
import ProfileFrame from "@/components/ProfileFrame";
import { getSession, isAdmin } from "@/lib/auth";
import { profileTabs } from "@/lib/profileTabs";

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Manjusaka, Willy's own flared serif. It only has one weight, so it claims them all: otherwise browsers fake a
// bold by smearing it. Mini apps with their own look (Wardrobe, SAT) set their own fonts.
const manjusaka = localFont({
  src: "./fonts/Manjusaka.woff2",
  weight: "100 900",
  variable: "--font-manjusaka",
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  title: "willy.work",
  description: "Will's blog, projects and calendar",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  return (
    <html
      lang="en" suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${manjusaka.variable} h-full antialiased`}
    >
    <head>
      <script dangerouslySetInnerHTML={{__html: `
        try {
          const darkMode = localStorage.getItem("darkMode");
          if (darkMode === "true") {
              document.documentElement.classList.add("dark");
          }          
      } catch (e) {}
        `}} />
    </head>
      <body className="min-h-full flex flex-col">
        <Nav />
        <ProfileFrame tabs={session && profileTabs(isAdmin(session.user))}>{children}</ProfileFrame>
      </body>

    </html>
  );
}
