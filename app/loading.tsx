import LilyLoader from "@/components/LilyLoader";

// The home page's own loading screen, which carries on until its flowers are ready. Also the fallback for any page
// without a loading.tsx.
export default function Loading() {
  return <LilyLoader />;
}
