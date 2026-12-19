// Tailwind classes for admin-managed rich-text HTML (policies, descriptions).
// The project does not ship the typography plugin, so basic list/heading/link
// styling is restored here. Wide tables/code scroll instead of widening the page.
export const RICH_TEXT_CLASS =
  "max-w-none break-words text-[15px] leading-relaxed text-text-secondary " +
  "[&_img]:h-auto [&_img]:max-w-full [&_iframe]:max-w-full [&_video]:max-w-full " +
  "[&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 " +
  "[&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-secondary " +
  "[&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-secondary " +
  "[&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-secondary [&_h4]:mb-2 [&_h4]:font-bold " +
  "[&_a]:font-medium [&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-primary " +
  "[&_blockquote]:border-l-4 [&_blockquote]:border-border-subtle [&_blockquote]:pl-3 " +
  "[&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_pre]:overflow-x-auto";
