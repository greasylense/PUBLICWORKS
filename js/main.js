import { artwork } from './art.js'

const grid = document.querySelector('#grid')
const filters = document.querySelectorAll('.filters button')
const groups = {Story:'Stories', Map:'Maps', Tool:'Tools', Simulation:'Play', Game:'Play'}

function render(projects){
  const cards = projects.map(project => {
    const card = document.createElement('a')
    card.className = 'card'
    card.href = project.url
    card.dataset.group = groups[project.type]
    card.innerHTML = '<div class="art"><canvas width="800" height="500"></canvas></div><small></small><h3></h3><p></p>'
    card.querySelector('small').textContent = project.type + ' / ' + project.number
    card.querySelector('h3').textContent = project.name
    card.querySelector('p').textContent = project.description
    artwork(card.querySelector('canvas'),project.id)
    return card
  })
  grid.replaceChildren(...cards)
  for(const button of filters) button.onclick = () => {
    for(const item of filters) item.setAttribute('aria-pressed', item===button)
    const group = button.textContent
    for(const card of cards) card.hidden = group!=='All' && card.dataset.group!==group
    document.querySelector('sup').textContent = cards.filter(card=>!card.hidden).length
  }
}

function feature(projects){
  let index = 0
  document.querySelectorAll('.pager button').forEach((button,i)=>{
    button.onclick = () => {
      index = (index + (i?1:-1) + projects.length) % projects.length
      const p = projects[index]
      document.querySelector('#title').textContent = p.name
      document.querySelector('#deck').textContent = p.description
      document.querySelector('.cta').firstChild.textContent = ({'draw-a-lake':'Find your lake ',signal:'Send a signal ',traffic:'Run the simulation '})[p.id] || 'Explore the story '
      document.querySelector('#cover').setAttribute('aria-label','Explore '+p.name)
      for(const a of document.querySelectorAll('.lead a')) a.href = p.url
      document.querySelector('.pager span').textContent = '0'+(index+1)+' / 0'+projects.length
      artwork(document.querySelector('#cover canvas'),p.id)
    }
  })
}

artwork(document.querySelector('#cover canvas'),'draw-a-lake')
fetch('data/projects.json').then(response=>response.json()).then(projects=>{
  feature(projects.slice(0,4))
  const lead = ['signal','traffic','pixel-studio']
  const order = id => lead.includes(id) ? lead.indexOf(id) : lead.length
  render(projects.sort((a,b)=>order(a.id)-order(b.id)))
}).catch(()=>{
  grid.innerHTML='<p>Couldn’t load the archive. <a href="./">Reload the page</a></p>'
})
