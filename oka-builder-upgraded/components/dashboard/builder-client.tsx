"use client"

import { useState, useRef, useEffect } from "react"
import type { Project } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sparkles,
  Loader2,
  Save,
  Globe,
  Trash2,
  ExternalLink,
  Eye,
  Zap,
} from "lucide-react"
import { toast } from "sonner"
import {
  saveProject,
  publishProject,
  deleteProject,
} from "@/app/dashboard/builder/actions"
import { useRouter } from "next/navigation"

const examples = [
  "A luxury real estate agency in Dubai with premium property listings",
  "A freelance photographer portfolio for weddings and events in Cairo",
  "A local gym & fitness studio offering personal training and classes",
  "A premium dental clinic focused on cosmetic dentistry and implants",
  "A SaaS analytics platform for e-commerce businesses",
  "A cloud kitchen offering authentic Middle Eastern cuisine delivery",
]

export function BuilderClient({
  initialProjects,
  credits,
}: {
  initialProjects: Project[]
  credits: number
}) {
  const router = useRouter()
  const [prompt, setPrompt] = useState("")
  const [projectName, setProjectName] = useState("")
  const [html, setHtml] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [previewProject, setPreviewProject] = useState<Project | null>(null)
  const [generationProgress, setGenerationProgress] = useState(0)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  // Update iframe srcDoc incrementally as HTML streams in
  useEffect(() => {
    if (iframeRef.current && cleanHtml) {
      iframeRef.current.srcdoc = cleanHtml
    }
  }, [html]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("Describe the website you want to build first.")
      return
    }
    if (credits <= 0) {
      toast.error("You're out of AI credits. Purchase more to continue.")
      return
    }
    setIsGenerating(true)
    setHtml("")
    setGenerationProgress(0)

    try {
      const res = await fetch("/api/generate-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      })

      if (!res.ok || !res.body) {
        const msg = await res.text()
        throw new Error(msg || "Generation failed")
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acc = ""

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        acc += decoder.decode(value, { stream: true })
        setHtml(acc)
        // Rough progress estimate based on typical HTML output size (~15KB)
        setGenerationProgress(Math.min(95, Math.floor((acc.length / 15000) * 100)))
      }

      setGenerationProgress(100)
      toast.success("Website generated! Save it to your projects below.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSave = async () => {
    if (!html) return
    setIsSaving(true)
    const result = await saveProject({ projectName, prompt, html: cleanHtml })
    setIsSaving(false)
    if (result.error) {
      toast.error(result.error)
      return
    }
    toast.success("Project saved successfully!")
    setHtml("")
    setPrompt("")
    setProjectName("")
    setGenerationProgress(0)
    router.refresh()
  }

  const handlePublish = async (id: string) => {
    const result = await publishProject(id)
    if (result.error) {
      toast.error(result.error)
      return
    }
    toast.success("Published! Live at: " + result.domain)
    router.refresh()
  }

  const handleDelete = async (id: string) => {
    const result = await deleteProject(id)
    if (result.error) {
      toast.error(result.error)
      return
    }
    toast.success("Project deleted")
    router.refresh()
  }

  // Strip markdown fences if the model accidentally adds them
  const cleanHtml = html
    .replace(/^```html\n?/i, "")
    .replace(/^```\n?/i, "")
    .replace(/```\s*$/i, "")
    .trim()

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Website Builder
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe your business and get a complete, professional landing page in seconds.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2">
          <Zap className="size-4 text-amber-500" />
          <span className="text-sm font-medium">{credits} credits</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Prompt panel */}
        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-col gap-2">
              <Label htmlFor="project-name">Project name</Label>
              <Input
                id="project-name"
                placeholder="e.g. Dubai Realty Pro"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="prompt">Describe your website</Label>
              <Textarea
                id="prompt"
                rows={6}
                placeholder="e.g. A luxury real estate agency in Dubai specializing in premium villas and apartments, with a focus on international buyers..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Be specific — mention your business type, location, target audience, and key services for the best results.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {examples.map((ex) => (
                <button
                  key={ex}
                  onClick={() => setPrompt(ex)}
                  className="rounded-full border border-border bg-secondary/50 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                >
                  {ex.length > 45 ? ex.slice(0, 45) + "…" : ex}
                </button>
              ))}
            </div>

            {/* Progress bar */}
            {isGenerating && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="size-3 animate-spin" />
                    Building your website with GPT-4o…
                  </span>
                  <span>{generationProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${generationProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className="gap-2"
              >
                {isGenerating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {isGenerating ? "Generating…" : "Generate Website"}
              </Button>
              {cleanHtml && !isGenerating && (
                <Button
                  variant="secondary"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="gap-2"
                >
                  {isSaving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  Save Project
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Live preview */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Eye className="size-4 text-muted-foreground" />
              Live Preview
            </span>
            {cleanHtml && !isGenerating && (
              <span className="text-xs text-emerald-600 font-medium">
                ✓ Ready to save
              </span>
            )}
          </div>
          <div className="h-[480px] bg-white">
            {cleanHtml ? (
              <iframe
                ref={iframeRef}
                title="Generated site preview"
                srcDoc={cleanHtml}
                className="size-full border-0"
                sandbox="allow-scripts allow-same-origin"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 bg-muted/20 text-center">
                <div className="rounded-full bg-muted p-4">
                  <Sparkles className="size-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Your website will appear here</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Fill in the form and click Generate
                  </p>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Saved projects */}
      <div>
        <h2 className="mb-4 text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Your Projects ({initialProjects.length})
        </h2>
        {initialProjects.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center">
              <p className="text-sm text-muted-foreground">
                No projects yet. Generate and save your first website above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {initialProjects.map((project) => (
              <Card key={project.id} className="flex flex-col">
                {/* Mini preview thumbnail */}
                {project.generated_html && (
                  <div className="h-32 overflow-hidden border-b border-border">
                    <iframe
                      title={`Preview of ${project.project_name}`}
                      srcDoc={project.generated_html}
                      className="size-full scale-[0.35] origin-top-left pointer-events-none"
                      style={{ width: "285%", height: "285%" }}
                      sandbox="allow-scripts"
                    />
                  </div>
                )}
                <CardContent className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium leading-tight">
                      {project.project_name}
                    </h3>
                    <Badge
                      variant={
                        project.status === "published" ? "default" : "secondary"
                      }
                    >
                      {project.status}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {project.prompt_used}
                  </p>
                  {project.domain_url && (
                    <a
                      href={project.domain_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <ExternalLink className="size-3" />
                      {project.domain_url.replace("https://", "")}
                    </a>
                  )}
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPreviewProject(project)}
                    >
                      <Eye className="size-4" />
                      Preview
                    </Button>
                    {project.status !== "published" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handlePublish(project.id)}
                      >
                        <Globe className="size-4" />
                        Publish
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(project.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Preview dialog */}
      <Dialog
        open={!!previewProject}
        onOpenChange={(open) => !open && setPreviewProject(null)}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>{previewProject?.project_name}</DialogTitle>
          </DialogHeader>
          <div className="h-[70vh] overflow-hidden rounded-lg border border-border bg-white">
            {previewProject?.generated_html && (
              <iframe
                title="Project preview"
                srcDoc={previewProject.generated_html}
                className="size-full border-0"
                sandbox="allow-scripts allow-same-origin"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
