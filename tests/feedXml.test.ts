import { describe, expect, it } from 'vitest'
import { MAX_FEED_CHARS, decodeEntities, parseFeed } from '#shared/utils/feedXml'

const rss = (items: string) => `<?xml version="1.0"?><rss version="2.0"><channel>
  <title>The channel's own title</title><link>https://example.com/</link>
  <image><title>Not an item</title><link>https://example.com/logo</link></image>
  ${items}</channel></rss>`

describe('parseFeed: RSS', () => {
  it('reads an item\'s title, link, time, id and categories', () => {
    const [entry] = parseFeed(rss(`<item>
      <title>Storm closes the port</title>
      <link>https://example.com/storm</link>
      <guid isPermaLink="false">abc-123</guid>
      <pubDate>Mon, 21 Dec 2026 20:46:00 GMT</pubDate>
      <category>World</category><category>Weather</category>
      <description>A long paragraph that is not read.</description>
    </item>`))
    expect(entry).toEqual({
      title: 'Storm closes the port',
      link: 'https://example.com/storm',
      at: Date.UTC(2026, 11, 21, 20, 46),
      id: 'abc-123',
      categories: ['World', 'Weather']
    })
  })

  it('takes CDATA as written, in a title, a link and a date', () => {
    const [entry] = parseFeed(rss(`<item><title><![CDATA[Connelly's awards: A & B]]></title>
      <link><![CDATA[https://example.com/a?x=1&y=2]]></link>
      <pubDate><![CDATA[Mon, 21 Dec 2026 15:31:34 EST]]></pubDate></item>`))
    expect(entry!.title).toBe('Connelly\'s awards: A & B')
    expect(entry!.link).toBe('https://example.com/a?x=1&y=2')
    expect(entry!.at).toBe(Date.UTC(2026, 11, 21, 20, 31, 34))
  })

  it('decodes entities, twice where a title was escaped twice, and drops markup', () => {
    const title = (raw: string) => parseFeed(rss(`<item><title>${raw}</title><link>https://example.com/</link></item>`))[0]?.title
    expect(title('Council&#x27;s budget &amp; the mayor')).toBe('Council\'s budget & the mayor')
    expect(title('Mayor&amp;#8217;s plan')).toBe('Mayor’s plan')
    expect(title('The &lt;em&gt;Dune&lt;/em&gt; weekend')).toBe('The Dune weekend')
    expect(title('<![CDATA[A <b>bold</b> claim]]>')).toBe('A bold claim')
    // Not a tag: left alone.
    expect(title('Why 5 &lt; 6 and 7 &gt; 2')).toBe('Why 5 < 6 and 7 > 2')
    // An entity nobody defined stays as written.
    expect(title('R&amp;D &amp;bogus; spending')).toBe('R&D &bogus; spending')
  })

  it('uses a guid for the link when there is no link, unless it says it is not one', () => {
    const link = (guid: string) => parseFeed(rss(`<item><title>t</title>${guid}</item>`))[0]?.link
    expect(link('<guid>https://example.com/a</guid>')).toBe('https://example.com/a')
    expect(link('<guid isPermaLink="true">https://example.com/a</guid>')).toBe('https://example.com/a')
    expect(link('<guid isPermaLink="false">abc</guid>')).toBeUndefined()
  })

  it('has no time for an item with no date it can read', () => {
    const at = (date: string) => parseFeed(rss(`<item><title>t</title><link>https://example.com/</link>${date}</item>`))[0]!.at
    expect(at('')).toBeNull()
    expect(at('<pubDate>soon</pubDate>')).toBeNull()
    expect(at('<dc:date>2026-12-21T12:00:00Z</dc:date>')).toBe(Date.UTC(2026, 11, 21, 12))
  })

  it('leaves out an item with no title or no link, and reads nothing outside the items', () => {
    const entries = parseFeed(rss(`
      <item><title>  </title><link>https://example.com/a</link></item>
      <item><title>No link</title></item>
      <item><title>Kept</title><link>https://example.com/b</link></item>`))
    expect(entries.map(e => e.title)).toEqual(['Kept'])
  })
})

describe('parseFeed: Atom and RDF', () => {
  it('reads an Atom entry: the link that is the article, and when it was published', () => {
    const [entry] = parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><title>Feed</title>
      <entry>
        <title type="html"><![CDATA[New models debut]]></title>
        <link rel="replies" type="text/html" href="https://example.com/a#comments" />
        <link rel="alternate" type="text/html" href="https://example.com/a?x=1&amp;y=2" />
        <id>https://example.com/?p=1</id>
        <updated>2026-12-21T15:35:21-05:00</updated>
        <published>2026-12-21T14:00:00-05:00</published>
        <category scheme="https://example.com" term="AI" /><category term="Analysis"/>
        <content type="html">&lt;p&gt;Not read.&lt;/p&gt;</content>
      </entry></feed>`)
    expect(entry).toEqual({
      title: 'New models debut',
      link: 'https://example.com/a?x=1&y=2',
      at: Date.UTC(2026, 11, 21, 19),
      id: 'https://example.com/?p=1',
      categories: ['AI', 'Analysis']
    })
  })

  it('reads RSS 1.0 items, which sit beside the channel and are dated with dc:date', () => {
    const entries = parseFeed(`<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <channel><title>Feed</title><items><rdf:Seq><rdf:li rdf:resource="https://example.com/a"/></rdf:Seq></items></channel>
      <item rdf:about="https://example.com/a"><title>Exports fall</title><link>https://example.com/a</link>
        <dc:date>2026-12-21T21:26:00Z</dc:date><dc:subject>Business</dc:subject></item></rdf:RDF>`)
    expect(entries).toEqual([{ title: 'Exports fall', link: 'https://example.com/a', at: Date.UTC(2026, 11, 21, 21, 26), id: 'https://example.com/a', categories: ['Business'] }])
  })
})

describe('parseFeed: what is not a feed', () => {
  it('finds nothing in an error page, a fragment, or nothing at all', () => {
    for (const body of ['', 'not xml', '<html><body><h1>403</h1></body></html>', '<rss><channel><item><title>cut off']) {
      expect(parseFeed(body)).toEqual([])
    }
  })

  it('stops reading a body past its limit, and a feed past a sane count of items', () => {
    const item = (n: number) => `<item><title>Story ${n}</title><link>https://example.com/${n}</link></item>`
    const many = rss(Array.from({ length: 400 }, (_, n) => item(n)).join(''))
    expect(parseFeed(many)).toHaveLength(150)
    const late = rss(`${' '.repeat(MAX_FEED_CHARS)}${item(1)}`)
    expect(parseFeed(late)).toEqual([])
  })
})

describe('decodeEntities', () => {
  it('decodes named and numbered entities, and leaves the impossible ones', () => {
    expect(decodeEntities('&lt;a&gt; &quot;q&quot; &#65;&#x42; &mdash; &NBSP;x')).toBe('<a> "q" AB —  x')
    expect(decodeEntities('&#0; &#x1F; &#xD800; &#99999999;')).toBe('&#0; &#x1F; &#xD800; &#99999999;')
  })
})
