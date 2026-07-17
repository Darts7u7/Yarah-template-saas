const site_url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

export const site = {
    name: "YarahProyect",
    description:
        "A modern SaaS starter built with Next.js, Drizzle, and Better Auth",
    url: site_url,
    ogImage: `${site_url}/og.jpg`,
    logo: "/logo.svg",
    mailSupport: "hello@domain.com", // Support email address
    mailFrom: process.env.MAIL_FROM || "noreply@domain.com", // Transactional email address
    // Redes y repositorio del proyecto — reemplaza con los tuyos.
    // La navbar y el footer leen estos valores; cámbialos solo aquí.
    links: {
        twitter: "https://x.com/yarahproyect",
        github: "https://github.com/Darts7u7/Yarah-template-saas",
        linkedin: "https://www.linkedin.com/company/yarahproyect"
    }
} as const
