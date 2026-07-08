import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QuoteFlow — Вдохновляющие цитаты каждый день",
  description:
    "Получайте вдохновляющие цитаты каждый день через Telegram-бот и на сайте. 8 категорий, избранное, заметки и персональные настройки.",
  keywords: [
    "цитаты",
    "вдохновение",
    "Telegram бот",
    "мотивация",
    "философия",
    "QuoteFlow",
  ],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "QuoteFlow — Вдохновляющие цитаты каждый день",
    description:
      "Получайте вдохновляющие цитаты каждый день. Telegram-бот + веб-платформа.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}