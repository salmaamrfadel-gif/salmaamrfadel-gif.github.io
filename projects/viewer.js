(() => {
  const box = document.createElement('dialog')
  box.className = 'evidence'
  box.setAttribute('aria-labelledby','image-title')
  box.innerHTML = '<form method="dialog"><strong id="image-title"></strong><button type="button">Zoom in</button><a target="_blank" rel="noopener">Original</a><button autofocus>Close</button></form><div class="pane"><img alt=""></div>'
  document.body.append(box)
  const pane = box.querySelector('.pane'), photo = pane.firstElementChild
  const zoom = box.querySelector('button')
  zoom.onclick = photo.onclick = () => {
    zoom.textContent = photo.classList.toggle('full') ? 'Fit' : 'Zoom in'
  }
  box.onclick = e => { if (e.target === box) box.close() }
  for(const anchor of document.querySelectorAll('figure a:has(img), a.review-image')){
    anchor.addEventListener('click', e => {
      if(e.ctrlKey || e.metaKey || e.shiftKey) return
      e.preventDefault()
      const img = anchor.querySelector('img')
      photo.src = box.querySelector('a').href = anchor.href
      photo.alt = box.querySelector('strong').textContent = img.alt
      photo.className = ''
      zoom.textContent = 'Zoom in'
      box.showModal()
      pane.tabIndex=0
      pane.setAttribute('aria-label','Image detail. Use arrow keys to pan when zoomed.')
      pane.scrollTo(0,0)
    })
  }
})()