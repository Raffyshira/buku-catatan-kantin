import type { Metadata } from "next"
import { Archivo_Black, Space_Grotesk } from "next/font/google"

import { Session } from "@/components/session"
import "./globals.css"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Buku Catatan Kantin",
  applicationName: "Buku Catatan Kantin",
  appleWebApp: {
    title: "Buku Kantin",
    capable: true,
  },
}

const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-head",
  display: "swap",
})

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={cn(archivoBlack.variable, spaceGrotesk.variable)}
    >
      <body>
        <Session>{children}</Session>
      </body>
    </html>
  )
}
