import { ToolsBrowser } from '@/components/tools-browser';

// The hero and the other sections in docs/designs/home-desktop.png are still to come.
export default function Home() {
  return (
    <div className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
      <h1 className="mb-8 text-h3 sm:text-h2">Every tool in one place</h1>
      <ToolsBrowser />
    </div>
  );
}
