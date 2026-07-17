import { RiGithubFill } from "@remixicon/react"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { features } from "@/config/features"
import { site } from "@/config/site"

export const HeroSection = () => {
    return (
        <section className="mx-auto w-full max-w-6xl px-6 lg:px-8">
            <div className="mx-auto flex max-w-3xl flex-col items-center gap-8 py-24 text-center xl:py-32">
                <Badge variant="outline" className="rounded-2xl py-2 text-sm">
                    <span className="mr-2 text-primary">
                        <Badge>New</Badge>
                    </span>
                    <span> Launch your Saas app now! </span>
                </Badge>

                <h1 className="font-bold text-4xl md:text-5xl lg:text-6xl">
                    Experience the
                    <span className="bg-gradient-to-r from-[#7033ff] to-primary bg-clip-text px-2 text-transparent">
                        YarahProyect
                    </span>
                    Starter
                </h1>

                <p className="max-w-xl text-lg text-muted-foreground leading-relaxed lg:text-xl">
                    A complete SaaS starter with authentication, beautiful UI
                    components, and everything you need to launch your platform
                    quickly and efficiently.
                </p>

                <div className="flex flex-col items-center gap-4 sm:flex-row">
                    {features.surfaces.app && (
                        <Button
                            asChild
                            size="lg"
                            className="group/arrow rounded-full"
                        >
                            <Link href="/auth/sign-up">
                                Get Started
                                <ArrowRight className="ml-2 size-5 transition-transform group-hover/arrow:translate-x-1" />
                            </Link>
                        </Button>
                    )}

                    <Button
                        asChild
                        variant="outline"
                        size="lg"
                        className="rounded-full"
                    >
                        <Link
                            href={site.links.github}
                            target="_blank"
                            className="flex items-center gap-2"
                        >
                            <RiGithubFill className="size-5 fill-foreground" />
                            GitHub repository
                        </Link>
                    </Button>
                </div>
            </div>
        </section>
    )
}
