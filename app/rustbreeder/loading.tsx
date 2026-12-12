// Just the page's background, over the top bar as the page is: its own boot sequence does the rest
export default function Loading() {
  return <div role="status" aria-label="Loading" className="fixed inset-0 z-30 bg-[#eef3ec]" />;
}
