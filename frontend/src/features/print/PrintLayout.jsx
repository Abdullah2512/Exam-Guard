import { Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'

/** A document on white paper. The bar above it, with `children` as options, is not printed. */
export default function PrintLayout({ title, backTo, backLabel, options, children }) {
  return (
    <div className="min-h-dvh print:min-h-0">
      <title>{`${title} | ExamGuard`}</title>
      <header className="sticky top-0 z-10 border-b bg-surface print:hidden">
        <div className="mx-auto flex max-w-4xl flex-wrap items-end gap-4 p-4">
          <Link to={backTo} className="mr-auto py-3 font-medium text-teal hover:underline">
            {backLabel}
          </Link>
          {options}
          {children && (
            <Button onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden="true" />
              Print
            </Button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-4 print:max-w-none print:p-0">{children}</main>
    </div>
  )
}
