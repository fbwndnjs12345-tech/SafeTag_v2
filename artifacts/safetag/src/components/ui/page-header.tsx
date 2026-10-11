import { useId, type ReactNode } from "react"

interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
  eyebrow?: string
  className?: string
}

export function PageHeader({ title, description, actions, eyebrow, className = "" }: PageHeaderProps) {
  const titleId = useId()
  return (
    <header className={`page-header ui-readable ${actions ? "page-header-with-actions" : ""} ${className}`.trim()} aria-labelledby={titleId}>
      <div className="page-header-copy">
        {eyebrow && <p className="page-header-eyebrow">{eyebrow}</p>}
        <h1 id={titleId} className="page-header-title">{title}</h1>
        {description && <p className="page-header-description">{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  )
}
