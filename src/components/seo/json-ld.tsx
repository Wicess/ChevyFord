/**
 * Renders a JSON-LD <script>. Server-component friendly; pass any schema
 * object (or a @graph document from `graph(...)`). Kept tiny and dependency-free
 * so it can sit on any page.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
