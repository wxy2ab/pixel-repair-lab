(() => {
  if (window.pixelRepairDownloadsInstalled) return
  window.pixelRepairDownloadsInstalled = true
  // The level designer clicks a detached anchor. The schema and sketch use links in the page.
  async function save(link) {
    try {
      const response = await fetch(link.href)
      if (!response.ok) throw new Error('download')
      window.prompt('pixel-repair-save', JSON.stringify({ name: link.download, text: await response.text() }))
    } catch {
      window.prompt('pixel-repair-file-error')
    }
  }

  const click = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download')) return void save(this)
    return click.call(this)
  }

  document.addEventListener('click', event => {
    const link = event.target instanceof Element && event.target.closest('a[download]')
    if (link) {
      event.preventDefault()
      void save(link)
    }
  }, true)
})()
