import { ViewTransition } from "react";

// A template is made afresh for each page (a layout isn't), so this is where the page you're leaving gets to animate
// out: .page-out in app/globals.css. The new page brings itself in (.page-in).
export default function Template({ children }: { children: React.ReactNode }) {
  return <ViewTransition exit="page-out" default="none">{children}</ViewTransition>;
}
