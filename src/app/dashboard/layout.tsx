"use client"

import { RedirectToSignUp, SignedIn } from "@daveyplate/better-auth-ui"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default function ProtectedPage({
    children
}: {
    children: React.ReactNode
}) {
    return (
        <>
            <RedirectToSignUp />
            <SignedIn>
                <SidebarProvider defaultOpen={false}>
                    <AppSidebar />
                    <SidebarInset>
                        <div className="@container">
                            <div className="overflow-hidden">
                                <div className="container mx-auto p-6 lg:px-10 lg:py-8">
                                    {children}
                                </div>
                            </div>
                        </div>
                    </SidebarInset>
                </SidebarProvider>
            </SignedIn>
        </>
    )
}
