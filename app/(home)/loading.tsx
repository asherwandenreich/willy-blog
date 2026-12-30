import LilyLoader from "@/components/LilyLoader";

// The home page's own loading screen, which carries on until its flowers are ready. It's in (home) so that it's only for
// the home page: one in app/ would also cover the pages that do without on purpose (app/template.tsx).
export default function Loading() {
  return <LilyLoader />;
}
