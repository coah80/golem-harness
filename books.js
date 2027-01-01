const fs = require('fs')
const path = require('path')

const PAGE_BREAK = /\n---\n/
const MOST_PAGES = 100
const MOST_LETTERS = 1024
const MOST_TITLE = 32

module.exports = (app, bot, { ok, err, home }) => {
  const shelf = path.join(home, 'books')

  function pagesOf (name) {
    if (!/^[\w-]+$/.test(name || '')) throw new Error('book= is the name of a file in books/, without .txt')
    const pages = fs.readFileSync(path.join(shelf, `${name}.txt`), 'utf8').trim().split(PAGE_BREAK)
    if (pages.length > MOST_PAGES) throw new Error(`${pages.length} pages, a book holds ${MOST_PAGES}`)
    const long = pages.findIndex(page => page.length > MOST_LETTERS)
    if (long >= 0) throw new Error(`page ${long + 1} is longer than ${MOST_LETTERS} letters`)
    return pages
  }

  app.get('/write', async (req, res) => {
    try {
      const { book, title } = req.query
      const pages = pagesOf(book)
      if (title && title.length > MOST_TITLE) throw new Error(`a title holds ${MOST_TITLE} letters`)
      const blank = bot.inventory.items().find(i => i.name === 'writable_book')
      if (!blank) throw new Error('no book and quill in my bag')
      if (title) await bot.signBook(blank.slot, pages, bot.username, title)
      else await bot.writeBook(blank.slot, pages)
      ok(res, { pages: pages.length, signed: title || null })
    } catch (e) { err(res, e) }
  })
}
