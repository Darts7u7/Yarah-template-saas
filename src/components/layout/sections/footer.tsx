import { Mail } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import GithubIcon from "@/components/icons/github-icon"
import LinkedInIcon from "@/components/icons/linkedin-icon"
import XIcon from "@/components/icons/x-icon"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { paymentsEnabled } from "@/config/features"
import { site } from "@/config/site"

interface FooterLinkProps {
    href: string
    label: string
    icon?: React.ReactNode
    external?: boolean
}

// Solo enlaces a secciones que existen en la landing
const footerLinks: FooterLinkProps[] = [
    { href: "#features", label: "Features" },
    { href: "#testimonials", label: "Testimonials" },
    { href: "#pricing", label: "Pricing" },
    { href: "#contact", label: "Contact" },
    { href: "#faq", label: "FAQ" }
].filter((link) => paymentsEnabled || link.href !== "#pricing")

const socialLinks: FooterLinkProps[] = [
    {
        href: site.links.github,
        label: "GitHub",
        icon: <GithubIcon className="size-5 fill-foreground" />,
        external: true
    },
    {
        href: site.links.twitter,
        label: "Twitter",
        icon: <XIcon className="size-5 fill-foreground" />,
        external: true
    },
    {
        href: "https://linkedin.com",
        label: "LinkedIn",
        icon: <LinkedInIcon className="size-5 fill-foreground" />,
        external: true
    },
    {
        href: `mailto:${site.mailSupport}`,
        label: "Email",
        icon: <Mail className="size-5" />
    }
]

export const FooterSection = () => {
    return (
        <footer id="footer" className="border-border/60 border-t">
            <div className="mx-auto w-full max-w-6xl px-6 lg:px-8">
                <div className="py-12 lg:py-16">
                    <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
                        {/* Brand */}
                        <div className="max-w-sm">
                            <Link
                                href="/"
                                className="mb-4 flex items-center gap-2 font-bold"
                            >
                                <Image
                                    src={site.logo}
                                    alt={site.name}
                                    width={28}
                                    height={28}
                                />
                                <span className="font-bold text-lg">
                                    {site.name}
                                </span>
                            </Link>
                            <p className="mb-6 text-muted-foreground text-sm leading-relaxed">
                                Build and scale your SaaS faster with our
                                Starter Kit. From authentication to payments,
                                we've got you covered.
                            </p>

                            <div className="flex gap-1">
                                {socialLinks.map((social) => (
                                    <Button
                                        key={social.label}
                                        asChild
                                        variant="ghost"
                                        size="sm"
                                        className="p-2 hover:bg-accent/50"
                                    >
                                        <Link
                                            href={social.href}
                                            target={
                                                social.external
                                                    ? "_blank"
                                                    : undefined
                                            }
                                            rel={
                                                social.external
                                                    ? "noopener noreferrer"
                                                    : undefined
                                            }
                                            aria-label={social.label}
                                        >
                                            {social.icon}
                                        </Link>
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Links */}
                        <nav className="flex flex-wrap gap-x-8 gap-y-3">
                            {footerLinks.map((link) => (
                                <Link
                                    key={link.label}
                                    href={link.href}
                                    className="text-muted-foreground text-sm transition-colors hover:text-foreground"
                                >
                                    {link.label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    <Separator className="my-8 bg-border/50" />

                    <div className="flex flex-col items-center justify-center gap-4 text-muted-foreground text-sm">
                        <p>&copy; 2025 {site.name}. All rights reserved.</p>
                    </div>
                </div>
            </div>
        </footer>
    )
}
