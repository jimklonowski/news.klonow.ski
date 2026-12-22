// Reads one feed over the network. It asks the way a polite feed reader does: it says who is
// asking, and it sends back the validators the publisher gave last time (ETag, Last-Modified), so
// a feed that has not changed costs the publisher a 304 and this Worker no parsing.
import type { FeedEntry } from '#shared/utils/feedXml'
import { MAX_FEED_CHARS, parseFeed } from '#shared/utils/feedXml'

const TIMEOUT_MS = 6_000
/** Who is asking: a publisher's logs should not have to guess. In the form crawlers use, because
 *  some publishers' servers refuse anything else, and without an address in it, because one
 *  (CBC's) leaves a request that carries one unanswered. Checked against every feed in the list. */
const USER_AGENT = 'Mozilla/5.0 (compatible; news.klonow.ski/1.0)'

export interface Validators {
  etag?: string
  lastModified?: string
}

export type FeedReading
  = | { status: 'read', entries: FeedEntry[], validators: Validators }
    /** Not changed since the validators were issued. */
    | { status: 'unchanged' }
    /** No answer, an error, or an answer that is not a feed. */
    | { status: 'failed' }

export async function readFeed(url: string, prior: Validators = {}, fetcher: typeof fetch = fetch): Promise<FeedReading> {
  try {
    const headers: Record<string, string> = {
      'user-agent': USER_AGENT,
      'accept': 'application/rss+xml, application/atom+xml, application/rdf+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1'
    }
    if (prior.etag) headers['if-none-match'] = prior.etag
    if (prior.lastModified) headers['if-modified-since'] = prior.lastModified

    const response = await fetcher(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (response.status === 304) return { status: 'unchanged' }
    if (!response.ok) return { status: 'failed' }
    // A length that says the body is far too big is believed; a missing one is not a reason to
    // refuse, and parseFeed stops at the limit either way.
    if (Number(response.headers.get('content-length')) > MAX_FEED_CHARS * 4) return { status: 'failed' }

    const body = await response.text()
    // An error page served with a 200 is not an empty feed: that would empty the section.
    if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(body.slice(0, 4_000))) return { status: 'failed' }

    const validators: Validators = {}
    const etag = response.headers.get('etag')
    const lastModified = response.headers.get('last-modified')
    if (etag && etag.length <= 200) validators.etag = etag
    if (lastModified && lastModified.length <= 60) validators.lastModified = lastModified
    return { status: 'read', entries: parseFeed(body), validators }
  }
  catch {
    return { status: 'failed' }
  }
}
