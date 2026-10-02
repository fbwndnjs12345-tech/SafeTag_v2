import type { ReactNode } from "react"

interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
  eyebrow?: string
  className?: string
}

export function PageHeader({ title, description, actions, eyebrow, className = "" }: PageHeaderProps) {
  return (
    <header className={`page-header ui-readable ${actions ? "page-header-with-actions" : ""} ${className}`.trim()} aria-labelledby="page-header-title">
      <div className="page-header-copy">
        {eyebrow && <p className="page-header-eyebrow">{eyebrow}</p>}
        <h1 id="page-header-title" className="page-header-title">{title}</h1>
        {description && <p className="page-header-description">{description}</p>}
      </div>
      {actions && <div className="page-header-actions" style={{ marginLeft: "auto", width: "max-content" }}>{actions}</div>}
    </header>
  )
}
