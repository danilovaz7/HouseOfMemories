import type { Metadata, Viewport } from "next"

import { WidgetView } from "@/components/widget-view"

export const metadata: Metadata = {
  title: "Hoje · House of Memories",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#e0f2fe",
}

export default function WidgetPage() {
  return <WidgetView />
}
