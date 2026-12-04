export function scrollToSection(sectionId: string): void {
  if (typeof document === 'undefined') return
  const target = document.getElementById(sectionId)
  if (!target) return
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
