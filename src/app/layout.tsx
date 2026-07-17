import type { ReactNode } from "react"
import Script from "next/script"
import { Providers } from "./providers"
import "@/styles/globals.css"

export default function RootLayout({
    children
}: Readonly<{
    children: ReactNode
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body className="flex min-h-svh flex-col antialiased">
                <Providers>{children}</Providers>
                <Script
                    src="/seline.js"
                    data-token="24cc7b65ecf3469"
                    strategy="afterInteractive"
                />
            </body>
        </html>
    )
}
