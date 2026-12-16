# favorites-search-gallery

High performance search, gallery, and downloader for favorites on desktop, iOS, and Android<br>
Tested on collections of 500,000+ favorites<br>
[Favorites Search by MegaMoo77](https://github.com/MegaMoo77/favorites-search) stopped working some time ago<br>
I couldn't find a replacement, so I made my own<br>
[Installation](https://sleazyfork.org/en/scripts/504184-rule34-favorites-search-gallery) · [Report a Bug](https://github.com/bruh3396/favorites-search-gallery/issues)

## Features

### Core
* Instant favorites search with [extended site syntax](#search-syntax)
* Full resolution image, GIF, and video gallery with autoplay and zoom
* Bulk downloads of search results as zips, with tag based filenames
* Persistent search tabs and a split view
* Favorites sync with the site automatically on every device and browser
* Optional posts pages with gallery, infinite scroll, and favorites indicator
* Accurate tags from the first load

### Gallery Search
Search and filter favorites by the current post's tags without leaving the gallery

* Include or exclude tags to narrow the current results
* Undo searches and filters back to the previous post

### Category Views (Desktop)
Group favorites into cards by character, artist, copyright, or metadata

* Sort groups by count or name
* Click a group to open it in split view
* Right click a group to explore other groups derived from it

### Search Expansion (Desktop)
Find poorly tagged posts using related tags

* Searching **glasses** misses posts tagged only **eyewear** or **spectacles**
* Find tags that often appear alongside **glasses** and see how many new posts each one finds
* Pick the ones that fit and combine them into one search or reusable snippet

### Quality of Life
* Right click menu with more from the post's artists, characters, and copyrights
* Autocomplete for tags, meta tags, and saved search snippets
* Search options to sort, filter by rating, blacklist, or removed posts, and invert results
* Favorite hearts on thumbnails
* Google Photos style scrolling, HD thumbnails, 4 layouts, 12 themes, light/dark, glass, and Zen mode
* Command palette and customizable keyboard shortcuts

## Controls

| Input | Where | Action |
|---|---|---|
| Ctrl click | Favorites thumbnail or gallery | Open original file in new tab |
| Right click | Favorites thumbnail or tag group | Open its menu |
| Shift right click | Favorites thumbnail or tag group | Open browser's menu |
| Right click | Gallery | Close gallery |
| Middle click | Gallery | Open post page in new tab |
| Scroll | Gallery | Show next or previous post |
| Ctrl scroll | Gallery | Zoom |
| Right click or Ctrl click | Search button | Search query on site in new tab |

## Search Syntax

Same as the site, plus "ends with" wildcards, nested groups, and relative meta tag comparisons<br>
Meta tags include id, score, width, height, and duration<br>
Duration is in seconds and images/GIFs have duration 0

| Syntax | Explanation |
|---|---|
| apple banana | has **apple** and **banana** |
| ( apple ~ banana ) | has **apple** or **banana** |
| -apple | does **not** have **apple** |
| -( apple ~ banana ) | has **neither** **apple** nor **banana** |
| -( apple banana ) | does **not** have both **apple** and **banana** |
| ( apple ~ ( banana green ) ) | has **apple**, or has both **banana** and **green** |
| apple\* | has a tag that **starts** with "apple" |
| \*apple | has a tag that **ends** with "apple" |
| \*apple\* | has a tag that **contains** "apple" |
| a\*sauce | has a tag that **starts** with "a" and **ends** with "sauce" |
| 12345 | has the tag **12345**, or is post **12345** |
| id:12345 | is post **12345** |
| score:>50 | score is **greater** than 50 |
| width:1920 | width **equals** 1920 |
| id:<9999 | id is **less** than 9999 |
| height:>width | height is **greater** than width |
| -height:>width | height is **not** greater than width |

| Example | Explanation |
|---|---|
| ( video ~ animated ) -ai_generated score:>100 | is **video** or **animated**, **not** **ai_generated**, and score is **greater** than 100 |
| height:>width video duration:<30 | is a **portrait** **video** **shorter** than 30 seconds |
| ( apple ~ ( green -( ripe ~ rotten ~ bruised ~ moldy ) ) ) | has **apple**, or has **green** but **none** of **ripe**, **rotten**, **bruised**, or **moldy** |

## Privacy

The site closed its public API, so with its admins' approval the script gets post data from Frozen Cobalt, my server, which keeps only usage counts.
