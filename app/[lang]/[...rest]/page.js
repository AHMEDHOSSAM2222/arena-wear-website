import { notFound } from 'next/navigation'

// Any address under a language that isn't a page: the "not found" page.
export default function CatchAll() {
  notFound()
}
