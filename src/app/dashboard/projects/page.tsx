import type { Metadata } from "next"
import { RiDeleteBinLine } from "@remixicon/react"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import {
    createProject,
    deleteProject,
    listProjects
} from "@/lib/projects/actions"

export const metadata: Metadata = { title: "Projects" }

export default async function ProjectsPage() {
    const [activeOrg, projects] = await Promise.all([
        auth.api.getFullOrganization({ headers: await headers() }),
        listProjects()
    ])

    return (
        <div className="space-y-6">
            <PageHeader
                title="Projects"
                description={
                    activeOrg
                        ? `Projects in ${activeOrg.name}. Only members of this organization can see them.`
                        : "Select or create an organization to manage projects."
                }
            />

            <Card className="mx-auto max-w-3xl">
                <CardHeader>
                    <CardTitle>New project</CardTitle>
                    <CardDescription>
                        Created in the active organization
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action={createProject} className="flex gap-2">
                        <Input
                            name="name"
                            placeholder="Project name"
                            required
                            maxLength={100}
                        />
                        <Button type="submit">Create</Button>
                    </form>
                </CardContent>
            </Card>

            <Card className="mx-auto max-w-3xl">
                <CardHeader>
                    <CardTitle>Projects ({projects.length})</CardTitle>
                </CardHeader>
                <CardContent>
                    {projects.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                            No projects yet. Create the first one above.
                        </p>
                    ) : (
                        <ul className="space-y-2">
                            {projects.map((project) => (
                                <li
                                    key={project.id}
                                    className="flex items-center justify-between rounded-lg border bg-card p-3"
                                >
                                    <div>
                                        <p className="font-medium">
                                            {project.name}
                                        </p>
                                        <p className="text-muted-foreground text-xs">
                                            Created{" "}
                                            {project.createdAt.toLocaleDateString()}
                                        </p>
                                    </div>
                                    <form action={deleteProject}>
                                        <input
                                            type="hidden"
                                            name="id"
                                            value={project.id}
                                        />
                                        <Button
                                            type="submit"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`Delete ${project.name}`}
                                        >
                                            <RiDeleteBinLine className="size-4 text-muted-foreground" />
                                        </Button>
                                    </form>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
