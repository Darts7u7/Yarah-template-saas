"use client"

import { AuthUIProvider } from "@daveyplate/better-auth-ui"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ThemeProvider } from "next-themes"
import type { ReactNode } from "react"
import NextTopLoader from "nextjs-toploader"
import { Toaster } from "sonner"
import { authClient } from "@/lib/auth-client"
import { useUploadThing } from "@/lib/uploadthing"

export function Providers({ children }: { children: ReactNode }) {
    const router = useRouter()
    const { startUpload } = useUploadThing("avatarUploader")

    return (
        <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            disableTransitionOnChange
        >
            <AuthUIProvider
                authClient={authClient}
                navigate={router.push}
                replace={router.replace}
                apiKey={true}
                onSessionChange={() => {
                    router.refresh()
                }}
                account={{
                    basePath: "/dashboard"
                }}
                social={{
                    providers: ["github", "google", "twitter"]
                }}
                avatar={{
                    upload: async (file: File) => {
                        const uploadRes = await startUpload([file])
                        if (!uploadRes?.[0]) throw new Error("Upload failed")
                        return uploadRes[0].ufsUrl
                    }
                }}
                organization={{
                    // Vistas de la org activa (settings/members) bajo el dashboard
                    basePath: "/dashboard/organization",
                    logo: {
                        upload: async (file: File) => {
                            const uploadRes = await startUpload([file])
                            if (!uploadRes?.[0])
                                throw new Error("Upload failed")
                            return uploadRes[0].ufsUrl
                        }
                    }
                }}
                Link={Link}
            >
                <NextTopLoader color="var(--primary)" showSpinner={false} />
                {children}
                <Toaster />
            </AuthUIProvider>
        </ThemeProvider>
    )
}
