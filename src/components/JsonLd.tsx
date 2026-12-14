import type { Office } from '@/types'
import type { VerifiedRating } from '@/lib/schemaRating'
import { buildOfficeSchema } from '@/lib/officeSchema'
import { serializeJsonLd } from '@/lib/jsonLd'

// Wspolne dane strukturalne biura (/, /o-nas, /kontakt); schemat w src/lib/officeSchema.ts.
// 02.12.2026: bez aggregateRating z opinii Google. Prop `rating` zostaje w typie, bo strony
// nadal go przekazuja (ich plikow nie ruszamy w czasie zamrozenia strony glownej); nie trafia do JSON-LD.
export function JsonLd({ office }: { office: Office | null; rating?: VerifiedRating | null }) {
  const schema = buildOfficeSchema(office)
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
}
